"use client";

import { useEffect, useRef, useState } from "react";
import { FaClock, FaLocationDot, FaMotorcycle, FaPhone, FaRoute, FaStore } from "react-icons/fa6";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { OrderKind, OrderTracking } from "@/lib/types";

const PHASES = [
  { key: "WAITING_FOR_RIDER", label: "Finding a rider" },
  { key: "RIDER_TO_PICKUP", label: "Rider heading to pickup" },
  { key: "RIDER_TO_CUSTOMER", label: "On the way to you" },
  { key: "ARRIVED", label: "Rider has arrived" },
  { key: "DELIVERED", label: "Delivered" },
];

const mapsLink = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;

/** Live rider tracking, polled every `pollAfterSeconds` until the API returns null (order finished). */
export default function LiveTracking({
  ordersApi,
  orderId,
  kind,
  onStatusChange,
}: {
  ordersApi: string;
  orderId: string;
  kind: OrderKind;
  onStatusChange: (status: string) => void;
}) {
  const [tracking, setTracking] = useState<OrderTracking | null>(null);
  const [failed, setFailed] = useState(false);
  const statusRef = useRef<string | null>(null);
  const onChange = useRef(onStatusChange);

  useEffect(() => {
    onChange.current = onStatusChange;
  }, [onStatusChange]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const poll = async () => {
      try {
        const t = await api<OrderTracking>(`${ordersApi}/${orderId}/tracking`);
        if (cancelled) return;
        setTracking(t);
        setFailed(false);
        if (statusRef.current && statusRef.current !== t.status) onChange.current(t.status);
        statusRef.current = t.status;
        if (t.pollAfterSeconds) timer = setTimeout(poll, Math.max(5, t.pollAfterSeconds) * 1000);
      } catch {
        if (cancelled) return;
        setFailed(true);
        timer = setTimeout(poll, 30000);
      }
    };
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ordersApi, orderId]);

  if (!tracking) return failed ? null : <div className="card h-28 animate-pulse bg-gray-50" />;
  if (tracking.phase === "CLOSED") return null;

  const phaseIndex = PHASES.findIndex((p) => p.key === tracking.phase);
  const rider = tracking.rider;
  const loc = tracking.riderLocation;

  return (
    <section className="card space-y-4" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold text-gray-900">
          <FaRoute className="text-blue-600" /> Live status
        </h2>
        {tracking.liveTracking && (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-green-700">
            <span className="h-2 w-2 animate-pulse rounded-full bg-green-500" /> Live
          </span>
        )}
      </div>

      {phaseIndex >= 0 && (
        <ol className="space-y-2">
          {PHASES.map((p, i) => (
            <li key={p.key} className="flex items-center gap-3 text-sm">
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                  i < phaseIndex ? "bg-green-500 text-white" : i === phaseIndex ? "bg-blue-600 text-white ring-4 ring-blue-100" : "bg-gray-200 text-gray-500"
                }`}
              >
                {i < phaseIndex ? "✓" : i + 1}
              </span>
              <span className={i === phaseIndex ? "font-semibold text-gray-900" : i < phaseIndex ? "text-gray-600" : "text-gray-400"}>
                {p.key === "RIDER_TO_PICKUP" ? `Rider heading to the ${kind === "food" ? "restaurant" : "store"}` : p.label}
              </span>
            </li>
          ))}
        </ol>
      )}

      {(tracking.etaMinutes != null || tracking.distanceToCustomerKm != null) && tracking.phase !== "DELIVERED" && (
        <div className="flex flex-wrap gap-3 text-sm">
          {tracking.etaMinutes != null && (
            <span className="flex items-center gap-1.5 rounded-full bg-yellow-100 px-3 py-1 font-semibold text-gray-900">
              <FaClock /> Arriving in ~{tracking.etaMinutes} min
            </span>
          )}
          {tracking.distanceToCustomerKm != null && (
            <span className="rounded-full bg-gray-100 px-3 py-1 text-gray-700">{Number(tracking.distanceToCustomerKm).toFixed(1)} km away</span>
          )}
        </div>
      )}

      {rider && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-gray-50 p-3 text-sm">
          {rider.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- rider photo from the upload CDN
            <img src={rider.photoUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
          ) : (
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-700">
              <FaMotorcycle />
            </span>
          )}
          <span className="flex-1">
            <span className="block font-semibold text-gray-900">{rider.name}</span>
            <span className="text-xs text-gray-500">Your delivery partner</span>
          </span>
          {rider.phone && (
            <a href={`tel:${rider.phone}`} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-medium text-blue-600 shadow-sm">
              <FaPhone className="h-3 w-3" /> Call
            </a>
          )}
        </div>
      )}

      {(loc || tracking.pickup || tracking.destination) && (
        <ul className="space-y-1.5 text-sm">
          {loc && (
            <li className="flex flex-wrap items-center gap-2">
              <FaMotorcycle className="text-blue-600" />
              <a href={mapsLink(loc.latitude, loc.longitude)} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                Rider location on map ↗
              </a>
              <span className="text-xs text-gray-500">
                {loc.stale ? "· last seen " : "· updated "}
                {formatDateTime(loc.updatedAt)}
              </span>
              {loc.stale && <span className="text-xs text-amber-600">(signal lost - position may be outdated)</span>}
            </li>
          )}
          {tracking.pickup && (
            <li className="flex items-center gap-2 text-gray-700">
              <FaStore className="text-gray-400" />
              <a href={mapsLink(tracking.pickup.latitude, tracking.pickup.longitude)} target="_blank" rel="noreferrer" className="hover:underline">
                {tracking.pickup.name ?? "Pickup"}
              </a>
            </li>
          )}
          {tracking.destination && (
            <li className="flex items-center gap-2 text-gray-700">
              <FaLocationDot className="text-gray-400" /> {tracking.destination.address ?? "Your address"}
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
