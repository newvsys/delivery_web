"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaArrowLeft, FaHeadset, FaPhone } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime, formatPrice } from "@/lib/format";
import { KIND, normalizeOrder } from "@/lib/orders";
import { paymentOptions, payOrder } from "@/lib/payment";
import type { Order, OrderKind } from "@/lib/types";
import { BillSummary } from "./CartView";
import { StatusBadge } from "./OrdersView";
import LiveTracking from "./LiveTracking";
import { ProductImage } from "./ProductCard";
import { PageLoader, Spinner } from "./Spinner";
import { useSupport } from "@/store/support";
import { useRequireAuth } from "./useRequireAuth";

const STEPS: Record<OrderKind, { status: string; label: string }[]> = {
  grocery: [
    { status: "PLACED", label: "Placed" },
    { status: "ACCEPTED", label: "Packing" },
    { status: "PACKED", label: "Packed" },
    { status: "OUT_FOR_DELIVERY", label: "On the way" },
    { status: "DELIVERED", label: "Delivered" },
  ],
  food: [
    { status: "PLACED", label: "Placed" },
    { status: "ACCEPTED", label: "Preparing" },
    { status: "READY", label: "Ready" },
    { status: "OUT_FOR_DELIVERY", label: "On the way" },
    { status: "DELIVERED", label: "Delivered" },
  ],
};

export default function OrderDetailView({ kind = "grocery" }: { kind?: OrderKind }) {
  const { ready } = useRequireAuth();
  const k = KIND[kind];
  const { orderId } = useParams<{ orderId: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [busy, setBusy] = useState(false);

  const fetchOrder = useCallback(
    () =>
      api(`${k.ordersApi}/${orderId}`)
        .then((raw) => setOrder(normalizeOrder(raw)))
        .catch((e) => {
          setNotFound(true);
          toast.error(errorMessage(e));
        }),
    [k.ordersApi, orderId],
  );

  useEffect(() => {
    if (ready) void fetchOrder();
  }, [ready, fetchOrder]);

  const steps = STEPS[kind];
  // In progress: placed but not yet delivered / failed / cancelled (tracking polls and refreshes the order on changes).
  const active = order && steps.slice(0, -1).some((s) => s.status === order.status);

  if (notFound) {
    return (
      <div className="mt-10 text-center">
        <p className="text-gray-600">Order not found.</p>
        <Link href={k.ordersPage} className="btn-outline mt-4">
          Back to orders
        </Link>
      </div>
    );
  }
  if (!ready || !order) return <PageLoader label="Loading order..." />;

  const canPay = order.status === "PAYMENT_PENDING" && order.paymentMethod === "ONLINE";
  const canCancel = order.status === "PAYMENT_PENDING" || order.status === "PLACED";
  const stepIndex = steps.findIndex((s) => s.status === order.status);

  const pay = async () => {
    setBusy(true);
    try {
      const result = await payOrder(k.ordersApi, order.id, await paymentOptions(k.ordersApi, order.id));
      if (result === "paid") toast.success("Payment successful!");
      else if (result === "failed") toast.error("Payment failed. Please try again.");
      await fetchOrder();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    const reason = window.prompt("Reason for cancelling (optional):");
    if (reason === null) return;
    setBusy(true);
    try {
      const raw = await api(`${k.ordersApi}/${order.id}/cancel`, {
        method: "POST",
        body: reason.trim() ? { reason: reason.trim() } : {},
      });
      setOrder(normalizeOrder(raw));
      toast.success("Order cancelled");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const addr = order.deliveryAddress;

  return (
    <div className="space-y-5">
      <Link href={k.ordersPage} className="inline-flex items-center gap-2 text-sm text-blue-600 hover:underline">
        <FaArrowLeft /> All {k.label} orders
      </Link>

      <section className="card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Order #{order.orderNumber}</h1>
            <p className="text-sm text-gray-500">
              {order.merchantName} · {formatDateTime(order.placedAt ?? order.createdAt)}
            </p>
          </div>
          <StatusBadge status={order.status} kind={kind} />
        </div>

        {stepIndex >= 0 && (
          <ol className="mt-6 grid grid-cols-5 gap-2 text-center text-xs">
            {steps.map((s, i) => (
              <li key={s.status}>
                <div className={`h-1.5 rounded-full ${i <= stepIndex ? "bg-green-500" : "bg-gray-200"}`} />
                <span className={`mt-1 block ${i <= stepIndex ? "font-semibold text-gray-900" : "text-gray-400"}`}>{s.label}</span>
              </li>
            ))}
          </ol>
        )}

        {kind === "food" && order.status === "ACCEPTED" && order.estimatedReadyAt && (
          <p className="mt-4 text-sm text-gray-600">Estimated ready by {formatDateTime(order.estimatedReadyAt)}</p>
        )}

        {order.deliveryOtp && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-yellow-50 p-4">
            <span className="text-sm text-gray-700">Share this code with the delivery partner at your door</span>
            <span className="rounded-lg bg-white px-4 py-1 font-mono text-2xl font-bold tracking-[0.3em] text-gray-900 shadow-sm">
              {order.deliveryOtp}
            </span>
          </div>
        )}

        {order.deliveryPartner && (
          <p className="mt-4 flex items-center gap-2 text-sm text-gray-700">
            Delivery partner: <span className="font-semibold">{order.deliveryPartner.name}</span>
            {order.deliveryPartner.phone && (
              <a href={`tel:${order.deliveryPartner.phone}`} className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                <FaPhone className="h-3 w-3" /> {order.deliveryPartner.phone}
              </a>
            )}
          </p>
        )}

        {canPay && (
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            Payment pending{order.paymentExpiresAt ? ` - pay before ${formatDateTime(order.paymentExpiresAt)}` : ""} or the order is cancelled
            automatically.
          </p>
        )}
        {order.cancelReason && <p className="mt-4 text-sm text-red-700">Cancelled: {order.cancelReason}</p>}
        {order.deliveryFailureReason && <p className="mt-4 text-sm text-red-700">Delivery failed: {order.deliveryFailureReason}</p>}

        <div className="mt-5 flex flex-wrap gap-3">
          {canPay && (
            <button onClick={pay} disabled={busy} className="btn-primary">
              {busy && <Spinner className="h-4 w-4" />} Pay {formatPrice(order.bill.totalAmount)}
            </button>
          )}
          {canCancel && (
            <button onClick={cancel} disabled={busy} className="btn-outline text-red-600">
              Cancel order
            </button>
          )}
          <button
            onClick={() =>
              useSupport.getState().startNew({ orderType: kind === "food" ? "FOOD" : "GROCERY", orderId: order.id, orderNumber: order.orderNumber })
            }
            className="btn-outline"
          >
            <FaHeadset /> Get help with this order
          </button>
        </div>
      </section>

      {active && <LiveTracking ordersApi={k.ordersApi} orderId={order.id} kind={kind} onStatusChange={() => void fetchOrder()} />}

      <div className="grid gap-5 md:grid-cols-[1fr_320px]">
        <section className="card p-0">
          <h2 className="border-b border-gray-100 px-5 py-4 font-bold text-gray-900">
            {order.itemCount} item{order.itemCount === 1 ? "" : "s"}
          </h2>
          <ul className="divide-y divide-gray-100">
            {order.items.map((i) => (
              <li key={i.key} className="flex items-center gap-4 px-5 py-3">
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-gray-100 bg-white">
                  <ProductImage src={i.imageUrl} alt={i.name} sizes="56px" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-gray-800">{i.name}</p>
                  <p className="text-xs text-gray-500">
                    {[i.detail, `${i.quantity} × ${formatPrice(i.unitPrice)}`].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <span className="font-semibold">{formatPrice(i.lineTotal)}</span>
              </li>
            ))}
          </ul>
        </section>

        <aside className="space-y-5">
          <section className="card space-y-3">
            <h2 className="font-bold text-gray-900">Bill</h2>
            <BillSummary bill={order.bill} />
            <p className="text-xs text-gray-500">
              {order.paymentMethod === "ONLINE" ? "Paid online" : "Cash on delivery"} · {order.paymentStatus}
            </p>
          </section>
          {addr && (
            <section className="card text-sm text-gray-700">
              <h2 className="mb-2 font-bold text-gray-900">Delivery to</h2>
              {addr.name && <p className="font-medium">{addr.name}</p>}
              <p>{[addr.addressLine1, addr.addressLine2, addr.landmark, addr.city, addr.state, addr.postalCode].filter(Boolean).join(", ")}</p>
              {order.customerNote && <p className="mt-2 text-gray-500">Note: {order.customerNote}</p>}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
