"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaArrowLeft, FaMotorcycle, FaPhone } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime, formatPrice } from "@/lib/format";
import { normalizeOrder } from "@/lib/orders";
import { STORE_API } from "@/lib/store";
import { BillSummary } from "../CartView";
import { StatusBadge } from "../OrdersView";
import { ProductImage } from "../ProductCard";
import { PageLoader, Spinner } from "../Spinner";
import { useStoreCenter } from "./StoreShell";

type Raw = Record<string, unknown>;

export default function StoreOrderDetail() {
  const { orderId } = useParams<{ orderId: string }>();
  const base = `${STORE_API}/orders/${orderId}`;
  const { refreshNewOrders } = useStoreCenter();
  const [raw, setRaw] = useState<Raw | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // Pick list checkboxes (local only - helps the picker, not sent to the API).
  const [picked, setPicked] = useState<Set<number>>(new Set());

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

  const inStore = raw && ["PLACED", "ACCEPTED", "PACKED"].includes(String(raw.status));
  useEffect(() => {
    if (!inStore) return;
    const timer = setInterval(() => void load(), 20000);
    return () => clearInterval(timer);
  }, [inStore, load]);

  if (error) {
    return (
      <div className="space-y-4">
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
        <Link href="/store" className="text-blue-600 hover:underline">
          Back to orders
        </Link>
      </div>
    );
  }
  if (!raw) return <PageLoader />;

  const order = normalizeOrder(raw);
  const status = order.status;
  const items = (Array.isArray(raw.items) ? raw.items : []) as Raw[];
  const allPicked = items.length > 0 && picked.size === items.length;

  const act = async (name: "accept" | "packed" | "cancel", body?: unknown) => {
    setBusy(name);
    try {
      setRaw(await api<Raw>(`${base}/${name}`, { method: "POST", body }));
      toast.success(name === "accept" ? "Accepted - start picking" : name === "packed" ? "Packed - ready for the rider" : "Order cancelled");
      void refreshNewOrders();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const cancel = () => {
    const reason = window.prompt("Why are you cancelling? (shown to the customer, e.g. items out of stock)");
    if (reason?.trim()) void act("cancel", { reason: reason.trim().slice(0, 300) });
  };

  const rider = order.deliveryPartner;
  const canCancel = ["PLACED", "ACCEPTED", "PACKED"].includes(status) && !raw.pickedUpAt;

  return (
    <div className="space-y-5">
      <Link href="/store" className="inline-flex items-center gap-2 text-sm text-blue-600 hover:underline">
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
          <StatusBadge status={status} kind="grocery" />
        </div>
        {order.customerNote && <p className="rounded-lg bg-yellow-50 px-3 py-2 text-sm text-yellow-900">Customer note: {order.customerNote}</p>}
        {order.cancelReason && <p className="text-sm text-red-700">Cancelled: {order.cancelReason}</p>}
        <div className="flex flex-wrap gap-2">
          {status === "PLACED" && (
            <button onClick={() => act("accept")} disabled={!!busy} className="btn-primary bg-green-600 hover:bg-green-700">
              {busy === "accept" && <Spinner className="h-4 w-4" />} Accept order
            </button>
          )}
          {status === "ACCEPTED" && (
            <button
              onClick={() => {
                if (allPicked || window.confirm("Not every item is ticked on the pick list. Mark the order packed anyway?")) void act("packed");
              }}
              disabled={!!busy}
              className="btn-primary"
            >
              {busy === "packed" && <Spinner className="h-4 w-4" />} Mark packed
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
          <p className="text-gray-500">{status === "PLACED" ? "Riders can take the order once you accept it." : "Waiting for a rider to accept."}</p>
        )}
      </section>

      <div className="grid gap-5 md:grid-cols-[1fr_320px]">
        <section className="card p-0">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
            <h2 className="font-bold text-gray-900">Pick list ({order.itemCount} units)</h2>
            {status === "ACCEPTED" && (
              <span className="text-sm text-gray-500">
                {picked.size}/{items.length} picked
              </span>
            )}
          </div>
          <ul className="divide-y divide-gray-100">
            {items.map((it, idx) => {
              const done = picked.has(idx);
              return (
                <li key={idx} className={`flex items-center gap-3 px-5 py-3 text-sm ${done ? "bg-green-50" : ""}`}>
                  {status === "ACCEPTED" && (
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() =>
                        setPicked((s) => {
                          const n = new Set(s);
                          if (n.has(idx)) n.delete(idx);
                          else n.add(idx);
                          return n;
                        })
                      }
                      aria-label={`Picked ${String(it.name ?? it.productName ?? "item")}`}
                      className="h-5 w-5 accent-green-600"
                    />
                  )}
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-gray-100 bg-white">
                    <ProductImage src={it.imageUrl as string | undefined} alt="" sizes="48px" />
                  </div>
                  <span className="min-w-0 flex-1">
                    <span className={`font-medium text-gray-900 ${done ? "line-through" : ""}`}>{String(it.name ?? it.productName ?? "Item")}</span>
                    <span className="block text-xs text-gray-500">
                      {[it.brand, it.packSize, it.sku && `SKU ${it.sku}`].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="text-lg font-bold">× {String(it.quantity ?? 1)}</span>
                  <span className="w-20 text-right text-gray-600">{formatPrice(Number(it.lineTotal ?? 0))}</span>
                </li>
              );
            })}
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
