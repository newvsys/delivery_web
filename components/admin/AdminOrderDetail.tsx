"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaArrowLeft, FaPhone } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime, formatPrice } from "@/lib/format";
import { normalizeOrder } from "@/lib/orders";
import { humanize } from "@/lib/registration";
import type { Order } from "@/lib/types";
import { BillSummary } from "../CartView";
import { StatusBadge } from "../OrdersView";
import { PageLoader, Spinner } from "../Spinner";

type Raw = Record<string, unknown>;

const FINISHED = ["DELIVERED", "DELIVERY_FAILED", "CANCELLED"];
const AUDIENCES = ["CUSTOMER", "DELIVERY_PERSON", "MERCHANT"] as const;

function PushForm({ orderType, orderId }: { orderType: "GROCERY" | "FOOD"; orderId: string }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audiences, setAudiences] = useState<string[]>(["CUSTOMER"]);
  const [sending, setSending] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim() || !audiences.length) {
      toast.error("Title, message and at least one audience are required.");
      return;
    }
    setSending(true);
    try {
      const res = await api<{ devices: number }>(`/v1/admin/notifications/push/orders/${orderType}/${orderId}`, {
        method: "POST",
        body: { title: title.trim(), body: body.trim(), audiences },
      });
      toast.success(`Sent to ${res.devices} device(s)`);
      setTitle("");
      setBody("");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={send} className="card space-y-3">
      <h2 className="font-bold text-gray-900">Push message about this order</h2>
      <div className="flex flex-wrap gap-4 text-sm">
        {AUDIENCES.map((a) => (
          <label key={a} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={audiences.includes(a)}
              onChange={(e) => setAudiences((l) => (e.target.checked ? [...l, a] : l.filter((x) => x !== a)))}
              className="h-4 w-4 accent-blue-600"
            />
            {humanize(a)}
          </label>
        ))}
      </div>
      <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="Title" className="input" aria-label="Push title" />
      <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={500} rows={2} placeholder="Message" className="input h-auto py-2" aria-label="Push message" />
      <button disabled={sending} className="btn-primary h-10 text-sm">
        {sending && <Spinner className="h-4 w-4" />} Send push
      </button>
    </form>
  );
}

export default function AdminOrderDetail() {
  const { type, orderId } = useParams<{ type: string; orderId: string }>();
  const kind = type === "food" ? "food" : "grocery";
  const base = `/v1/admin/${kind}-orders/${orderId}`;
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

  if (error) {
    return (
      <div className="space-y-4">
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
        <Link href={`/admin/orders?type=${kind}`} className="text-blue-600 hover:underline">
          Back to orders
        </Link>
      </div>
    );
  }
  if (!raw) return <PageLoader />;

  const order: Order = normalizeOrder(raw);
  const finished = FINISHED.includes(order.status);
  const pickedUp = Boolean(raw.pickedUpAt) || order.status === "OUT_FOR_DELIVERY";

  const action = async (name: string, path: string, opts: { reason?: boolean; confirm?: string } = {}) => {
    let body: unknown;
    if (opts.reason) {
      const reason = window.prompt("Reason (shown to the customer, max 300 characters):");
      if (!reason?.trim()) return;
      body = { reason: reason.trim().slice(0, 300) };
    } else if (opts.confirm && !window.confirm(opts.confirm)) {
      return;
    }
    setBusy(name);
    try {
      const res = await api<Raw | undefined>(`${base}${path}`, { method: "POST", body });
      if (res && typeof res === "object" && "id" in res) setRaw(res);
      else await load();
      toast.success(name === "resend" ? "Notifications queued" : "Done");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const addr = order.deliveryAddress;
  const timeline: [string, unknown][] = [
    ["Created", raw.createdAt],
    ["Placed", raw.placedAt],
    ["Paid", raw.paidAt],
    ["Accepted", raw.acceptedAt],
    ["Packed", raw.packedAt],
    ["Ready", raw.readyAt],
    ["Picked up", raw.pickedUpAt],
    ["Arrived", raw.arrivedAt],
    ["Delivered", raw.deliveredAt],
    ["Cancelled", raw.cancelledAt],
  ];

  return (
    <div className="space-y-5">
      <Link href={`/admin/orders?type=${kind}`} className="inline-flex items-center gap-2 text-sm text-blue-600 hover:underline">
        <FaArrowLeft /> {kind === "food" ? "Food" : "Grocery"} orders
      </Link>

      <section className="card space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Order #{order.orderNumber}</h1>
            <p className="text-sm text-gray-500">
              {order.merchantName} · {order.paymentMethod === "ONLINE" ? "Online" : "Cash on delivery"} · payment {humanize(order.paymentStatus)}
            </p>
          </div>
          <StatusBadge status={order.status} kind={kind} />
        </div>
        {order.cancelReason && (
          <p className="text-sm text-red-700">
            Cancelled{raw.cancelledBy ? ` by ${humanize(String(raw.cancelledBy))}` : ""}: {order.cancelReason}
          </p>
        )}
        {order.deliveryFailureReason && <p className="text-sm text-red-700">Delivery failed: {order.deliveryFailureReason}</p>}
        {order.deliveryPartner && (
          <p className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
            Rider: <span className="font-semibold">{order.deliveryPartner.name}</span>
            {order.deliveryPartner.phone && (
              <a href={`tel:${order.deliveryPartner.phone}`} className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                <FaPhone className="h-3 w-3" /> {order.deliveryPartner.phone}
              </a>
            )}
          </p>
        )}

        {!finished && (
          <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-4">
            {!pickedUp && (
              <button onClick={() => action("cancel", "/cancel", { reason: true })} disabled={!!busy} className="btn-outline h-10 text-sm text-red-600">
                {busy === "cancel" && <Spinner className="h-4 w-4" />} Cancel order
              </button>
            )}
            {order.status === "OUT_FOR_DELIVERY" && (
              <button onClick={() => action("fail", "/fail-delivery", { reason: true })} disabled={!!busy} className="btn-outline h-10 text-sm text-red-600">
                {busy === "fail" && <Spinner className="h-4 w-4" />} Mark delivery failed
              </button>
            )}
            {order.deliveryPartner && !pickedUp && (
              <button
                onClick={() => action("unassign", "/unassign-rider", { confirm: "Remove the rider so another rider can take this order?" })}
                disabled={!!busy}
                className="btn-outline h-10 text-sm"
              >
                {busy === "unassign" && <Spinner className="h-4 w-4" />} Unassign rider
              </button>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => action("resend", "/notifications/resend", { confirm: "Re-send the status e-mail to the customer and admins?" })}
            disabled={!!busy}
            className="btn-outline h-10 text-sm"
          >
            {busy === "resend" && <Spinner className="h-4 w-4" />} Resend e-mail notification
          </button>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <section className="card p-0">
            <h2 className="border-b border-gray-100 px-5 py-4 font-bold text-gray-900">{order.itemCount} items</h2>
            <ul className="divide-y divide-gray-100">
              {order.items.map((i) => (
                <li key={i.key} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                  <span>
                    <span className="font-medium text-gray-900">{i.name}</span>
                    <span className="block text-xs text-gray-500">
                      {[i.detail, `${i.quantity} × ${formatPrice(i.unitPrice)}`].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="font-semibold">{formatPrice(i.lineTotal)}</span>
                </li>
              ))}
            </ul>
          </section>
          <PushForm orderType={kind === "food" ? "FOOD" : "GROCERY"} orderId={order.id} />
        </div>
        <aside className="space-y-5">
          <section className="card space-y-3">
            <h2 className="font-bold text-gray-900">Bill</h2>
            <BillSummary bill={order.bill} />
          </section>
          {addr && (
            <section className="card space-y-1 text-sm text-gray-700">
              <h2 className="mb-1 font-bold text-gray-900">Customer</h2>
              <p className="font-medium">{addr.name}</p>
              {addr.phone && <p>{addr.phone}</p>}
              <p>{[addr.addressLine1, addr.addressLine2, addr.landmark, addr.city, addr.state, addr.postalCode].filter(Boolean).join(", ")}</p>
              {order.customerNote && <p className="text-gray-500">Note: {order.customerNote}</p>}
            </section>
          )}
          <section className="card text-sm">
            <h2 className="mb-2 font-bold text-gray-900">Timeline</h2>
            <ul className="space-y-1">
              {timeline
                .filter(([, v]) => v)
                .map(([label, v]) => (
                  <li key={label} className="flex justify-between gap-3">
                    <span className="text-gray-500">{label}</span>
                    <span>{formatDateTime(String(v))}</span>
                  </li>
                ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
