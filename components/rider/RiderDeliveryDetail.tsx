"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaArrowLeft, FaDiamondTurnRight, FaLocationDot, FaMoneyBillWave, FaPhone, FaStore } from "react-icons/fa6";
import { ApiError, api, errorMessage } from "@/lib/api";
import { formatDateTime, formatPrice } from "@/lib/format";
import { deliveriesApi, directionsLink, itemLabel, pickupName, type DeliveryKind, type RiderDelivery } from "@/lib/rider";
import { StatusBadge } from "../OrdersView";
import { PageLoader, Spinner } from "../Spinner";
import { useRider } from "./RiderShell";

const FINISHED = ["DELIVERED", "DELIVERY_FAILED", "CANCELLED"];

function DeliverForm({ delivery, onDeliver, busy }: { delivery: RiderDelivery; onDeliver: (otp: string, cash: boolean) => void; busy: boolean }) {
  const [otp, setOtp] = useState("");
  const [cash, setCash] = useState(false);
  const cod = delivery.paymentMethod === "CASH_ON_DELIVERY";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!/^\d{4}$/.test(otp)) {
          toast.error("Enter the customer's 4-digit code.");
          return;
        }
        if (cod && !cash) {
          toast.error(`Collect ${formatPrice(delivery.amountToCollect)} in cash first.`);
          return;
        }
        onDeliver(otp, cod && cash);
      }}
      className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4"
    >
      <h3 className="font-semibold text-gray-900">Hand over the order</h3>
      <p className="text-sm text-gray-600">Ask the customer for the 4-digit delivery code shown in their app.</p>
      <input
        value={otp}
        onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 4))}
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-label="Delivery code"
        placeholder="••••"
        className="input w-40 text-center text-2xl tracking-[0.5em]"
      />
      {cod && (
        <label className="flex items-center gap-2 text-sm font-medium text-yellow-900">
          <input type="checkbox" checked={cash} onChange={(e) => setCash(e.target.checked)} className="h-4 w-4 accent-yellow-600" />
          I collected {formatPrice(delivery.amountToCollect)} in cash
        </label>
      )}
      <button disabled={busy || otp.length !== 4} className="btn-primary bg-emerald-600 hover:bg-emerald-700">
        {busy && <Spinner className="h-4 w-4" />} Mark delivered
      </button>
    </form>
  );
}

export default function RiderDeliveryDetail() {
  const router = useRouter();
  const { kind: kindParam, orderId } = useParams<{ kind: string; orderId: string }>();
  const kind: DeliveryKind = kindParam === "food" ? "food" : "grocery";
  const base = `${deliveriesApi(kind)}/${orderId}`;
  const { refreshDuty } = useRider();
  const [d, setD] = useState<RiderDelivery | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(
    () =>
      api<RiderDelivery>(base)
        .then(setD)
        .catch((e) => setError(errorMessage(e))),
    [base],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Pick up the store's "packed / ready" update while waiting at the counter.
  const waiting = d && !d.pickedUpAt && !FINISHED.includes(d.status);
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void load(), 20000);
    return () => clearInterval(timer);
  }, [waiting, load]);

  if (error) {
    return (
      <div className="space-y-4">
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
        <Link href="/rider/deliveries" className="text-blue-600 hover:underline">
          Back to deliveries
        </Link>
      </div>
    );
  }
  if (!d) return <PageLoader />;

  const act = async (name: string, path: string, body?: unknown) => {
    setBusy(name);
    try {
      const res = await api<RiderDelivery | undefined>(`${base}/${path}`, { method: "POST", body });
      await refreshDuty();
      if (name === "release") {
        toast.success("Delivery released");
        router.push("/rider");
        return;
      }
      if (res) setD(res);
      else await load();
      toast.success(
        name === "pickup" ? "Picked up - head to the customer" : name === "arrived" ? "Customer notified that you've arrived" : name === "deliver" ? "Delivered!" : "Updated",
      );
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "";
      toast.error(
        code === "INVALID_DELIVERY_OTP"
          ? "Wrong delivery code. Ask the customer to check their app."
          : code === "OTP_LIMIT_EXCEEDED"
            ? "Too many wrong codes. Contact support."
            : code === "LOCATION_REQUIRED"
              ? "Share your location first (allow location access)."
              : errorMessage(e),
      );
    } finally {
      setBusy(null);
    }
  };

  const withReason = (name: string, path: string, prompt: string) => {
    const reason = window.prompt(prompt);
    if (reason?.trim()) void act(name, path, { reason: reason.trim().slice(0, 300) });
  };

  const finished = FINISHED.includes(d.status);
  const ready = kind === "food" ? d.status === "READY" : d.status === "PACKED";
  const outForDelivery = d.status === "OUT_FOR_DELIVERY";
  const merchantPhone = d.storePhone ?? d.restaurantPhone;
  const drop = d.drop;

  return (
    <div className="space-y-5">
      <Link href="/rider/deliveries" className="inline-flex items-center gap-2 text-sm text-blue-600 hover:underline">
        <FaArrowLeft /> My deliveries
      </Link>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{kind === "food" ? "Food" : "Grocery"} delivery</p>
            <h1 className="text-xl font-bold text-gray-900">#{d.orderNumber}</h1>
          </div>
          <div className="text-right">
            <StatusBadge status={d.status} kind={kind} />
            <p className="mt-1 text-lg font-bold text-green-700">{formatPrice(d.payout)}</p>
          </div>
        </div>
        {d.paymentMethod === "CASH_ON_DELIVERY" ? (
          <p className="flex items-center gap-2 rounded-lg bg-yellow-50 px-3 py-2 text-sm font-semibold text-yellow-900">
            <FaMoneyBillWave /> Cash on delivery - {d.deliveredAt ? "collected" : "collect"} {formatPrice(d.amountToCollect)}
          </p>
        ) : (
          <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Paid online - nothing to collect</p>
        )}
        {d.cancelReason && <p className="text-sm text-red-700">Cancelled: {d.cancelReason}</p>}
        {d.deliveryFailureReason && <p className="text-sm text-red-700">Delivery failed: {d.deliveryFailureReason}</p>}
      </section>

      {!finished && (
        <section className="card space-y-3">
          <h2 className="font-bold text-gray-900">Next step</h2>
          {!d.pickedUpAt && (
            <>
              {ready ? (
                <p className="text-sm text-green-700">The order is ready. Collect it from the {kind === "food" ? "restaurant" : "store"}.</p>
              ) : (
                <p className="text-sm text-amber-700">
                  The {kind === "food" ? "restaurant is preparing" : "store is packing"} the order
                  {d.estimatedReadyAt ? ` (ready ~${formatDateTime(d.estimatedReadyAt)})` : ""}. This page refreshes automatically.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button onClick={() => act("pickup", "pickup")} disabled={!ready || !!busy} className="btn-primary bg-emerald-600 hover:bg-emerald-700">
                  {busy === "pickup" && <Spinner className="h-4 w-4" />} Picked up
                </button>
                <button
                  onClick={() => withReason("release", "release", "Why are you giving this delivery back?")}
                  disabled={!!busy}
                  className="btn-outline text-red-600"
                >
                  Release delivery
                </button>
              </div>
            </>
          )}
          {outForDelivery && (
            <>
              {!d.arrivedAt && (
                <button onClick={() => act("arrived", "arrived")} disabled={!!busy} className="btn-outline">
                  {busy === "arrived" && <Spinner className="h-4 w-4" />} I&apos;ve arrived at the customer
                </button>
              )}
              <DeliverForm delivery={d} busy={busy === "deliver"} onDeliver={(otp, cashCollected) => act("deliver", "deliver", { otp, cashCollected })} />
              <button
                onClick={() => withReason("fail", "fail", "Why couldn't the order be delivered? (e.g. customer not reachable)")}
                disabled={!!busy}
                className="text-sm text-red-600 hover:underline"
              >
                Couldn&apos;t deliver?
              </button>
            </>
          )}
        </section>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <section className="card space-y-2 text-sm">
          <h2 className="flex items-center gap-2 font-bold text-gray-900">
            <FaStore className="text-gray-400" /> Pickup
          </h2>
          <p className="font-semibold text-gray-900">{pickupName(d.pickup)}</p>
          {d.pickup?.address && <p className="text-gray-600">{d.pickup.address}</p>}
          <div className="flex flex-wrap gap-2 pt-1">
            {directionsLink(d.pickup?.latitude, d.pickup?.longitude) && (
              <a href={directionsLink(d.pickup?.latitude, d.pickup?.longitude)} target="_blank" rel="noreferrer" className="btn-outline h-9 text-xs">
                <FaDiamondTurnRight /> Navigate
              </a>
            )}
            {merchantPhone && (
              <a href={`tel:${merchantPhone}`} className="btn-outline h-9 text-xs">
                <FaPhone /> Call {kind === "food" ? "restaurant" : "store"}
              </a>
            )}
          </div>
        </section>
        <section className="card space-y-2 text-sm">
          <h2 className="flex items-center gap-2 font-bold text-gray-900">
            <FaLocationDot className="text-gray-400" /> Drop
          </h2>
          <p className="font-semibold text-gray-900">{drop?.customerName}</p>
          <p className="text-gray-600">{[drop?.addressLine1, drop?.addressLine2, drop?.landmark, drop?.city, drop?.postalCode].filter(Boolean).join(", ")}</p>
          {drop?.note && <p className="rounded bg-gray-50 px-2 py-1 text-gray-700">Note: {drop.note}</p>}
          {!finished && (
            <div className="flex flex-wrap gap-2 pt-1">
              {directionsLink(drop?.latitude, drop?.longitude) && (
                <a href={directionsLink(drop?.latitude, drop?.longitude)} target="_blank" rel="noreferrer" className="btn-outline h-9 text-xs">
                  <FaDiamondTurnRight /> Navigate
                </a>
              )}
              {drop?.phone && (
                <a href={`tel:${drop.phone}`} className="btn-outline h-9 text-xs">
                  <FaPhone /> Call customer
                </a>
              )}
            </div>
          )}
        </section>
      </div>

      <section className="card p-0">
        <h2 className="border-b border-gray-100 px-5 py-4 font-bold text-gray-900">{d.itemCount} items to carry</h2>
        <ul className="divide-y divide-gray-100 text-sm">
          {(d.items ?? []).map((raw, i) => {
            const it = itemLabel(raw);
            return (
              <li key={i} className="flex justify-between gap-3 px-5 py-2.5">
                <span>
                  {it.name}
                  {it.detail && <span className="block text-xs text-gray-500">{it.detail}</span>}
                </span>
                <span className="font-semibold">× {it.quantity}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card text-sm">
        <h2 className="mb-2 font-bold text-gray-900">Timeline</h2>
        <ul className="space-y-1">
          {(
            [
              ["Assigned", d.assignedAt],
              [kind === "food" ? "Ready" : "Packed", d.readyAt ?? d.packedAt],
              ["Picked up", d.pickedUpAt],
              ["Arrived", d.arrivedAt],
              ["Delivered", d.deliveredAt],
            ] as [string, string | null | undefined][]
          )
            .filter(([, v]) => v)
            .map(([label, v]) => (
              <li key={label} className="flex justify-between">
                <span className="text-gray-500">{label}</span>
                <span>{formatDateTime(v)}</span>
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
