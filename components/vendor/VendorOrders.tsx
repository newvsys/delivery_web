"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaChevronRight, FaRotate } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime, formatPrice } from "@/lib/format";
import type { OrderSummary, PageResponse } from "@/lib/types";
import { VENDOR_API, VENDOR_ORDER_TABS } from "@/lib/vendor";
import { Pager } from "../admin/ui";
import { PageLoader, Spinner } from "../Spinner";
import { useVendor } from "./VendorShell";

/** New orders need attention quickly; the queue refreshes this often on the active tabs. */
const REFRESH_MS = 15000;
const LIVE_TABS = ["PLACED", "ACCEPTED", "READY"];

interface Loaded {
  key: string;
  page?: PageResponse<OrderSummary>;
  error?: string;
}

export function useAcceptOrder() {
  const { profile, refreshNewOrders } = useVendor();
  const [busy, setBusy] = useState<string | null>(null);

  const accept = async (orderId: string) => {
    const suggested = profile?.vendor.avgPreparationMinutes ?? 20;
    const input = window.prompt("Preparation time in minutes (1-180):", String(suggested));
    if (input === null) return null;
    const minutes = Number(input);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) {
      toast.error("Enter whole minutes between 1 and 180.");
      return null;
    }
    setBusy(orderId);
    try {
      const res = await api(`${VENDOR_API}/orders/${orderId}/accept`, { method: "POST", body: { preparationMinutes: minutes } });
      toast.success(`Order accepted - ready in ~${minutes} min`);
      void refreshNewOrders();
      return res;
    } catch (e) {
      toast.error(errorMessage(e));
      return null;
    } finally {
      setBusy(null);
    }
  };

  return { accept, busy };
}

export default function VendorOrders() {
  const router = useRouter();
  const params = useSearchParams();
  const statusParam = params.get("status");
  const status = VENDOR_ORDER_TABS.some((t) => t.status === statusParam) ? statusParam! : "PLACED";
  const page = Number(params.get("page") ?? 0);
  const { newOrders, refreshNewOrders } = useVendor();
  const { accept, busy: accepting } = useAcceptOrder();
  const [state, setState] = useState<Loaded | null>(null);
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const key = `${status}:${page}`;

  // On the "New" tab, also refetch when the sidebar badge notices new orders.
  const badgeTrigger = status === "PLACED" ? newOrders : 0;

  useEffect(() => {
    api<PageResponse<OrderSummary>>(`${VENDOR_API}/orders`, { query: { status, page, size: 20 } })
      .then((res) => setState({ key, page: res }))
      .catch((e) => setState({ key, error: errorMessage(e) }));
  }, [key, status, page, tick, badgeTrigger]);

  useEffect(() => {
    if (!LIVE_TABS.includes(status)) return;
    const timer = setInterval(() => setTick((t) => t + 1), REFRESH_MS);
    return () => clearInterval(timer);
  }, [status]);

  const current = state?.key === key ? state : null;
  const reload = () => {
    setTick((t) => t + 1);
    void refreshNewOrders();
  };

  const markReady = async (o: OrderSummary) => {
    setBusy(o.id);
    try {
      await api(`${VENDOR_API}/orders/${o.id}/ready`, { method: "POST" });
      toast.success(`#${o.orderNumber} is ready for pickup`);
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const go = (patch: Record<string, string | number>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) next.set(k, String(v));
    if (!("page" in patch)) next.delete("page");
    router.push(`/vendor?${next.toString()}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Orders</h1>
        <button onClick={reload} className="btn-outline h-9 text-sm">
          <FaRotate /> Refresh
        </button>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist">
        {VENDOR_ORDER_TABS.map((t) => (
          <button
            key={t.status}
            role="tab"
            aria-selected={t.status === status}
            onClick={() => go({ status: t.status })}
            className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium ${
              t.status === status ? "bg-orange-500 text-white" : "border border-gray-200 bg-white text-gray-700 hover:border-orange-400"
            }`}
          >
            {t.label}
            {t.status === "PLACED" && newOrders > 0 && (
              <span className={`rounded-full px-1.5 text-xs font-bold ${t.status === status ? "bg-white text-orange-600" : "bg-red-500 text-white"}`}>
                {newOrders}
              </span>
            )}
          </button>
        ))}
      </div>

      {!current ? (
        <PageLoader />
      ) : current.error ? (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{current.error}</p>
      ) : current.page!.content.length === 0 ? (
        <div className="card py-12 text-center text-gray-500">
          {status === "PLACED" ? "No new orders. This list refreshes automatically." : "Nothing here."}
        </div>
      ) : (
        <>
          <ul className="space-y-3">
            {current.page!.content.map((o) => (
              <li key={o.id} className={`card flex flex-wrap items-center gap-4 ${o.status === "PLACED" ? "border-orange-300 ring-1 ring-orange-200" : ""}`}>
                <Link href={`/vendor/orders/${o.id}`} className="min-w-0 flex-1">
                  <p className="font-semibold text-gray-900">
                    #{o.orderNumber} · {o.itemCount} item{o.itemCount === 1 ? "" : "s"}
                  </p>
                  <p className="text-sm text-gray-500">
                    {formatPrice(o.totalAmount)} · {o.paymentMethod === "ONLINE" ? "Paid online" : "Cash on delivery"} · {formatDateTime(o.createdAt)}
                  </p>
                </Link>
                <div className="flex items-center gap-2">
                  {o.status === "PLACED" && (
                    <button
                      onClick={async () => {
                        if (await accept(o.id)) reload();
                      }}
                      disabled={accepting === o.id}
                      className="btn-primary h-10 bg-green-600 text-sm hover:bg-green-700"
                    >
                      {accepting === o.id && <Spinner className="h-4 w-4" />} Accept
                    </button>
                  )}
                  {o.status === "ACCEPTED" && (
                    <button onClick={() => markReady(o)} disabled={busy === o.id} className="btn-primary h-10 bg-orange-500 text-sm hover:bg-orange-600">
                      {busy === o.id && <Spinner className="h-4 w-4" />} Mark ready
                    </button>
                  )}
                  <Link href={`/vendor/orders/${o.id}`} aria-label={`Open order ${o.orderNumber}`} className="p-2 text-gray-400 hover:text-gray-700">
                    <FaChevronRight />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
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
