"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { FaClock, FaLocationCrosshairs, FaLocationDot, FaStore } from "react-icons/fa6";
import toast from "react-hot-toast";
import { ApiError, api, errorMessage } from "@/lib/api";
import type { Address, CatalogProduct, CatalogStore, GroceryCategory, PageResponse } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { detectCurrentLocation, useLocation } from "@/store/location";
import LocationPicker from "./LocationPicker";
import ProductCard from "./ProductCard";
import { PageLoader, Spinner } from "./Spinner";
import { useHydrated } from "./useHydrated";

const PAGE_SIZE = 20;

interface ProductFilters {
  q: string;
  categoryId: string | null;
  vegOnly: boolean;
  inStockOnly: boolean;
}

function fetchProducts(storeId: string, f: ProductFilters, page: number, signal?: AbortSignal) {
  return api<PageResponse<CatalogProduct>>(`/v1/catalog/grocery/stores/${storeId}/products`, {
    query: {
      q: f.q.length >= 2 ? f.q : undefined,
      categoryId: f.categoryId ?? undefined,
      vegOnly: f.vegOnly || undefined,
      inStockOnly: f.inStockOnly || undefined,
      page,
      size: PAGE_SIZE,
    },
    auth: false,
    signal,
  });
}

async function fetchStore(latitude: number, longitude: number, signal: AbortSignal) {
  const store = await api<CatalogStore>("/v1/catalog/grocery/store", {
    query: { latitude, longitude },
    auth: false,
    signal,
  });
  const categories = await api<GroceryCategory[]>(`/v1/catalog/grocery/stores/${store.id}/categories`, {
    auth: false,
    signal,
  }).catch(() => [] as GroceryCategory[]);
  return { store, categories: [...categories].sort((a, b) => a.displayOrder - b.displayOrder) };
}

const isAbort = (e: unknown) => (e as Error)?.name === "AbortError";

interface StoreState {
  key: string;
  store?: CatalogStore;
  categories?: GroceryCategory[];
  error?: Error;
}

interface ProductsState {
  key: string;
  items: CatalogProduct[];
  page: number;
  totalPages: number;
  totalElements: number;
}

export function NoLocation({ subject = "the store near you and what's in stock" }: { subject?: string }) {
  const setLocation = useLocation((s) => s.setLocation);
  const [picker, setPicker] = useState(false);
  const [detecting, setDetecting] = useState(false);

  const detect = async () => {
    setDetecting(true);
    try {
      setLocation(await detectCurrentLocation());
    } catch (e) {
      toast.error(errorMessage(e));
      setPicker(true);
    } finally {
      setDetecting(false);
    }
  };

  return (
    <section className="mx-auto mt-10 max-w-xl rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-600 p-8 text-center text-white shadow-xl">
      <FaLocationDot className="mx-auto h-10 w-10 text-yellow-300" />
      <h1 className="mt-4 text-2xl font-extrabold">Where should we deliver?</h1>
      <p className="mt-2 text-blue-100">Set your location to see {subject}.</p>
      <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
        <button onClick={detect} disabled={detecting} className="btn-primary bg-white text-blue-700 hover:bg-blue-50">
          {detecting ? <Spinner className="h-4 w-4" /> : <FaLocationCrosshairs />} Detect my location
        </button>
        <button onClick={() => setPicker(true)} className="btn-outline border-white/60 bg-transparent text-white hover:bg-white/10">
          Choose manually
        </button>
      </div>
      <LocationPicker open={picker} onClose={() => setPicker(false)} />
    </section>
  );
}

function StoreBanner({ store }: { store: CatalogStore }) {
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-500 p-5 text-white shadow-md">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/20">
        <FaStore className="h-6 w-6" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs uppercase tracking-wider text-blue-100">Delivering from</p>
        <h2 className="truncate text-xl font-bold">{store.centerName}</h2>
        {store.city && <p className="text-sm text-blue-100">{store.city}</p>}
      </div>
      <div className="flex flex-wrap gap-2 text-sm">
        {store.estimatedDeliveryMinutes != null && (
          <span className="flex items-center gap-1.5 rounded-full bg-yellow-400 px-3 py-1 font-bold text-gray-900">
            <FaClock /> {store.estimatedDeliveryMinutes} mins
          </span>
        )}
        {store.distanceKm != null && (
          <span className="rounded-full bg-white/20 px-3 py-1">{Number(store.distanceKm).toFixed(1)} km away</span>
        )}
        <span className={`rounded-full px-3 py-1 font-semibold ${store.openNow ? "bg-green-500" : "bg-red-500"}`}>
          {store.openNow ? "Open now" : "Closed"}
        </span>
      </div>
      {!store.openNow && (
        <p className="w-full text-sm text-blue-100">
          The store is closed right now
          {store.openingTime ? ` (opens ${store.openingTime.slice(0, 5)})` : ""}. You can still browse.
        </p>
      )}
    </section>
  );
}

function CategoryChips({
  categories,
  selected,
  onSelect,
}: {
  categories: GroceryCategory[];
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const parent = categories.find((c) => c.id === selected || c.subcategories?.some((s) => s.id === selected));
  const chip = (active: boolean) =>
    `shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition ${
      active ? "border-blue-600 bg-blue-600 text-white" : "border-gray-200 bg-white text-gray-700 hover:border-blue-400"
    }`;

  return (
    <div className="space-y-2">
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button className={chip(!selected)} onClick={() => onSelect(null)}>
          All
        </button>
        {categories.map((c) => (
          <button key={c.id} className={chip(parent?.id === c.id)} onClick={() => onSelect(c.id)}>
            {c.name}
          </button>
        ))}
      </div>
      {parent && parent.subcategories?.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {parent.subcategories.map((s) => (
            <button
              key={s.id}
              onClick={() => onSelect(s.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                selected === s.id ? "bg-indigo-100 text-indigo-700" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function findCategory(categories: GroceryCategory[], id: string | null): GroceryCategory | undefined {
  if (!id) return undefined;
  for (const c of categories) {
    if (c.id === id) return c;
    const sub = c.subcategories?.find((s) => s.id === id);
    if (sub) return sub;
  }
}

/** Signed-in customers without a chosen location default to their primary address. */
export function useDefaultLocation(mounted: boolean) {
  const authStatus = useAuth((s) => s.status);
  const location = useLocation((s) => s.location);
  const setLocation = useLocation((s) => s.setLocation);

  useEffect(() => {
    if (!mounted || location || authStatus !== "authenticated") return;
    api<Address[]>("/v1/customers/me/addresses")
      .then((list) => {
        const a = list.find((x) => x.isDefault && x.latitude != null) ?? list.find((x) => x.latitude != null);
        if (a) {
          setLocation({
            latitude: Number(a.latitude),
            longitude: Number(a.longitude),
            label: `${a.label} - ${a.addressLine1}`,
            addressId: a.id,
          });
        }
      })
      .catch(() => undefined);
  }, [mounted, location, authStatus, setLocation]);

  return location;
}

export default function Home() {
  const mounted = useHydrated();
  const router = useRouter();
  const params = useSearchParams();
  const q = params.get("q")?.trim() ?? "";
  const categoryId = params.get("category");

  const location = useDefaultLocation(mounted);

  const [vegOnly, setVegOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [storeState, setStoreState] = useState<StoreState | null>(null);
  const [productsState, setProductsState] = useState<ProductsState | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  // Results are keyed by their inputs, so stale data is never shown while new data loads.
  const locationKey = location ? `${location.latitude},${location.longitude}` : null;
  const storeResult = storeState && storeState.key === locationKey ? storeState : null;
  const store = storeResult?.store ?? null;
  const storeError = storeResult?.error ?? null;
  const categories = useMemo(() => storeResult?.categories ?? [], [storeResult]);

  const filters = useMemo<ProductFilters>(
    () => ({ q, categoryId, vegOnly, inStockOnly }),
    [q, categoryId, vegOnly, inStockOnly],
  );
  const productsKey = store ? JSON.stringify([store.id, filters]) : null;
  const products = productsState && productsState.key === productsKey ? productsState : null;

  useEffect(() => {
    if (!location || !locationKey) return;
    const controller = new AbortController();
    fetchStore(location.latitude, location.longitude, controller.signal)
      .then((res) => setStoreState({ key: locationKey, ...res }))
      .catch((e) => {
        if (!isAbort(e)) setStoreState({ key: locationKey, error: e });
      });
    return () => controller.abort();
  }, [location, locationKey]);

  useEffect(() => {
    if (!store || !productsKey) return;
    const controller = new AbortController();
    fetchProducts(store.id, filters, 0, controller.signal)
      .then((res) =>
        setProductsState({
          key: productsKey,
          items: res.content,
          page: res.page ?? 0,
          totalPages: res.totalPages,
          totalElements: res.totalElements,
        }),
      )
      .catch((e) => {
        if (isAbort(e)) return;
        toast.error(errorMessage(e));
        setProductsState({ key: productsKey, items: [], page: 0, totalPages: 0, totalElements: 0 });
      });
    return () => controller.abort();
  }, [store, filters, productsKey]);

  const loadMore = async () => {
    if (!store || !products || !productsKey) return;
    setLoadingMore(true);
    try {
      const res = await fetchProducts(store.id, filters, products.page + 1);
      setProductsState((prev) =>
        prev && prev.key === productsKey
          ? { ...prev, items: [...prev.items, ...res.content], page: res.page ?? prev.page + 1, totalPages: res.totalPages }
          : prev,
      );
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setLoadingMore(false);
    }
  };

  const selectedCategory = useMemo(() => findCategory(categories, categoryId), [categories, categoryId]);

  if (!mounted) return <PageLoader />;
  if (!location) return <NoLocation />;

  if (storeError) {
    const notServiceable = storeError instanceof ApiError && storeError.code === "GROCERY_NOT_SERVICEABLE";
    return (
      <section className="mx-auto mt-10 max-w-xl text-center">
        <div className="text-6xl">{notServiceable ? "📍" : "⚠️"}</div>
        <h1 className="mt-4 text-2xl font-bold text-gray-900">
          {notServiceable ? "We don't deliver here yet" : "Could not load the store"}
        </h1>
        <p className="mt-2 text-gray-600">{errorMessage(storeError)}</p>
        <p className="mt-1 text-sm text-gray-500">Location: {location.label}</p>
        <p className="mt-6 text-sm text-gray-500">Use &quot;Deliver to&quot; in the header to choose a different location.</p>
        {notServiceable && (
          <Link href="/join/fulfilment-center" className="btn-outline mt-6 text-sm">
            🏬 Run a dark store in this area? Register a fulfilment center
          </Link>
        )}
      </section>
    );
  }

  if (!store) return <PageLoader label="Finding the store near you..." />;

  const title = q ? `Results for "${q}"` : selectedCategory ? selectedCategory.name : "All products";

  return (
    <div className="space-y-6">
      <StoreBanner store={store} />

      {categories.length > 0 && (
        <CategoryChips
          categories={categories}
          selected={categoryId}
          onSelect={(id) => router.push(id ? `/?category=${id}` : "/")}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">{title}</h1>
          {products && <p className="text-sm text-gray-500">{products.totalElements} items</p>}
        </div>
        <div className="flex items-center gap-4 text-sm">
          {q && (
            <Link href="/" className="text-blue-600 hover:underline">
              Clear search
            </Link>
          )}
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="h-4 w-4 accent-green-600" />
            Veg only
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} className="h-4 w-4 accent-blue-600" />
            In stock only
          </label>
        </div>
      </div>

      {!products ? (
        <PageLoader label="Loading products..." />
      ) : products.items.length === 0 ? (
        <div className="py-16 text-center text-gray-500">
          <div className="text-5xl">🔍</div>
          <p className="mt-3 font-medium">No products found.</p>
          {q && <p className="text-sm">Try a different search term.</p>}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6">
          {products.items.map((p) => (
            <ProductCard key={p.id} product={p} storeId={store.id} />
          ))}
        </div>
      )}

      {products && products.page + 1 < products.totalPages && (
        <div className="flex justify-center">
          <button onClick={loadMore} disabled={loadingMore} className="btn-outline">
            {loadingMore ? <Spinner className="h-4 w-4" /> : null} Load more
          </button>
        </div>
      )}
    </div>
  );
}
