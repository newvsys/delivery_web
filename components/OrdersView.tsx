"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaChevronRight } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime, formatPrice, ORDER_STATUS_LABEL, orderStatusClass } from "@/lib/format";
import { KIND } from "@/lib/orders";
import { FOOD_ORDER_STATUSES, GROCERY_ORDER_STATUSES } from "@/lib/admin";
import type { OrderKind, OrderSummary, PageResponse } from "@/lib/types";
import { PageLoader, Spinner } from "./Spinner";
import { useRequireAuth } from "./useRequireAuth";

const PAGE_SIZE = 10;

export function StatusBadge({ status, kind = "grocery" }: { status: string; kind?: OrderKind }) {
  const label = kind === "food" && status === "ACCEPTED" ? "Preparing" : (ORDER_STATUS_LABEL[status] ?? status);
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${orderStatusClass(status)}`}>{label}</span>;
}

export function OrderTabs({ kind }: { kind: OrderKind }) {
  const tab = (k: OrderKind) =>
    `rounded-full px-4 py-1.5 text-sm font-semibold ${
      k === kind ? "bg-blue-600 text-white" : "bg-white text-gray-700 border border-gray-200 hover:border-blue-400"
    }`;
  return (
    <div className="flex gap-2">
      <Link href={KIND.grocery.ordersPage} className={tab("grocery")}>
        {KIND.grocery.label}
      </Link>
      <Link href={KIND.food.ordersPage} className={tab("food")}>
        {KIND.food.label}
      </Link>
    </div>
  );
}

export default function OrdersView({ kind = "grocery" }: { kind?: OrderKind }) {
  const { ready } = useRequireAuth();
  const k = KIND[kind];
  const [status, setStatus] = useState("");
  const [state, setState] = useState<{ key: string; orders: OrderSummary[]; page: number; totalPages: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const statuses = kind === "food" ? FOOD_ORDER_STATUSES : GROCERY_ORDER_STATUSES;

  // Results are keyed by kind + filter so a stale list is never shown while the next one loads.
  const key = `${kind}:${status}`;
  const current = state?.key === key ? state : null;
  const orders = current?.orders ?? null;
  const page = current?.page ?? 0;
  const totalPages = current?.totalPages ?? 0;

  const fetchPage = (p: number) =>
    api<PageResponse<OrderSummary>>(k.ordersApi, { query: { page: p, size: PAGE_SIZE, status: status || undefined } });

  useEffect(() => {
    if (!ready) return;
    api<PageResponse<OrderSummary>>(k.ordersApi, { query: { page: 0, size: PAGE_SIZE, status: status || undefined } })
      .then((res) => setState({ key, orders: res.content, page: res.page ?? 0, totalPages: res.totalPages }))
      .catch((e) => {
        toast.error(errorMessage(e));
        setState({ key, orders: [], page: 0, totalPages: 0 });
      });
  }, [ready, k.ordersApi, status, key]);

  const loadMore = async () => {
    setLoading(true);
    try {
      const res = await fetchPage(page + 1);
      setState((s) =>
        s && s.key === key ? { ...s, orders: [...s.orders, ...res.content], page: res.page ?? page + 1, totalPages: res.totalPages } : s,
      );
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Order history</h1>
        <OrderTabs kind={kind} />
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by status">
        {["", ...statuses].map((s) => (
          <button
            key={s || "all"}
            onClick={() => setStatus(s)}
            aria-pressed={status === s}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
              status === s ? "bg-gray-900 text-white" : "border border-gray-200 bg-white text-gray-700 hover:border-gray-400"
            }`}
          >
            {s ? (kind === "food" && s === "ACCEPTED" ? "Preparing" : (ORDER_STATUS_LABEL[s] ?? s)) : "All"}
          </button>
        ))}
      </div>
      {!ready || orders === null ? (
        <PageLoader label="Loading your orders..." />
      ) : orders.length === 0 ? (
        <div className="card py-12 text-center">
          <p className="text-gray-500">
            {status ? `No ${(ORDER_STATUS_LABEL[status] ?? status).toLowerCase()} orders.` : `You haven't placed any ${k.label} orders yet.`}
          </p>
          {!status && (
            <Link href={k.home} className="btn-primary mt-4">
              {kind === "food" ? "Order food" : "Start shopping"}
            </Link>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`${k.ordersPage}/${o.id}`} className="card flex items-center gap-4 transition hover:shadow-md">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-gray-900">#{o.orderNumber}</span>
                    <StatusBadge status={o.status} kind={kind} />
                  </div>
                  <p className="mt-1 text-sm text-gray-500">
                    {o.storeName ?? o.restaurantName} · {o.itemCount} item{o.itemCount === 1 ? "" : "s"} · {formatDateTime(o.createdAt)}
                  </p>
                </div>
                <span className="font-bold text-gray-900">{formatPrice(o.totalAmount)}</span>
                <FaChevronRight className="text-gray-400" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {page + 1 < totalPages && (
        <div className="flex justify-center">
          <button onClick={loadMore} disabled={loading} className="btn-outline">
            {loading && <Spinner className="h-4 w-4" />} Load more
          </button>
        </div>
      )}
    </div>
  );
}
