"use client";

import Link from "next/link";
import toast from "react-hot-toast";
import { FaTrash, FaTriangleExclamation } from "react-icons/fa6";
import { errorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { KIND } from "@/lib/orders";
import type { Bill, OrderKind } from "@/lib/types";
import { cartStore } from "@/store/cart";
import AddToCartButton from "./AddToCartButton";
import { ProductImage } from "./ProductCard";
import { PageLoader } from "./Spinner";
import { useRequireAuth } from "./useRequireAuth";

export function BillSummary({ bill }: { bill: Bill }) {
  const row = (label: string, value: number, free = false) => (
    <div className="flex justify-between text-sm text-gray-600">
      <span>{label}</span>
      <span className={free && value === 0 ? "font-semibold text-green-600" : ""}>
        {free && value === 0 ? "FREE" : formatPrice(value)}
      </span>
    </div>
  );
  return (
    <div className="space-y-2">
      {row("Item total", bill.itemTotal)}
      {row("Delivery fee", bill.deliveryFee, true)}
      {bill.packagingCharge != null && bill.packagingCharge > 0 && row("Packaging charge", bill.packagingCharge)}
      {bill.platformFee != null && bill.platformFee > 0 && row("Platform fee", bill.platformFee)}
      {bill.handlingFee != null && bill.handlingFee > 0 && row("Handling fee", bill.handlingFee)}
      <div className="flex justify-between border-t border-dashed border-gray-200 pt-3 text-base font-bold text-gray-900">
        <span>To pay</span>
        <span>{formatPrice(bill.totalAmount)}</span>
      </div>
      {bill.amountToFreeDelivery != null && bill.amountToFreeDelivery > 0 && (
        <p className="rounded-lg bg-blue-50 px-3 py-2 text-center text-sm text-blue-700">
          Add items worth {formatPrice(bill.amountToFreeDelivery)} more for free delivery
        </p>
      )}
      {bill.savings != null && Number(bill.savings) > 0 && (
        <p className="rounded-lg bg-green-50 px-3 py-2 text-center text-sm font-semibold text-green-700">
          You save {formatPrice(bill.savings)} on this order
        </p>
      )}
    </div>
  );
}

export default function CartView({ kind = "grocery" }: { kind?: OrderKind }) {
  const { ready } = useRequireAuth();
  const { cart, loaded, remove, clear } = cartStore(kind)();
  const k = KIND[kind];

  if (!ready || !loaded) return <PageLoader label="Loading your cart..." />;

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto mt-10 max-w-md text-center">
        <div className="text-6xl">{kind === "food" ? "🍽️" : "🛒"}</div>
        <h1 className="mt-4 text-2xl font-bold text-gray-900">Your cart is empty</h1>
        <p className="mt-2 text-gray-500">Add items from a {k.merchantNoun} to get started.</p>
        <Link href={k.home} className="btn-primary mt-6">
          Start shopping
        </Link>
      </div>
    );
  }

  const handle = (fn: () => Promise<void>) => fn().catch((e) => toast.error(errorMessage(e)));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <section className="card p-0">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{k.label} cart</h1>
            {cart.merchant && <p className="text-sm text-gray-500">From {cart.merchant.name}</p>}
          </div>
          <button
            onClick={() => {
              if (window.confirm("Remove all items from your cart?")) handle(clear);
            }}
            className="text-sm font-medium text-red-600 hover:underline"
          >
            Empty cart
          </button>
        </div>

        <ul className="divide-y divide-gray-100">
          {cart.items.map((item) => (
            <li key={item.lineId} className="flex gap-4 px-5 py-4">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-gray-100 bg-white">
                <ProductImage src={item.imageUrl} alt={item.name} sizes="80px" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-gray-800">{item.name}</p>
                <p className="text-xs text-gray-500">{[item.variantName, item.brand, item.packSize].filter(Boolean).join(" · ")}</p>
                <p className="mt-1 flex items-baseline gap-2">
                  <span className="font-bold text-gray-900">{formatPrice(item.unitPrice)}</span>
                  {item.unitMrp != null && item.unitMrp > item.unitPrice && (
                    <span className="text-xs text-gray-400 line-through">{formatPrice(item.unitMrp)}</span>
                  )}
                </p>
                {(!item.available || item.issue) && (
                  <p className="mt-1 flex items-center gap-1 text-xs font-medium text-amber-700">
                    <FaTriangleExclamation /> {item.issue ?? "Currently unavailable"}
                  </p>
                )}
              </div>
              <div className="flex w-32 shrink-0 flex-col items-end justify-between gap-2">
                <AddToCartButton
                  kind={kind}
                  productId={item.productId}
                  variantId={item.variantId}
                  inStock={item.available}
                  maxOrderQuantity={item.maxOrderQuantity}
                />
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-gray-900">{formatPrice(item.lineTotal)}</span>
                  <button onClick={() => handle(() => remove(item.lineId))} aria-label={`Remove ${item.name}`} className="text-gray-400 hover:text-red-600">
                    <FaTrash className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <aside className="card h-fit space-y-4 lg:sticky lg:top-28">
        <h2 className="text-lg font-bold text-gray-900">Bill details</h2>
        {cart.bill && <BillSummary bill={cart.bill} />}
        {cart.issues.length > 0 && (
          <ul className="space-y-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            {cart.issues.map((issue) => (
              <li key={issue} className="flex gap-2">
                <FaTriangleExclamation className="mt-0.5 shrink-0" /> {issue}
              </li>
            ))}
          </ul>
        )}
        {cart.canCheckout ? (
          <Link href={k.checkoutPage} className="btn-primary w-full">
            Proceed to checkout
          </Link>
        ) : (
          <button disabled className="btn-primary w-full">
            Proceed to checkout
          </button>
        )}
        <Link href={k.home} className="block text-center text-sm text-blue-600 hover:underline">
          Continue shopping
        </Link>
      </aside>
    </div>
  );
}
