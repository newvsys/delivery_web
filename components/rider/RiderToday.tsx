"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaArrowRight, FaBasketShopping, FaBowlFood, FaMoneyBillWave, FaRotate, FaStore } from "react-icons/fa6";
import { ApiError, api, errorMessage } from "@/lib/api";
import { formatDateTime, formatPrice } from "@/lib/format";
import { deliveriesApi, kindOf, pickupName, requestsApi, type DeliveryRequest, type PageResponseRider, type RiderDelivery } from "@/lib/rider";
import { Spinner } from "../Spinner";
import { useRider } from "./RiderShell";

const REFRESH_MS = 15000;

function RequestCard({ r, onAccept, busy }: { r: DeliveryRequest; onAccept: () => void; busy: boolean }) {
  const food = r.orderType === "FOOD";
  const toPickup = r.distanceToRestaurantKm ?? r.distanceToStoreKm;
  return (
    <li className="card space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
            {food ? <FaBowlFood className="text-orange-500" /> : <FaBasketShopping className="text-blue-600" />}
            {food ? "Food" : "Grocery"} · #{r.orderNumber}
          </p>
          <p className="mt-1 flex items-center gap-2 font-semibold text-gray-900">
            <FaStore className="text-gray-400" /> {pickupName(r.pickup)}
          </p>
          {r.pickup?.address && <p className="text-sm text-gray-500">{r.pickup.address}</p>}
        </div>
        <div className="text-right">
          <p className="text-xl font-bold text-green-700">{formatPrice(r.payout)}</p>
          <p className="text-xs text-gray-500">your payout</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        {toPickup != null && <span className="rounded-full bg-gray-100 px-2.5 py-1">{Number(toPickup).toFixed(1)} km to pickup</span>}
        {r.deliveryDistanceKm != null && <span className="rounded-full bg-gray-100 px-2.5 py-1">{Number(r.deliveryDistanceKm).toFixed(1)} km to drop</span>}
        {r.dropArea && <span className="rounded-full bg-gray-100 px-2.5 py-1">Drop: {r.dropArea}</span>}
        <span className="rounded-full bg-gray-100 px-2.5 py-1">{r.itemCount} items</span>
        <span className={`rounded-full px-2.5 py-1 font-semibold ${r.readyForPickup ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>
          {r.readyForPickup ? "Ready for pickup" : food && r.estimatedReadyAt ? `Ready ~${formatDateTime(r.estimatedReadyAt)}` : "Being prepared"}
        </span>
        {r.paymentMethod === "CASH_ON_DELIVERY" && (
          <span className="flex items-center gap-1 rounded-full bg-yellow-100 px-2.5 py-1 font-semibold text-yellow-800">
            <FaMoneyBillWave /> Collect {formatPrice(r.amountToCollect)}
          </span>
        )}
      </div>
      <button onClick={onAccept} disabled={busy} className="btn-primary h-10 w-full bg-emerald-600 text-sm hover:bg-emerald-700">
        {busy && <Spinner className="h-4 w-4" />} Accept delivery
      </button>
    </li>
  );
}

export default function RiderToday() {
  const router = useRouter();
  const { duty, onboarding, refreshDuty, setDuty, changingDuty } = useRider();
  const [requests, setRequests] = useState<DeliveryRequest[] | null>(null);
  const [active, setActive] = useState<RiderDelivery[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [accepting, setAccepting] = useState<string | null>(null);
  const onDuty = duty != null && duty.availabilityStatus !== "OFFLINE";

  /** Active deliveries + nearby requests (a rider carrying one kind of order gets an empty list for the other kind). */
  const fetchAll = useCallback(async () => {
    const [groceryActive, foodActive] = await Promise.all(
      (["grocery", "food"] as const).map((k) =>
        api<PageResponseRider<RiderDelivery>>(deliveriesApi(k), { query: { active: true, size: 20 } }).catch(() => null),
      ),
    );
    const lists = onDuty
      ? await Promise.all((["grocery", "food"] as const).map((k) => api<DeliveryRequest[]>(requestsApi(k)).catch(() => [])))
      : [];
    return {
      active: [...(groceryActive?.content ?? []), ...(foodActive?.content ?? [])],
      requests: lists.flat().sort((a, b) => Number(b.readyForPickup) - Number(a.readyForPickup)),
    };
  }, [onDuty]);

  const apply = (data: { active: RiderDelivery[]; requests: DeliveryRequest[] }) => {
    setActive(data.active);
    setRequests(data.requests);
  };

  const load = async () => {
    setRefreshing(true);
    try {
      apply(await fetchAll());
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!duty) return;
    let cancelled = false;
    const tick = () =>
      fetchAll().then((data) => {
        if (!cancelled) apply(data);
      });
    void tick();
    const timer = onDuty ? setInterval(() => void tick(), REFRESH_MS) : undefined;
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [duty, onDuty, fetchAll]);

  const accept = async (r: DeliveryRequest) => {
    const kind = kindOf(r.orderType);
    setAccepting(r.orderId);
    try {
      await api(`${requestsApi(kind)}/${r.orderId}/accept`, { method: "POST" });
      toast.success(`Delivery #${r.orderNumber} is yours`);
      await refreshDuty();
      router.push(`/rider/deliveries/${kind}/${r.orderId}`);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "";
      toast.error(
        code === "ORDER_ALREADY_ASSIGNED"
          ? "Another rider took this order."
          : code === "ACTIVE_DELIVERY_LIMIT_REACHED"
            ? "Finish your current delivery first."
            : code === "ORDER_TYPE_MISMATCH"
              ? "You can't mix grocery and food orders - finish your current deliveries first."
              : errorMessage(e),
      );
      void load();
    } finally {
      setAccepting(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Today</h1>
        {onDuty && (
          <button onClick={() => void load()} disabled={refreshing} className="btn-outline h-9 text-sm">
            {refreshing ? <Spinner className="h-4 w-4" /> : <FaRotate />} Refresh
          </button>
        )}
      </div>

      {duty && !onDuty && (
        <section className="card flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-emerald-50 to-teal-50">
          <div>
            <h2 className="font-bold text-gray-900">You&apos;re off duty</h2>
            <p className="text-sm text-gray-600">Go on duty to see delivery requests near you. We&apos;ll share your location while you&apos;re on duty.</p>
          </div>
          <button
            onClick={() => setDuty("ONLINE")}
            disabled={changingDuty || onboarding?.canOperate === false}
            className="btn-primary bg-emerald-600 hover:bg-emerald-700"
          >
            {changingDuty && <Spinner className="h-4 w-4" />} Go on duty
          </button>
        </section>
      )}

      {active.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-bold text-gray-900">Active deliveries</h2>
          <ul className="space-y-2">
            {active.map((d) => (
              <li key={d.orderId}>
                <Link
                  href={`/rider/deliveries/${kindOf(d.orderType)}/${d.orderId}`}
                  className="card flex items-center gap-4 border-emerald-200 p-4 hover:shadow-md"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-gray-900">
                      #{d.orderNumber} · {pickupName(d.pickup)}
                    </p>
                    <p className="text-sm text-gray-500">
                      {d.status.replace(/_/g, " ").toLowerCase()} · to {d.drop?.customerName ?? "customer"}
                      {d.paymentMethod === "CASH_ON_DELIVERY" ? ` · collect ${formatPrice(d.amountToCollect)}` : ""}
                    </p>
                  </div>
                  <FaArrowRight className="text-emerald-600" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {onDuty && (
        <section className="space-y-2">
          <h2 className="text-lg font-bold text-gray-900">
            Delivery requests near you {requests && <span className="text-sm font-normal text-gray-500">({requests.length})</span>}
          </h2>
          {requests === null ? (
            <div className="card h-32 animate-pulse bg-gray-50" />
          ) : requests.length === 0 ? (
            <div className="card py-10 text-center text-gray-500">
              <p>No requests right now.</p>
              <p className="text-xs">This list refreshes every 15 seconds.</p>
            </div>
          ) : (
            <ul className="grid gap-4 xl:grid-cols-2">
              {requests.map((r) => (
                <RequestCard key={`${r.orderType}-${r.orderId}`} r={r} busy={accepting === r.orderId} onAccept={() => accept(r)} />
              ))}
            </ul>
          )}
        </section>
      )}

      {duty && (
        <p className="text-sm text-gray-500">
          Lifetime deliveries: <span className="font-semibold text-gray-800">{duty.totalDeliveries}</span>
          {duty.lastLocationAt && <> · last location shared {formatDateTime(duty.lastLocationAt)}</>}
        </p>
      )}
    </div>
  );
}
