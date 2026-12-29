import { normalizeBill, num, str } from "./cart";
import type { Order, OrderItem, OrderKind } from "./types";

type Raw = Record<string, unknown>;

/** Per-section routes and API paths, so grocery and food share the same views. */
export const KIND = {
  grocery: {
    label: "Insta Grocery",
    home: "/",
    cartApi: "/v1/customers/me/grocery-cart",
    ordersApi: "/v1/customers/me/grocery-orders",
    cartPage: "/cart",
    checkoutPage: "/checkout",
    ordersPage: "/orders",
    mismatchCode: "CART_STORE_MISMATCH",
    merchantNoun: "store",
  },
  food: {
    label: "Insta Food",
    home: "/food",
    cartApi: "/v1/customers/me/food-cart",
    ordersApi: "/v1/customers/me/food-orders",
    cartPage: "/food/cart",
    checkoutPage: "/food/checkout",
    ordersPage: "/food/orders",
    mismatchCode: "CART_VENDOR_MISMATCH",
    merchantNoun: "restaurant",
  },
} as const satisfies Record<OrderKind, unknown>;

export function kindFromPath(pathname: string | null): OrderKind {
  return pathname === "/food" || pathname?.startsWith("/food/") ? "food" : "grocery";
}

function toItem(raw: Raw, index: number): OrderItem {
  const quantity = num(raw.quantity, 1);
  const unitPrice = num(raw.unitPrice ?? raw.price);
  const variant = str(raw.variantName);
  return {
    key: `${String(raw.productId ?? raw.menuItemId ?? raw.id ?? "")}-${str(raw.variantId) ?? ""}-${index}`,
    name: str(raw.name) ?? str(raw.productName) ?? str(raw.itemName) ?? "Item",
    detail: [variant, str(raw.packSize)].filter(Boolean).join(" · ") || null,
    imageUrl: str(raw.imageUrl),
    unitPrice,
    quantity,
    lineTotal: num(raw.lineTotal, unitPrice * quantity),
  };
}

export function normalizeOrder(raw: unknown): Order {
  const r = (raw ?? {}) as Raw;
  const m = ((r.store ?? r.restaurant) as Raw | undefined) ?? {};
  const items = Array.isArray(r.items) ? (r.items as Raw[]).map(toItem) : [];
  return {
    ...(r as unknown as Order),
    merchantName: str(m.centerName) ?? str(m.outletName) ?? str(m.name) ?? "",
    items,
    itemCount: num(r.itemCount, items.reduce((s, i) => s + i.quantity, 0)),
    bill: normalizeBill(r.bill) ?? { itemTotal: 0, deliveryFee: 0, totalAmount: 0 },
  };
}
