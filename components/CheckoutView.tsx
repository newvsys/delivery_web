"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaLocationCrosshairs, FaMoneyBillWave, FaPlus, FaCreditCard } from "react-icons/fa6";
import { ApiError, api, errorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { KIND } from "@/lib/orders";
import { payOrder } from "@/lib/payment";
import type { Address, CheckoutRequest, OrderKind, PaymentMethod, RazorpayOptions } from "@/lib/types";
import { cartStore } from "@/store/cart";
import { detectCurrentLocation, useLocation, type DeliveryPoint } from "@/store/location";
import AddressForm, { ADDRESSES_API as ADDRESSES } from "./AddressForm";
import { BillSummary } from "./CartView";
import { addressText } from "./LocationPicker";
import { PageLoader, Spinner } from "./Spinner";
import { useRequireAuth } from "./useRequireAuth";

const CURRENT = "__current__";

interface CheckoutResponse {
  order?: { id: string };
  payment?: RazorpayOptions | null;
  id?: string;
  orderId?: string;
}

export default function CheckoutView({ kind = "grocery" }: { kind?: OrderKind }) {
  const { ready } = useRequireAuth();
  const router = useRouter();
  const useStore = cartStore(kind);
  const k = KIND[kind];
  const { cart, loaded, load } = useStore();
  const location = useLocation((s) => s.location);

  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [detected, setDetected] = useState<DeliveryPoint | null>(null);
  const [adding, setAdding] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH_ON_DELIVERY");
  const [note, setNote] = useState("");
  const [placing, setPlacing] = useState(false);
  const [detecting, setDetecting] = useState(false);

  // GPS point picked on this page, else the header location when it is not a saved address.
  const current = detected ?? (location && !location.addressId ? location : null);
  const preferredAddressId = location?.addressId;
  const selected =
    chosen ??
    (addresses && preferredAddressId && addresses.some((a) => a.id === preferredAddressId)
      ? preferredAddressId
      : (addresses?.[0]?.id ?? (current ? CURRENT : null)));

  useEffect(() => {
    if (!ready) return;
    api<Address[]>(ADDRESSES)
      .then(setAddresses)
      .catch((e) => {
        toast.error(errorMessage(e));
        setAddresses([]);
      });
    // Refresh live prices / availability before paying.
    useStore.getState().load().catch(() => undefined);
  }, [ready, useStore]);

  if (!ready || !loaded || addresses === null) return <PageLoader label="Preparing checkout..." />;

  if (cart.items.length === 0 && !placing) {
    return (
      <div className="mx-auto mt-10 max-w-md text-center">
        <h1 className="text-2xl font-bold text-gray-900">Your cart is empty</h1>
        <Link href={k.home} className="btn-primary mt-6">
          Start shopping
        </Link>
      </div>
    );
  }

  const useCurrentLocation = async () => {
    setDetecting(true);
    try {
      const p = await detectCurrentLocation();
      setDetected(p);
      setChosen(CURRENT);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setDetecting(false);
    }
  };

  const placeOrder = async () => {
    if (!selected) {
      toast.error("Choose a delivery address.");
      return;
    }
    const request: CheckoutRequest = { paymentMethod, customerNote: note.trim() || undefined };
    if (selected === CURRENT) {
      if (!current) return;
      request.deliveryLocation = {
        latitude: current.latitude,
        longitude: current.longitude,
        accuracyMeters: current.accuracyMeters,
      };
    } else {
      request.addressId = selected;
    }

    setPlacing(true);
    try {
      const res = await api<CheckoutResponse>(k.ordersApi, { method: "POST", body: request });
      const orderId = res.order?.id ?? res.orderId ?? res.id;
      await load().catch(() => undefined);
      if (!orderId) throw new Error("Order placed, but the response had no order id.");

      if (paymentMethod === "ONLINE" && res.payment) {
        const result = await payOrder(k.ordersApi, orderId, res.payment);
        if (result === "paid") toast.success("Payment successful. Order placed!");
        else if (result === "failed") toast.error("Payment failed. You can retry from the order page.");
        else toast("Payment not completed. You can pay from the order page before it expires.");
      } else {
        toast.success("Order placed!");
      }
      router.replace(`${k.ordersPage}/${orderId}`);
    } catch (e) {
      if (
        e instanceof ApiError &&
        ["CART_ITEMS_UNAVAILABLE", "INSUFFICIENT_STOCK", "MIN_ORDER_VALUE_NOT_MET", "RESTAURANT_CLOSED", "STORE_CLOSED"].includes(e.code)
      ) {
        await load().catch(() => undefined);
      }
      toast.error(errorMessage(e));
      setPlacing(false);
    }
  };

  const option = (active: boolean) =>
    `flex w-full cursor-pointer items-start gap-3 rounded-xl border p-4 text-left transition ${
      active ? "border-blue-600 bg-blue-50 ring-1 ring-blue-600" : "border-gray-200 hover:border-blue-300"
    }`;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <section className="card">
          <h2 className="text-lg font-bold text-gray-900">Delivery address</h2>
          <div className="mt-4 space-y-3">
            {addresses.map((a) => (
              <label key={a.id} className={option(selected === a.id)}>
                <input type="radio" name="address" checked={selected === a.id} onChange={() => setChosen(a.id)} className="mt-1 accent-blue-600" />
                <span>
                  <span className="font-semibold text-gray-900">{a.label}</span>
                  {a.isDefault && <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700">Primary</span>}
                  <span className="block text-sm text-gray-600">{addressText(a)}</span>
                </span>
              </label>
            ))}

            {current ? (
              <label className={option(selected === CURRENT)}>
                <input type="radio" name="address" checked={selected === CURRENT} onChange={() => setChosen(CURRENT)} className="mt-1 accent-blue-600" />
                <span>
                  <span className="font-semibold text-gray-900">Current location</span>
                  <span className="block text-sm text-gray-600">
                    {current.latitude.toFixed(5)}, {current.longitude.toFixed(5)}
                  </span>
                </span>
              </label>
            ) : null}

            <div className="flex flex-wrap gap-3">
              <button onClick={useCurrentLocation} disabled={detecting} className="btn-outline text-sm">
                {detecting ? <Spinner className="h-4 w-4" /> : <FaLocationCrosshairs />} Deliver to my current location
              </button>
              {!adding && (
                <button onClick={() => setAdding(true)} className="btn-outline text-sm">
                  <FaPlus /> Add new address
                </button>
              )}
            </div>
            {adding && (
              <AddressForm
                onCancel={() => setAdding(false)}
                onSaved={(a) => {
                  setAdding(false);
                  setAddresses((list) => [...(list ?? []), a]);
                  setChosen(a.id);
                }}
              />
            )}
          </div>
        </section>

        <section className="card">
          <h2 className="text-lg font-bold text-gray-900">Payment method</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className={option(paymentMethod === "CASH_ON_DELIVERY")}>
              <input type="radio" name="payment" checked={paymentMethod === "CASH_ON_DELIVERY"} onChange={() => setPaymentMethod("CASH_ON_DELIVERY")} className="mt-1 accent-blue-600" />
              <span>
                <span className="flex items-center gap-2 font-semibold text-gray-900">
                  <FaMoneyBillWave className="text-green-600" /> Cash on delivery
                </span>
                <span className="block text-sm text-gray-600">Pay when your order arrives</span>
              </span>
            </label>
            <label className={option(paymentMethod === "ONLINE")}>
              <input type="radio" name="payment" checked={paymentMethod === "ONLINE"} onChange={() => setPaymentMethod("ONLINE")} className="mt-1 accent-blue-600" />
              <span>
                <span className="flex items-center gap-2 font-semibold text-gray-900">
                  <FaCreditCard className="text-blue-600" /> Pay online
                </span>
                <span className="block text-sm text-gray-600">UPI, cards, net banking (Razorpay)</span>
              </span>
            </label>
          </div>
          <label htmlFor="note" className="label mt-5">
            Delivery instructions (optional)
          </label>
          <textarea
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder="e.g. Call on arrival"
            className="input h-auto py-2"
          />
        </section>
      </div>

      <aside className="card h-fit space-y-4 lg:sticky lg:top-28">
        <h2 className="text-lg font-bold text-gray-900">{k.label} order</h2>
        {cart.merchant && <p className="text-sm text-gray-500">From {cart.merchant.name}</p>}
        <ul className="max-h-60 space-y-2 overflow-y-auto text-sm">
          {cart.items.map((i) => (
            <li key={i.lineId} className="flex justify-between gap-3">
              <span className="text-gray-700">
                {i.name}
                {i.variantName ? ` (${i.variantName})` : ""} <span className="text-gray-400">× {i.quantity}</span>
              </span>
              <span className="shrink-0 font-medium">{formatPrice(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        {cart.bill && <BillSummary bill={cart.bill} />}
        {cart.issues.length > 0 && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            {cart.issues.join(" ")}{" "}
            <Link href={k.cartPage} className="font-semibold underline">
              Review cart
            </Link>
          </p>
        )}
        <button onClick={placeOrder} disabled={placing || !cart.canCheckout || !selected} className="btn-primary w-full">
          {placing && <Spinner className="h-4 w-4" />}
          {paymentMethod === "ONLINE" ? "Pay" : "Place order"}
          {cart.bill ? ` · ${formatPrice(cart.bill.totalAmount)}` : ""}
        </button>
      </aside>
    </div>
  );
}
