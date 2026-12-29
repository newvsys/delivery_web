const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

export function formatPrice(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  return inr.format(Number.isFinite(n) ? n : 0).replace(/\.00$/, "");
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "";
  return new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

/** Accepts e-mail, or 9876543210 / 09876543210 / 919876543210 / +91 98765 43210 style phone numbers. */
export function normalizeIdentifier(value: string): string {
  const trimmed = value.trim();
  if (trimmed.includes("@")) return trimmed.toLowerCase();
  return normalizePhone(trimmed);
}

export function normalizePhone(value: string): string {
  const digits = value.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits;
  const plain = digits.replace(/^0+/, "");
  if (plain.length === 10) return `+91${plain}`;
  if (plain.length === 12 && plain.startsWith("91")) return `+${plain}`;
  return digits;
}

export const ORDER_STATUS_LABEL: Record<string, string> = {
  PAYMENT_PENDING: "Payment pending",
  PLACED: "Order placed",
  ACCEPTED: "Being packed",
  PACKED: "Packed",
  READY: "Ready for pickup",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  DELIVERY_FAILED: "Delivery failed",
  CANCELLED: "Cancelled",
};

export function orderStatusClass(status: string): string {
  switch (status) {
    case "DELIVERED":
      return "bg-green-100 text-green-700";
    case "CANCELLED":
    case "DELIVERY_FAILED":
      return "bg-red-100 text-red-700";
    case "PAYMENT_PENDING":
      return "bg-amber-100 text-amber-700";
    default:
      return "bg-blue-100 text-blue-700";
  }
}
