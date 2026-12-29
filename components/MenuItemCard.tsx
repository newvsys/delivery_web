"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { FaClock, FaStar } from "react-icons/fa6";
import { formatPrice } from "@/lib/format";
import type { CatalogVendor, MenuItem } from "@/lib/types";
import AddToCartButton from "./AddToCartButton";
import { FoodTypeMark } from "./ProductCard";

/** LocalTime may arrive as "HH:mm:ss" or as {hour, minute}. */
export function formatTime(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 5);
  const t = value as { hour?: number; minute?: number };
  return `${String(t.hour ?? 0).padStart(2, "0")}:${String(t.minute ?? 0).padStart(2, "0")}`;
}

export function VendorCard({ vendor }: { vendor: CatalogVendor }) {
  const image = vendor.coverImageUrl ?? vendor.logoUrl;
  return (
    <Link
      href={`/food/restaurant/${vendor.id}`}
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition hover:shadow-md ${
        vendor.openNow ? "" : "opacity-70 grayscale"
      }`}
    >
      <div className="relative aspect-[16/9] w-full bg-gradient-to-br from-orange-100 to-rose-100">
        {image ? (
          <Image
            src={image}
            alt={vendor.outletName}
            fill
            sizes="(max-width: 640px) 100vw, 25vw"
            className="object-cover"
          />
        ) : (
          <div
            className="flex h-full items-center justify-center text-5xl"
            aria-hidden
          >
            🍲
          </div>
        )}
        {!vendor.openNow && (
          <span className="absolute left-2 top-2 rounded-full bg-gray-900/80 px-2.5 py-0.5 text-xs font-semibold text-white">
            Closed
            {vendor.openingTime
              ? ` · opens ${formatTime(vendor.openingTime)}`
              : ""}
          </span>
        )}
        {vendor.foodPreference === "PURE_VEG" && (
          <span className="absolute right-2 top-2 rounded-full bg-green-600 px-2.5 py-0.5 text-xs font-semibold text-white">
            Pure veg
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <h3 className="truncate font-bold text-gray-900 group-hover:text-blue-600">
          {vendor.outletName}
        </h3>
        <p className="truncate text-sm text-gray-500">
          {vendor.cuisines?.join(", ")}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs font-medium text-gray-600">
          {vendor.estimatedDeliveryMinutes != null && (
            <span className="flex items-center gap-1">
              <FaClock className="text-orange-500" />{" "}
              {vendor.estimatedDeliveryMinutes} mins
            </span>
          )}
          {vendor.distanceKm != null && (
            <span>{Number(vendor.distanceKm).toFixed(1)} km</span>
          )}
          {vendor.minOrderAmount != null &&
            Number(vendor.minOrderAmount) > 0 && (
              <span>Min {formatPrice(vendor.minOrderAmount)}</span>
            )}
        </div>
      </div>
    </Link>
  );
}

/** Dish row with portion (variant) picker and add-to-cart stepper. */
export default function MenuItemCard({
  item,
  vendor,
  closed = false,
}: {
  item: MenuItem;
  vendor?: CatalogVendor;
  closed?: boolean;
}) {
  const variants = [...(item.variants ?? [])].sort(
    (a, b) => a.displayOrder - b.displayOrder,
  );
  const initial =
    variants.find((v) => v.defaultVariant && v.inStock) ??
    variants.find((v) => v.inStock) ??
    variants[0];
  const [variantId, setVariantId] = useState<string | undefined>(initial?.id);
  const variant = variants.find((v) => v.id === variantId);

  const price = variant?.price ?? item.price;
  const mrp = variant ? variant.mrp : item.mrp;
  const hasDiscount = mrp != null && Number(mrp) > Number(price);
  const available =
    item.available && item.inStock && (variant ? variant.inStock : true);

  return (
    <div className={`flex gap-4 py-5 ${available ? "" : "opacity-60"}`}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <FoodTypeMark foodType={item.foodType} />
          {item.bestseller && (
            <span className="flex items-center gap-1 text-xs font-semibold text-orange-600">
              <FaStar className="h-3 w-3" /> Bestseller
            </span>
          )}
          {item.recommended && !item.bestseller && (
            <span className="text-xs font-semibold text-blue-600">
              Recommended
            </span>
          )}
        </div>
        <h3 className="mt-1 font-semibold text-gray-900">{item.name}</h3>
        {vendor && (
          <Link
            href={`/food/restaurant/${vendor.id}`}
            className="text-xs text-blue-600 hover:underline"
          >
            {vendor.outletName}
            {vendor.estimatedDeliveryMinutes != null
              ? ` · ${vendor.estimatedDeliveryMinutes} mins`
              : ""}
          </Link>
        )}
        <p className="mt-1 flex items-baseline gap-2">
          <span className="font-bold text-gray-900">{formatPrice(price)}</span>
          {hasDiscount && (
            <span className="text-sm text-gray-400 line-through">
              {formatPrice(mrp)}
            </span>
          )}
        </p>
        {item.description && (
          <p className="mt-1 line-clamp-2 text-sm text-gray-500">
            {item.description}
          </p>
        )}
        {item.serves != null && item.serves > 0 && (
          <p className="mt-1 text-xs text-gray-400">Serves {item.serves}</p>
        )}
      </div>
      <div className="flex w-32 shrink-0 flex-col items-center gap-2">
        <div className="relative h-24 w-32 overflow-hidden rounded-xl bg-gray-50">
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt={item.name}
              fill
              sizes="128px"
              className="object-cover"
            />
          ) : (
            <div
              className="flex h-full items-center justify-center text-3xl"
              aria-hidden
            >
              🍛
            </div>
          )}
        </div>
        {variants.length > 1 && (
          <select
            value={variantId}
            onChange={(e) => setVariantId(e.target.value)}
            aria-label={`Portion for ${item.name}`}
            className="h-8 w-full rounded-full border border-gray-300 bg-white px-2 text-xs"
          >
            {variants.map((v) => (
              <option key={v.id} value={v.id} disabled={!v.inStock}>
                {v.name} - {formatPrice(v.price)}
                {v.inStock ? "" : " (sold out)"}
              </option>
            ))}
          </select>
        )}
        <AddToCartButton
          kind="food"
          productId={item.id}
          variantId={variantId}
          inStock={available}
          closed={closed}
        />
      </div>
    </div>
  );
}
