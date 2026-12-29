import { api } from "./api";
import { openRazorpay } from "./razorpay";
import type { RazorpayOptions } from "./types";

export type PayResult = "paid" | "failed" | "dismissed";

/** Runs Razorpay Checkout for an order and reports the result to the API (`ordersApi` = grocery or food orders path). */
export async function payOrder(ordersApi: string, orderId: string, options: RazorpayOptions): Promise<PayResult> {
  const outcome = await openRazorpay(options);

  if (outcome.status === "success") {
    const r = outcome.response;
    await api(`${ordersApi}/${orderId}/payment/verify`, {
      method: "POST",
      body: {
        razorpayOrderId: r.razorpay_order_id,
        razorpayPaymentId: r.razorpay_payment_id,
        razorpaySignature: r.razorpay_signature,
      },
    });
    return "paid";
  }

  if (outcome.status === "failed") {
    const err = outcome.failure.error ?? {};
    // Best effort: the order stays payable until it expires, so a reporting error is not shown.
    await api(`${ordersApi}/${orderId}/payment/failure`, {
      method: "POST",
      body: {
        razorpayOrderId: err.metadata?.order_id ?? options.razorpayOrderId,
        razorpayPaymentId: err.metadata?.payment_id,
        code: err.code,
        description: err.description ?? err.reason,
      },
    }).catch(() => undefined);
    return "failed";
  }

  return "dismissed";
}

/** Gets fresh Razorpay options to pay (or retry paying) an unpaid online order. */
export function paymentOptions(ordersApi: string, orderId: string) {
  return api<RazorpayOptions>(`${ordersApi}/${orderId}/payment`, { method: "POST" });
}
