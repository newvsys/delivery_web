"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { errorMessage, api } from "@/lib/api";
import type { CatalogVendor, FoodItemSearchResult, PageResponse } from "@/lib/types";
import FoodFilters, { type Sort } from "./FoodFilters";
import FoodInspiration from "./FoodInspiration";
import { NoLocation, useDefaultLocation } from "./Home";
import MenuItemCard, { VendorCard } from "./MenuItemCard";
import { PageLoader, Spinner } from "./Spinner";
import { useHydrated } from "./useHydrated";

const PAGE_SIZE = 20;
// Cuisines are matched client-side (multi-select), so fetch bigger pages to keep the list populated.
const CUISINE_PAGE_SIZE = 100;

interface Paged<T> {
  key: string;
  items: T[];
  page: number;
  totalPages: number;
  totalElements: number;
}

const isAbort = (e: unknown) => (e as Error)?.name === "AbortError";

function usePaged<T>(key: string | null, fetchPage: ((page: number, signal?: AbortSignal) => Promise<PageResponse<T>>) | null) {
  const [state, setState] = useState<Paged<T> | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    if (!key || !fetchPage) return;
    const controller = new AbortController();
    fetchPage(0, controller.signal)
      .then((res) =>
        setState({ key, items: res.content, page: res.page ?? 0, totalPages: res.totalPages, totalElements: res.totalElements }),
      )
      .catch((e) => {
        if (isAbort(e)) return;
        toast.error(errorMessage(e));
        setState({ key, items: [], page: 0, totalPages: 0, totalElements: 0 });
      });
    return () => controller.abort();
  }, [key, fetchPage]);

  const current = state && state.key === key ? state : null;

  const loadMore = async () => {
    if (!current || !fetchPage) return;
    setLoadingMore(true);
    try {
      const res = await fetchPage(current.page + 1);
      setState((prev) =>
        prev && prev.key === key
          ? { ...prev, items: [...prev.items, ...res.content], page: res.page ?? prev.page + 1, totalPages: res.totalPages }
          : prev,
      );
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setLoadingMore(false);
    }
  };

  return { data: current, loadMore, loadingMore, hasMore: !!current && current.page + 1 < current.totalPages };
}

function LoadMore({ show, loading, onClick }: { show: boolean; loading: boolean; onClick: () => void }) {
  if (!show) return null;
  return (
    <div className="flex justify-center">
      <button onClick={onClick} disabled={loading} className="btn-outline">
        {loading && <Spinner className="h-4 w-4" />} Load more
      </button>
    </div>
  );
}

export default function FoodHome() {
  const mounted = useHydrated();
  const params = useSearchParams();
  const q = params.get("q")?.trim() ?? "";
  const location = useDefaultLocation(mounted);

  const [vegOnly, setVegOnly] = useState(false);
  const [openNow, setOpenNow] = useState(false);
  const [sort, setSort] = useState<Sort>("DISTANCE");
  const [cuisines, setCuisines] = useState<string[]>([]);

  const lat = location?.latitude;
  const lng = location?.longitude;
  const searching = q.length >= 2;
  const size = cuisines.length > 0 ? CUISINE_PAGE_SIZE : PAGE_SIZE;

  const vendorKey = lat != null ? JSON.stringify(["v", lat, lng, q, vegOnly, openNow, sort, size]) : null;
  const fetchVendors = useMemo(
    () =>
      lat == null
        ? null
        : (page: number, signal?: AbortSignal) =>
            api<PageResponse<CatalogVendor>>("/v1/catalog/food-vendors", {
              auth: false,
              signal,
              query: {
                latitude: lat,
                longitude: lng,
                q: searching ? q : undefined,
                vegOnly: vegOnly || undefined,
                openNow: openNow || undefined,
                sort,
                page,
                size,
              },
            }),
    [lat, lng, q, searching, vegOnly, openNow, sort, size],
  );

  const dishKey = lat != null && searching ? JSON.stringify(["d", lat, lng, q, vegOnly]) : null;
  const fetchDishes = useMemo(
    () =>
      lat == null || !searching
        ? null
        : (page: number, signal?: AbortSignal) =>
            api<PageResponse<FoodItemSearchResult>>("/v1/catalog/food-items/search", {
              auth: false,
              signal,
              query: { q, latitude: lat, longitude: lng, vegOnly: vegOnly || undefined, page, size: PAGE_SIZE },
            }),
    [lat, lng, q, searching, vegOnly],
  );

  const vendors = usePaged(vendorKey, fetchVendors);
  const dishes = usePaged(dishKey, fetchDishes);

  // Cuisine options come from the loaded restaurants; selected ones always stay listed.
  const vendorItems = vendors.data?.items;
  const cuisineOptions = useMemo(() => {
    const all = new Set((vendorItems ?? []).flatMap((v) => v.cuisines ?? []));
    cuisines.forEach((c) => all.add(c));
    return Array.from(all).sort();
  }, [vendorItems, cuisines]);

  const visibleVendors = useMemo(
    () => (cuisines.length === 0 ? vendorItems : vendorItems?.filter((v) => v.cuisines?.some((c) => cuisines.includes(c)))),
    [vendorItems, cuisines],
  );

  if (!mounted) return <PageLoader />;
  if (!location) return <NoLocation subject="restaurants that deliver to you" />;

  return (
    <div className="space-y-6">
      <FoodFilters
        vegOnly={vegOnly}
        onVegOnly={setVegOnly}
        openNow={openNow}
        onOpenNow={setOpenNow}
        sort={sort}
        onSort={setSort}
        cuisines={cuisines}
        cuisineOptions={cuisineOptions}
        onCuisines={setCuisines}
      />

      <FoodInspiration lat={location.latitude} lng={location.longitude} vegOnly={vegOnly} selected={q} />

      {searching && (
        <p className="flex items-center gap-3 text-sm text-gray-600">
          Showing results for &ldquo;{q}&rdquo;
          <Link href="/food" className="text-blue-600 hover:underline">
            Clear search
          </Link>
        </p>
      )}

      {searching && (
        <section className="space-y-2">
          <h2 className="text-lg font-bold text-gray-900">Dishes</h2>
          {!dishes.data ? (
            <PageLoader label="Searching dishes..." />
          ) : dishes.data.items.length === 0 ? (
            <p className="text-sm text-gray-500">No dishes found.</p>
          ) : (
            <div className="card divide-y divide-gray-100 py-0">
              {dishes.data.items.map((r) => (
                <MenuItemCard key={`${r.vendor.id}-${r.item.id}`} item={r.item} vendor={r.vendor} />
              ))}
            </div>
          )}
          <LoadMore show={dishes.hasMore} loading={dishes.loadingMore} onClick={dishes.loadMore} />
        </section>
      )}

      <section className="space-y-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            {searching ? "Restaurants" : "Food Delivery Restaurants near you"}{" "}
            {visibleVendors ? (
              <span className="ml-1 text-sm font-normal text-gray-500">
                ({cuisines.length > 0 ? visibleVendors.length : vendors.data?.totalElements})
              </span>
            ) : null}
          </h2>
          <p className="truncate text-sm text-gray-500">Delivering to {location.label}</p>
        </div>
        {!vendors.data || !visibleVendors ? (
          <PageLoader label="Finding restaurants..." />
        ) : visibleVendors.length === 0 && !vendors.hasMore ? (
          <div className="py-12 text-center text-gray-500">
            <div className="text-5xl">🍽️</div>
            <p className="mt-3 font-medium">No restaurants found.</p>
            <p className="text-sm">Try another location or remove filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleVendors.map((v) => (
              <VendorCard key={v.id} vendor={v} />
            ))}
          </div>
        )}
        <LoadMore show={vendors.hasMore} loading={vendors.loadingMore} onClick={vendors.loadMore} />
      </section>
    </div>
  );
}
