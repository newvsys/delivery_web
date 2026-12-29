"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { FaArrowLeft } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import type { CatalogProduct } from "@/lib/types";
import AddToCartButton from "./AddToCartButton";
import { FoodTypeMark, ProductImage } from "./ProductCard";
import { PageLoader } from "./Spinner";

export default function ProductDetailView() {
  const { centerId, productId } = useParams<{ centerId: string; productId: string }>();
  const [product, setProduct] = useState<CatalogProduct | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api<CatalogProduct>(`/v1/catalog/grocery/stores/${centerId}/products/${productId}`, {
      auth: false,
      signal: controller.signal,
    })
      .then(setProduct)
      .catch((e) => {
        if ((e as Error).name !== "AbortError") setError(errorMessage(e));
      });
    return () => controller.abort();
  }, [centerId, productId]);

  if (error) {
    return (
      <div className="mt-10 text-center">
        <p className="text-gray-600">{error}</p>
        <Link href="/" className="btn-outline mt-4">
          Back to store
        </Link>
      </div>
    );
  }
  if (!product) return <PageLoader />;

  const hasDiscount = product.mrp != null && Number(product.mrp) > Number(product.price);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <Link href="/" className="inline-flex items-center gap-2 text-sm text-blue-600 hover:underline">
        <FaArrowLeft /> Back to store
      </Link>
      <div className="card grid gap-8 md:grid-cols-2">
        <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-white">
          <ProductImage src={product.imageUrl} alt={product.name} sizes="(max-width: 768px) 100vw, 50vw" />
          {hasDiscount && product.discountPercent ? (
            <span className="absolute left-3 top-3 rounded-full bg-yellow-400 px-3 py-1 text-sm font-bold text-gray-900">
              {product.discountPercent}% OFF
            </span>
          ) : null}
        </div>
        <div className="flex flex-col gap-3">
          {product.brand && <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">{product.brand}</p>}
          <h1 className="text-2xl font-bold text-gray-900">{product.name}</h1>
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <FoodTypeMark foodType={product.foodType} />
            {product.packSize && <span>{product.packSize}</span>}
          </div>
          <p className="flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-gray-900">{formatPrice(product.price)}</span>
            {hasDiscount && (
              <>
                <span className="text-lg text-gray-400 line-through">{formatPrice(product.mrp)}</span>
                <span className="text-sm font-semibold text-green-600">Save {formatPrice(Number(product.mrp) - Number(product.price))}</span>
              </>
            )}
          </p>
          <p className="text-xs text-gray-500">Inclusive of all taxes</p>
          {!product.inStock ? (
            <p className="font-semibold text-red-600">Out of stock</p>
          ) : product.fewLeft ? (
            <p className="font-semibold text-orange-600">Only a few left</p>
          ) : (
            <p className="font-semibold text-green-600">In stock</p>
          )}
          <div className="max-w-xs">
            <AddToCartButton productId={product.id} inStock={product.inStock} maxOrderQuantity={product.maxOrderQuantity} size="lg" />
          </div>
          {product.description && (
            <div className="mt-4 border-t border-gray-100 pt-4">
              <h2 className="mb-1 font-semibold text-gray-900">About this product</h2>
              <p className="whitespace-pre-line text-sm leading-6 text-gray-600">{product.description}</p>
            </div>
          )}
          {product.tags?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {product.tags.map((t) => (
                <span key={t} className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-600">
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
