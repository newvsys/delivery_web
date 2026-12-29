import type { Bill, Cart, CartItem, OrderKind } from "./types";

type Raw = Record<string, unknown>;

export const num = (v: unknown, fallback = 0) => {
  const n = Number(v);
  return v !== null && v !== undefined && v !== "" && Number.isFinite(n) ? n : fallback;
};
const optNum = (v: unknown) => (v === null || v === undefined || v === "" ? undefined : num(v));
export const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

const rupees = (n: number) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** Readable text for cart / line issue codes (EMPTY, STORE_CLOSED, MIN_ORDER_VALUE_NOT_MET, ...). */
function codeText(code: string, bill?: Bill | null): string | null {
  switch (code) {
    case "EMPTY":
      return null;
    case "STORE_CLOSED":
      return "The store is closed right now.";
    case "RESTAURANT_CLOSED":
      return "The restaurant is closed right now.";
    case "ITEMS_UNAVAILABLE":
      return "Some items are no longer available - remove them to continue.";
    case "MIN_ORDER_VALUE_NOT_MET":
      return bill?.minOrderValue
        ? `Minimum order is ${rupees(bill.minOrderValue)} - add items worth ${rupees(Math.max(0, bill.minOrderValue - bill.itemTotal))} more.`
        : "Your order is below the minimum order value.";
    case "OUT_OF_STOCK":
      return "Out of stock";
    case "INSUFFICIENT_STOCK":
      return "Only limited stock left";
    case "UNAVAILABLE":
    case "NOT_AVAILABLE":
      return "Not available";
    default:
      return /^[A-Z][A-Z0-9_]+$/.test(code) ? code.charAt(0) + code.slice(1).toLowerCase().replaceAll("_", " ") : code;
  }
}

function issueText(issue: unknown, bill?: Bill | null): string | null {
  if (!issue) return null;
  if (typeof issue === "string") return codeText(issue, bill);
  const i = issue as Raw;
  const code = str(i.code);
  return str(i.message) ?? str(i.detail) ?? str(i.reason) ?? (code ? codeText(code, bill) : null);
}

/** Bills use `totalAmount` (orders) or `grandTotal` (carts). */
export function normalizeBill(raw: unknown): Bill | null {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Raw;
  return {
    itemTotal: num(b.itemTotal),
    mrpTotal: optNum(b.mrpTotal),
    savings: optNum(b.savings),
    deliveryFee: num(b.deliveryFee),
    handlingFee: optNum(b.handlingFee),
    packagingCharge: optNum(b.packagingCharge),
    platformFee: optNum(b.platformFee),
    totalAmount: num(b.totalAmount ?? b.grandTotal ?? b.totalPayable),
    minOrderValue: optNum(b.minOrderValue),
    amountToFreeDelivery: optNum(b.amountToFreeDelivery),
  };
}

function toItem(raw: Raw, kind: OrderKind): CartItem {
  const product = ((raw.product ?? raw.menuItem ?? raw.item) as Raw | undefined) ?? {};
  const variant = (raw.variant as Raw | undefined) ?? {};
  const quantity = num(raw.quantity, 1);
  const unitPrice = num(raw.unitPrice ?? raw.price ?? variant.price ?? product.price);
  const available = raw.available ?? raw.inStock ?? product.available ?? product.inStock;
  const productId = String(raw.productId ?? raw.menuItemId ?? product.id ?? raw.id);
  const mrp = raw.unitMrp ?? raw.mrp ?? product.mrp;
  const max = raw.maxOrderQuantity ?? product.maxOrderQuantity;
  return {
    lineId: kind === "food" ? String(raw.cartItemId ?? raw.id ?? productId) : productId,
    productId,
    variantId: str(raw.variantId) ?? str(variant.id) ?? null,
    variantName: str(raw.variantName) ?? str(variant.name) ?? null,
    name: str(raw.name) ?? str(raw.productName) ?? str(raw.itemName) ?? str(product.name) ?? "Item",
    brand: str(raw.brand) ?? str(product.brand),
    packSize: str(raw.packSize) ?? str(product.packSize),
    foodType: str(raw.foodType) ?? str(product.foodType),
    imageUrl: str(raw.imageUrl) ?? str(product.imageUrl),
    unitPrice,
    unitMrp: mrp != null ? num(mrp) : null,
    quantity,
    lineTotal: num(raw.lineTotal, unitPrice * quantity),
    available: available === undefined ? true : Boolean(available),
    maxOrderQuantity: max != null ? num(max) : undefined,
    issue: issueText(raw.issue) ?? str(raw.availabilityMessage) ?? null,
  };
}

/** Cart lines are only loosely documented, so map them defensively to a stable shape. */
export function normalizeCart(raw: unknown, kind: OrderKind): Cart {
  const r = (raw ?? {}) as Raw;
  const items = Array.isArray(r.items) ? (r.items as Raw[]).map((i) => toItem(i, kind)) : [];
  const m = (r.store ?? r.restaurant ?? r.vendor) as Raw | undefined;
  const merchant = m
    ? { id: String(m.id), name: str(m.centerName) ?? str(m.outletName) ?? str(m.name) ?? "Store" }
    : null;
  const bill = normalizeBill(r.bill);
  const issues = Array.isArray(r.issues)
    ? (r.issues as unknown[]).map((i) => issueText(i, bill)).filter((x): x is string => Boolean(x))
    : [];
  return {
    merchant,
    items,
    itemCount: num(r.itemCount, items.reduce((sum, i) => sum + i.quantity, 0)),
    bill,
    canCheckout: r.canCheckout === undefined ? items.length > 0 : Boolean(r.canCheckout),
    issues,
  };
}

export const EMPTY_CART: Cart = { merchant: null, items: [], itemCount: 0, bill: null, canCheckout: false, issues: [] };
