"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { dayStartIso, FOOD_ORDER_STATUSES, GROCERY_ORDER_STATUSES, PAYMENT_STATUSES, type AdminOrderSummary } from "@/lib/admin";
import { formatDateTime, formatPrice, ORDER_STATUS_LABEL } from "@/lib/format";
import { humanize } from "@/lib/registration";
import type { PageResponse } from "@/lib/types";
import { StatusBadge } from "../OrdersView";
import { PageLoader } from "../Spinner";
import { Pager } from "./ui";

const FILTERS = ["status", "paymentMethod", "paymentStatus", "orderNumber", "phone", "from", "to"] as const;

interface Loaded {
  key: string;
  page?: PageResponse<AdminOrderSummary>;
  error?: string;
}

export default function AdminOrders() {
  const router = useRouter();
  const params = useSearchParams();
  const type = params.get("type") === "food" ? "food" : "grocery";
  const page = Number(params.get("page") ?? 0);
  const filters = Object.fromEntries(FILTERS.map((f) => [f, params.get(f) ?? ""])) as Record<(typeof FILTERS)[number], string>;
  const statuses = type === "food" ? FOOD_ORDER_STATUSES : GROCERY_ORDER_STATUSES;

  const [orderNumber, setOrderNumber] = useState(filters.orderNumber);
  const [phone, setPhone] = useState(filters.phone);
  const [state, setState] = useState<Loaded | null>(null);
  const key = JSON.stringify([type, page, filters]);

  useEffect(() => {
    const f = JSON.parse(key)[2] as typeof filters;
    api<PageResponse<AdminOrderSummary>>(`/v1/admin/${type}-orders`, {
      query: {
        status: f.status || undefined,
        paymentMethod: f.paymentMethod || undefined,
        paymentStatus: f.paymentStatus || undefined,
        orderNumber: f.orderNumber || undefined,
        phone: f.phone || undefined,
        from: dayStartIso(f.from),
        // "to" is exclusive on the API, so include the whole selected day.
        to: dayStartIso(f.to, 1),
        page,
        size: 20,
      },
    })
      .then((res) => setState({ key, page: res }))
      .catch((e) => setState({ key, error: errorMessage(e) }));
  }, [key, type, page]);

  const current = state?.key === key ? state : null;

  const go = (patch: Record<string, string | number>) => {
    const next = new URLSearchParams(params.toString());
    next.set("type", type);
    for (const [k, v] of Object.entries(patch)) {
      if (v === "") next.delete(k);
      else next.set(k, String(v));
    }
    if (!("page" in patch)) next.delete("page");
    router.push(`/admin/orders?${next.toString()}`);
  };

  const select = (name: (typeof FILTERS)[number], options: string[], label: string, format = humanize) => (
    <label className="flex flex-col gap-1 text-xs text-gray-500">
      {label}
      <select value={filters[name]} onChange={(e) => go({ [name]: e.target.value })} className="input h-9 w-44 text-sm">
        <option value="">All</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {format(o)}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">{type === "food" ? "Food" : "Grocery"} orders</h1>
        <div className="flex gap-2">
          {(["grocery", "food"] as const).map((t) => (
            <Link
              key={t}
              href={`/admin/orders?type=${t}`}
              className={`rounded-full px-3 py-1 text-sm font-medium ${t === type ? "bg-blue-600 text-white" : "border border-gray-200 bg-white text-gray-700"}`}
            >
              {t === "food" ? "Food" : "Grocery"}
            </Link>
          ))}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          go({ orderNumber: orderNumber.trim(), phone: phone.trim() });
        }}
        className="card flex flex-wrap items-end gap-3 p-4"
      >
        {select("status", statuses, "Status", (s) => ORDER_STATUS_LABEL[s] ?? humanize(s))}
        {select("paymentMethod", ["ONLINE", "CASH_ON_DELIVERY"], "Payment method")}
        {select("paymentStatus", PAYMENT_STATUSES, "Payment status")}
        <label className="flex flex-col gap-1 text-xs text-gray-500">
          From
          <input type="date" value={filters.from} onChange={(e) => go({ from: e.target.value })} className="input h-9 w-40 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-xs text-gray-500">
          To
          <input type="date" value={filters.to} onChange={(e) => go({ to: e.target.value })} className="input h-9 w-40 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-xs text-gray-500">
          Order number
          <input value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} className="input h-9 w-44 text-sm" placeholder={type === "food" ? "F..." : "G..."} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-gray-500">
          Customer phone
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input h-9 w-40 text-sm" />
        </label>
        <button className="btn-primary h-9 text-sm">Search</button>
        {FILTERS.some((f) => filters[f]) && (
          <Link href={`/admin/orders?type=${type}`} className="h-9 text-sm leading-9 text-blue-600 hover:underline">
            Clear
          </Link>
        )}
      </form>

      {!current ? (
        <PageLoader />
      ) : current.error ? (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{current.error}</p>
      ) : current.page!.content.length === 0 ? (
        <div className="card py-12 text-center text-gray-500">No orders match these filters.</div>
      ) : (
        <>
          <div className="card overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">{type === "food" ? "Restaurant" : "Store"}</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {current.page!.content.map((o) => (
                  <tr key={o.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-semibold">
                      <Link href={`/admin/orders/${type}/${o.id}`} className="text-blue-600 hover:underline">
                        {o.orderNumber}
                      </Link>
                      <span className="block text-xs font-normal text-gray-500">{o.itemCount} items</span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.status} kind={type} />
                      {o.cancelledBy && <span className="block text-xs text-gray-500">by {humanize(o.cancelledBy)}</span>}
                    </td>
                    <td className="px-4 py-3">
                      {o.merchantName}
                      {o.city && <span className="block text-xs text-gray-500">{o.city}</span>}
                    </td>
                    <td className="px-4 py-3">
                      {o.customerName}
                      <span className="block text-xs text-gray-500">{o.customerPhone}</span>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {o.paymentMethod === "ONLINE" ? "Online" : "COD"}
                      <span className="block text-gray-500">{humanize(o.paymentStatus)}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">{formatPrice(o.totalAmount)}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">{formatDateTime(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            page={current.page!.page}
            totalPages={current.page!.totalPages}
            totalElements={current.page!.totalElements}
            onPage={(p) => go({ page: p })}
          />
        </>
      )}
    </div>
  );
}
