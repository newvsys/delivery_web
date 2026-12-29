"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaHeadset } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { CATEGORIES, SUPPORT_API, type ConversationDetail, type SupportCategory } from "@/lib/support";
import type { OrderSummary, PageResponse } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { useSupport, type OrderRef } from "@/store/support";
import { Spinner } from "../Spinner";

interface RecentOrder extends OrderRef {
  label: string;
  createdAt?: string;
}

/** Customers can link the chat to one of their recent grocery / food orders. */
function useRecentOrders(enabled: boolean) {
  const [orders, setOrders] = useState<RecentOrder[]>([]);
  useEffect(() => {
    if (!enabled) return;
    Promise.all(
      (["grocery", "food"] as const).map((k) =>
        api<PageResponse<OrderSummary>>(`/v1/customers/me/${k}-orders`, { query: { size: 5 } })
          .then((p) =>
            p.content.map((o) => ({
              orderType: k === "food" ? ("FOOD" as const) : ("GROCERY" as const),
              orderId: o.id,
              orderNumber: o.orderNumber,
              label: `#${o.orderNumber} · ${o.storeName ?? o.restaurantName ?? ""} · ${formatDateTime(o.createdAt)}`,
              createdAt: o.createdAt,
            })),
          )
          .catch(() => []),
      ),
    ).then((lists) => setOrders(lists.flat().sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")).slice(0, 8)));
  }, [enabled]);
  return orders;
}

export default function NewChat({ order }: { order?: OrderRef }) {
  const role = useAuth((s) => s.user?.role);
  const { openChat, showList } = useSupport();
  const recent = useRecentOrders(role === "CUSTOMER" && !order);
  const [category, setCategory] = useState<SupportCategory>(order ? "ORDER_ISSUE" : role === "CUSTOMER" ? "ORDER_ISSUE" : "PARTNER_SUPPORT");
  const [orderKey, setOrderKey] = useState(order ? `${order.orderType}:${order.orderId}` : "");
  const [message, setMessage] = useState("");
  const [requestAgent, setRequestAgent] = useState(false);
  const [starting, setStarting] = useState(false);

  const options: RecentOrder[] = order ? [{ ...order, label: `#${order.orderNumber ?? order.orderId.slice(0, 8)}` }] : recent;
  const categories = CATEGORIES.filter((c) => (role === "CUSTOMER" ? c.value !== "PARTNER_SUPPORT" : true));

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    setStarting(true);
    try {
      const linked = options.find((o) => `${o.orderType}:${o.orderId}` === orderKey);
      const detail = await api<ConversationDetail>(SUPPORT_API, {
        method: "POST",
        body: {
          channel: "WEB",
          category,
          subject: linked ? `Order #${linked.orderNumber ?? ""}`.trim() : CATEGORIES.find((c) => c.value === category)?.label,
          orderType: linked?.orderType,
          orderId: linked?.orderId,
          message: message.trim() || undefined,
          clientMessageId: message.trim() ? crypto.randomUUID() : undefined,
          requestAgent,
        },
      });
      openChat(detail.conversation.id);
    } catch (err) {
      toast.error(errorMessage(err));
      setStarting(false);
    }
  };

  return (
    <form onSubmit={start} className="flex h-full flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div>
          <p className="text-lg font-bold text-gray-900">How can we help?</p>
          <p className="text-sm text-gray-500">Our assistant answers instantly - and hands you to a person whenever you need one.</p>
        </div>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Topic">
          {categories.map((c) => (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={category === c.value}
              onClick={() => setCategory(c.value)}
              className={`rounded-xl border p-2.5 text-left text-sm transition ${
                category === c.value ? "border-blue-600 bg-blue-50 font-semibold text-blue-800" : "border-gray-200 text-gray-700 hover:border-blue-300"
              }`}
            >
              <span className="mr-1">{c.icon}</span> {c.label}
            </button>
          ))}
        </div>
        {options.length > 0 && (
          <label className="block text-sm">
            <span className="label">About an order</span>
            <select value={orderKey} onChange={(e) => setOrderKey(e.target.value)} className="input">
              {!order && <option value="">Not about a specific order</option>}
              {options.map((o) => (
                <option key={`${o.orderType}:${o.orderId}`} value={`${o.orderType}:${o.orderId}`}>
                  {o.orderType === "FOOD" ? "🍽️" : "🛒"} {o.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="block text-sm">
          <span className="label">Your message</span>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={4000}
            rows={3}
            placeholder="e.g. Where is my order? / An item was missing"
            className="input h-auto py-2"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={requestAgent} onChange={(e) => setRequestAgent(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
          <FaHeadset className="text-indigo-600" /> I want to talk to a person
        </label>
      </div>
      <div className="flex gap-2 border-t border-gray-100 p-3">
        <button type="button" onClick={showList} className="btn-outline h-10 text-sm">
          Back
        </button>
        <button disabled={starting} className="btn-primary h-10 flex-1 text-sm">
          {starting && <Spinner className="h-4 w-4" />} Start chat
        </button>
      </div>
    </form>
  );
}
