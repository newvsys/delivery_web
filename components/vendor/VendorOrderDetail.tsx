"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaArrowLeft, FaMotorcycle, FaPhone } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime, formatPrice } from "@/lib/format";
import { normalizeOrder } from "@/lib/orders";
import type { Order } from "@/lib/types";
import { VENDOR_API } from "@/lib/vendor";
import { BillSummary } from "../CartView";
import { StatusBadge } from "../OrdersView";
import { PageLoader, Spinner } from "../Spinner";
import { useAcceptOrder } from "./VendorOrders";
import { useVendor } from "./VendorShell";

type Raw = Record<string, unknown>;

export default function VendorOrderDetail() {
  const { orderId } = useParams<{ orderId: string }>();
  const base = `${VENDOR_API}/orders/${orderId}`;
  const { refreshNewOrders } = useVendor();
  const { accept, busy: accepting } = useAcceptOrder();
  const [raw, setRaw] = useState<Raw | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(
    () =>
      api<Raw>(base)
        .then(setRaw)
        .catch((e) => setError(errorMessage(e))),
    [base],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Rider assignment and pickup happen elsewhere; keep the page current while the order is in the kitchen.
  const inKitchen = raw && ["PLACED", "ACCEPTED", "READY"].includes(String(raw.status));
  useEffect(() => {
    if (!inKitchen) return;
    const timer = setInterval(() => void load(), 20000);
    return () => clearInterval(timer);
  }, [inKitchen, load]);

  if (error) {
    return (
      <div className="space-y-4">
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
        <Link href="/vendor" className="text-blue-600 hover:underline">
          Back to orders
        </Link>
      </div>
    );
  }
  if (!raw) return <PageLoader />;

  const order: Order = normalizeOrder(raw);
  const status = order.status;

  const act = async (name: string, path: string, body?: unknown) => {
    setBusy(name);
    try {
      setRaw(await api<Raw>(`${base}/${path}`, { method: "POST", body }));
      toast.success(name === "ready" ? "Marked ready - the rider can pick it up" : "Order cancelled");
      void refreshNewOrders();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const cancel = () => {
    const reason = window.prompt("Why are you cancelling? (shown to the customer, e.g. item out of stock)");
    if (reason?.trim()) void act("cancel", "cancel", { reason: reason.trim().slice(0, 300) });
  };

  const rider = order.deliveryPartner;
  const canCancel = ["PLACED", "ACCEPTED", "READY"].includes(status) && !raw.pickedUpAt;

  return (
    <div className="space-y-5">
      <Link href="/vendor" className="inline-flex items-center gap-2 text-sm text-blue-600 hover:underline">
        <FaArrowLeft /> Orders
      </Link>

      <section className="card space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Order #{order.orderNumber}</h1>
            <p className="text-sm text-gray-500">
              {formatDateTime(order.placedAt ?? order.createdAt)} · {order.paymentMethod === "ONLINE" ? "Paid online" : "Cash on delivery"}
            </p>
          </div>
          <StatusBadge status={status} kind="food" />
        </div>

        {status === "ACCEPTED" && raw.estimatedReadyAt ? (
          <p className="rounded-lg bg-orange-50 px-3 py-2 text-sm text-orange-800">Promised ready by {formatDateTime(String(raw.estimatedReadyAt))}</p>
        ) : null}
        {order.customerNote && <p className="rounded-lg bg-yellow-50 px-3 py-2 text-sm text-yellow-900">Customer note: {order.customerNote}</p>}
        {order.cancelReason && <p className="text-sm text-red-700">Cancelled: {order.cancelReason}</p>}

        <div className="flex flex-wrap gap-2">
          {status === "PLACED" && (
            <button
              onClick={async () => {
                const res = await accept(order.id);
                if (res) setRaw(res as Raw);
              }}
              disabled={!!accepting}
              className="btn-primary bg-green-600 hover:bg-green-700"
            >
              {accepting && <Spinner className="h-4 w-4" />} Accept &amp; start preparing
            </button>
          )}
          {status === "ACCEPTED" && (
            <button onClick={() => act("ready", "ready")} disabled={!!busy} className="btn-primary bg-orange-500 hover:bg-orange-600">
              {busy === "ready" && <Spinner className="h-4 w-4" />} Mark ready for pickup
            </button>
          )}
          {canCancel && (
            <button onClick={cancel} disabled={!!busy} className="btn-outline text-red-600">
              {busy === "cancel" && <Spinner className="h-4 w-4" />} Cancel order
            </button>
          )}
        </div>
      </section>

      <section className="card space-y-2 text-sm">
        <h2 className="flex items-center gap-2 font-bold text-gray-900">
          <FaMotorcycle className="text-gray-400" /> Rider
        </h2>
        {rider ? (
          <p className="flex flex-wrap items-center gap-3">
            <span className="font-semibold">{rider.name}</span>
            {rider.phone && (
              <a href={`tel:${rider.phone}`} className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                <FaPhone className="h-3 w-3" /> {rider.phone}
              </a>
            )}
            {raw.pickedUpAt ? <span className="text-gray-500">picked up {formatDateTime(String(raw.pickedUpAt))}</span> : null}
          </p>
        ) : (
          <p className="text-gray-500">{["PLACED"].includes(status) ? "Riders can take the order once you accept it." : "Waiting for a rider to accept."}</p>
        )}
      </section>

      <div className="grid gap-5 md:grid-cols-[1fr_320px]">
        <section className="card p-0">
          <h2 className="border-b border-gray-100 px-5 py-4 font-bold text-gray-900">{order.itemCount} items to prepare</h2>
          <ul className="divide-y divide-gray-100">
            {order.items.map((i) => (
              <li key={i.key} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                <span>
                  <span className="font-semibold text-gray-900">
                    {i.quantity} × {i.name}
                  </span>
                  {i.detail && <span className="block text-xs text-gray-500">{i.detail}</span>}
                </span>
                <span>{formatPrice(i.lineTotal)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card h-fit space-y-3">
          <h2 className="font-bold text-gray-900">Bill</h2>
          <BillSummary bill={order.bill} />
        </section>
      </div>
    </div>
  );
}
