import type { RazorpayOptions } from "./types";

const SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";

export interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayFailure {
  error?: { code?: string; description?: string; reason?: string; metadata?: Record<string, string> };
}

interface RazorpayInstance {
  open(): void;
  on(event: "payment.failed", handler: (response: RazorpayFailure) => void): void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let loading: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (typeof window !== "undefined" && window.Razorpay) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SCRIPT_URL;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        loading = null;
        reject(new Error("Could not load Razorpay checkout."));
      };
      document.body.appendChild(script);
    });
  }
  return loading;
}

export type PaymentOutcome =
  | { status: "success"; response: RazorpaySuccess }
  | { status: "failed"; failure: RazorpayFailure }
  | { status: "dismissed" };

/** Opens Razorpay Checkout with the options returned by the API and resolves with the outcome. */
export async function openRazorpay(options: RazorpayOptions): Promise<PaymentOutcome> {
  await loadScript();
  if (!window.Razorpay) throw new Error("Razorpay checkout is unavailable.");
  const Razorpay = window.Razorpay;

  return new Promise((resolve) => {
    let failure: RazorpayFailure | null = null;
    const rzp = new Razorpay({
      key: options.keyId,
      order_id: options.razorpayOrderId,
      amount: options.amount,
      currency: options.currency ?? "INR",
      name: options.name ?? "Delivery",
      description: options.description,
      prefill: options.prefill,
      theme: { color: "#2563eb" },
      handler: (response: RazorpaySuccess) => resolve({ status: "success", response }),
      modal: {
        ondismiss: () => resolve(failure ? { status: "failed", failure } : { status: "dismissed" }),
      },
    });
    rzp.on("payment.failed", (response) => {
      failure = response;
    });
    rzp.open();
  });
}
