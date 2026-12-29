"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { FaArrowLeft, FaClock, FaMagnifyingGlass } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import type { CatalogVendor, Menu } from "@/lib/types";
import { useFoodCart } from "@/store/cart";
import { useLocation } from "@/store/location";
import MenuItemCard, { formatTime } from "./MenuItemCard";
import { PageLoader } from "./Spinner";

/** Minutes since midnight in India - restaurant opening hours are local (IST) times. */
function minutesNowIst(): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const get = (t: string) =>
    Number(parts.find((p) => p.type === t)?.value ?? 0);
  return (get("hour") % 24) * 60 + get("minute");
}

/** True when `now` falls inside opening-closing (closing earlier than opening means past midnight; equal means 24 h). */
function withinHours(opening: string, closing: string, now: number): boolean {
  const [oh, om] = opening.split(":").map(Number);
  const [ch, cm] = closing.split(":").map(Number);
  const from = oh * 60 + om;
  const to = ch * 60 + cm;
  if (from === to) return true;
  return from < to ? now >= from && now < to : now >= from || now < to;
}

interface Loaded {
  key: string;
  vendor?: CatalogVendor;
  menu?: Menu;
  error?: string;
}

export default function RestaurantView() {
  const { vendorId } = useParams<{ vendorId: string }>();
  const location = useLocation((s) => s.location);
  const [vegOnly, setVegOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [state, setState] = useState<Loaded | null>(null);
  const [nowIst] = useState(minutesNowIst);
  const cart = useFoodCart((s) => s.cart);

  const key = JSON.stringify([
    vendorId,
    vegOnly,
    location?.latitude,
    location?.longitude,
  ]);

  useEffect(() => {
    const controller = new AbortController();
    const opts = { auth: false, signal: controller.signal } as const;
    Promise.all([
      api<CatalogVendor>(`/v1/catalog/food-vendors/${vendorId}`, {
        ...opts,
        query: { latitude: location?.latitude, longitude: location?.longitude },
      }),
      api<Menu>(`/v1/catalog/food-vendors/${vendorId}/menu`, {
        ...opts,
        query: { vegOnly: vegOnly || undefined },
      }),
    ])
      .then(([vendor, menu]) => setState({ key, vendor, menu }))
      .catch((e) => {
        if ((e as Error).name !== "AbortError")
          setState({ key, error: errorMessage(e) });
      });
    return () => controller.abort();
  }, [key, vendorId, vegOnly, location?.latitude, location?.longitude]);

  const loaded = state && state.key === key ? state : null;

  const categories = useMemo(() => {
    const term = search.trim().toLowerCase();
    return [...(loaded?.menu?.categories ?? [])]
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((c) => ({
        ...c,
        items: [...(c.items ?? [])]
          .filter(
            (i) =>
              !term ||
              i.name.toLowerCase().includes(term) ||
              i.description?.toLowerCase().includes(term),
          )
          .sort(
            (a, b) =>
              Number(b.available) - Number(a.available) ||
              a.displayOrder - b.displayOrder,
          ),
      }))
      .filter((c) => c.items.length > 0);
  }, [loaded, search]);

  if (loaded?.error) {
    return (
      <div className="mt-10 text-center">
        <p className="text-gray-600">{loaded.error}</p>
        <Link href="/food" className="btn-outline mt-4">
          Back to restaurants
        </Link>
      </div>
    );
  }
  if (!loaded?.vendor) return <PageLoader label="Loading menu..." />;

  const v = loaded.vendor;
  const inHours = Boolean(
    v.openingTime &&
    v.closingTime &&
    withinHours(formatTime(v.openingTime), formatTime(v.closingTime), nowIst),
  );
  const cartHere = cart.merchant?.id === v.id && cart.itemCount > 0;

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-24">
      <Link
        href="/food"
        className="inline-flex items-center gap-2 text-sm text-blue-600 hover:underline"
      >
        <FaArrowLeft /> All restaurants
      </Link>

      <section className="card flex flex-wrap items-center gap-5">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-orange-50">
          {v.logoUrl ? (
            <Image
              src={v.logoUrl}
              alt={v.outletName}
              fill
              sizes="80px"
              className="object-cover"
            />
          ) : (
            <div
              className="flex h-full items-center justify-center text-4xl"
              aria-hidden
            >
              🍲
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold text-gray-900">{v.outletName}</h1>
          <p className="text-sm text-gray-500">{v.cuisines?.join(", ")}</p>
          {v.address && (
            <p className="text-xs text-gray-400">
              {[v.address.addressLine1, v.address.city]
                .filter(Boolean)
                .join(", ")}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          {v.estimatedDeliveryMinutes != null && (
            <span className="flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 font-semibold text-orange-700">
              <FaClock /> {v.estimatedDeliveryMinutes} mins
            </span>
          )}
          {v.distanceKm != null && (
            <span className="rounded-full bg-gray-100 px-3 py-1">
              {Number(v.distanceKm).toFixed(1)} km
            </span>
          )}
          <span
            className={`rounded-full px-3 py-1 font-semibold text-white ${v.openNow ? "bg-green-600" : "bg-red-500"}`}
          >
            {v.openNow ? "Open now" : "Closed"}
          </span>
        </div>
        <div className="w-full text-xs text-gray-500">
          {v.openingTime &&
            v.closingTime &&
            `Hours ${formatTime(v.openingTime)} - ${formatTime(v.closingTime)}`}
          {v.minOrderAmount != null &&
            Number(v.minOrderAmount) > 0 &&
            ` · Minimum order ${formatPrice(v.minOrderAmount)}`}
          {v.packagingCharge != null &&
            Number(v.packagingCharge) > 0 &&
            ` · Packaging ${formatPrice(v.packagingCharge)}`}
        </div>
        {!v.openNow && (
          <div className="w-full rounded-lg bg-red-50 p-3 text-sm text-red-700">
            <p className="font-semibold">
              {inHours
                ? `${v.outletName} has paused taking orders for now.`
                : `${v.outletName} is closed right now${v.openingTime ? ` - opens at ${formatTime(v.openingTime)}` : ""}.`}
            </p>
            <p>
              You can look through the menu, but items can&apos;t be added until
              it&apos;s open.{" "}
              <Link href="/food" className="font-semibold underline">
                Order from another restaurant
              </Link>
            </p>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-4">
        <div className="relative min-w-60 flex-1">
          <FaMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search in menu"
            aria-label="Search in menu"
            className="input pl-9"
          />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={vegOnly}
            onChange={(e) => setVegOnly(e.target.checked)}
            className="h-4 w-4 accent-green-600"
          />
          Veg only
        </label>
      </div>

      {categories.length > 0 && (
        <nav
          className="flex gap-2 overflow-x-auto pb-1"
          aria-label="Menu categories"
        >
          {categories.map((c) => (
            <a
              key={c.id}
              href={`#cat-${c.id}`}
              className="shrink-0 rounded-full bg-white px-3 py-1 text-sm text-gray-700 shadow-sm hover:text-blue-600"
            >
              {c.name} ({c.items.length})
            </a>
          ))}
        </nav>
      )}

      {categories.length === 0 ? (
        <p className="py-12 text-center text-gray-500">No dishes found.</p>
      ) : (
        categories.map((c) => (
          <section
            key={c.id}
            id={`cat-${c.id}`}
            className="card scroll-mt-32 py-2"
          >
            <h2 className="pt-3 text-lg font-bold text-gray-900">{c.name}</h2>
            {c.description && (
              <p className="text-sm text-gray-500">{c.description}</p>
            )}
            <div className="divide-y divide-gray-100">
              {c.items.map((item) => (
                <MenuItemCard key={item.id} item={item} closed={!v.openNow} />
              ))}
            </div>
          </section>
        ))
      )}

      {cartHere && (
        <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
          <Link
            href="/food/cart"
            className="flex w-full max-w-xl items-center justify-between rounded-2xl bg-green-600 px-5 py-3 font-semibold text-white shadow-xl hover:bg-green-700"
          >
            <span>
              {cart.itemCount} item{cart.itemCount === 1 ? "" : "s"}
              {cart.bill ? ` · ${formatPrice(cart.bill.totalAmount)}` : ""}
            </span>
            <span>View cart →</span>
          </Link>
        </div>
      )}
    </div>
  );
}
