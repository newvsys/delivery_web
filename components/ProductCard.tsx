"use client";

import Image from "next/image";
import Link from "next/link";
import { formatPrice } from "@/lib/format";
import type { CatalogProduct } from "@/lib/types";
import AddToCartButton from "./AddToCartButton";

export function FoodTypeMark({ foodType }: { foodType?: string | null }) {
  if (!foodType) return null;
  const veg = foodType === "VEG";
  return (
    <span
      title={foodType.replace("_", " ").toLowerCase()}
      className={`inline-flex h-4 w-4 items-center justify-center rounded-sm border-2 ${veg ? "border-green-600" : "border-red-600"}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${veg ? "bg-green-600" : "bg-red-600"}`} />
    </span>
  );
}

export function ProductImage({ src, alt, sizes }: { src?: string | null; alt: string; sizes: string }) {
  if (!src) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gray-50 text-4xl text-gray-300" aria-hidden>
        🛒
      </div>
    );
  }
  return <Image src={src} alt={alt} fill sizes={sizes} className="object-contain p-2" />;
}

export default function ProductCard({ product, storeId }: { product: CatalogProduct; storeId: string }) {
  const href = `/product/${storeId}/${product.id}`;
  const hasDiscount = product.mrp != null && Number(product.mrp) > Number(product.price);

  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition hover:shadow-md">
      <Link href={href} className="relative block aspect-square w-full bg-white">
        <ProductImage src={product.imageUrl} alt={product.name} sizes="(max-width: 640px) 50vw, 20vw" />
        {hasDiscount && product.discountPercent ? (
          <span className="absolute left-2 top-2 rounded-full bg-yellow-400 px-2.5 py-0.5 text-xs font-bold text-gray-900 shadow-sm">
            {product.discountPercent}% OFF
          </span>
        ) : null}
        {product.fewLeft && product.inStock && (
          <span className="absolute bottom-2 left-2 rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-semibold text-orange-700">
            Only few left
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-1 px-3 pb-3 pt-2">
        <div className="flex items-center gap-1.5 text-xs text-gray-500">
          <FoodTypeMark foodType={product.foodType} />
          {product.packSize && <span>{product.packSize}</span>}
        </div>
        <Link href={href} className="line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-gray-800 hover:text-blue-600">
          {product.name}
        </Link>
        {product.brand && <p className="truncate text-xs text-gray-500">{product.brand}</p>}
        <p className="mt-auto flex items-baseline gap-2 pt-1">
          <span className="text-lg font-bold text-gray-900">{formatPrice(product.price)}</span>
          {hasDiscount && <span className="text-sm text-gray-400 line-through">{formatPrice(product.mrp)}</span>}
        </p>
        <AddToCartButton productId={product.id} inStock={product.inStock} maxOrderQuantity={product.maxOrderQuantity} />
      </div>
    </div>
  );
}
