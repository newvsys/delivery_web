"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { FaBasketShopping, FaBowlFood, FaChevronRight } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime, formatPrice } from "@/lib/format";
import { deliveriesApi, kindOf, pickupName, type DeliveryKind, type PageResponseRider, type RiderDelivery } from "@/lib/rider";
import { StatusBadge } from "../OrdersView";
import { Pager } from "../admin/ui";
import { PageLoader } from "../Spinner";

type Tab = "active" | "grocery" | "food";

const TABS: { key: Tab; label: string }[] = [
  { key: "active", label: "Active" },
  { key: "grocery", label: "Grocery history" },
  { key: "food", label: "Food history" },
];

interface Loaded {
  key: string;
  items?: RiderDelivery[];
  page?: number;
  totalPages?: number;
  totalElements?: number;
  error?: string;
}

export default function RiderDeliveries() {
  const router = useRouter();
  const params = useSearchParams();
  const tabParam = params.get("tab") as Tab | null;
  const tab: Tab = TABS.some((t) => t.key === tabParam) ? tabParam! : "active";
  const page = Number(params.get("page") ?? 0);
  const [state, setState] = useState<Loaded | null>(null);
  const key = `${tab}:${page}`;

  useEffect(() => {
    const run = async () => {
      if (tab === "active") {
        const lists = await Promise.all(
          (["grocery", "food"] as DeliveryKind[]).map((k) =>
            api<PageResponseRider<RiderDelivery>>(deliveriesApi(k), { query: { active: true, size: 50 } }),
          ),
        );
        const items = lists.flatMap((l) => l.content);
        return { key, items, page: 0, totalPages: 1, totalElements: items.length };
      }
      const res = await api<PageResponseRider<RiderDelivery>>(deliveriesApi(tab), { query: { active: false, page, size: 20 } });
      return { key, items: res.content, page: res.page, totalPages: res.totalPages, totalElements: res.totalElements };
    };
    run()
      .then(setState)
      .catch((e) => setState({ key, error: errorMessage(e) }));
  }, [key, tab, page]);

  const current = state?.key === key ? state : null;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">My deliveries</h1>
      <div className="flex flex-wrap gap-2" role="tablist">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/rider/deliveries?tab=${t.key}`}
            role="tab"
            aria-selected={t.key === tab}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${
              t.key === tab ? "bg-emerald-600 text-white" : "border border-gray-200 bg-white text-gray-700 hover:border-emerald-400"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {!current ? (
        <PageLoader />
      ) : current.error ? (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{current.error}</p>
      ) : current.items!.length === 0 ? (
        <div className="card py-12 text-center text-gray-500">{tab === "active" ? "No active deliveries. Accept a request from Today." : "No deliveries yet."}</div>
      ) : (
        <>
          <ul className="card divide-y divide-gray-100 p-0">
            {current.items!.map((d) => {
              const kind = kindOf(d.orderType);
              return (
                <li key={d.orderId}>
                  <Link href={`/rider/deliveries/${kind}/${d.orderId}`} className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50">
                    {kind === "food" ? <FaBowlFood className="text-orange-500" /> : <FaBasketShopping className="text-blue-600" />}
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-semibold text-gray-900">
                        #{d.orderNumber} <StatusBadge status={d.status} kind={kind} />
                      </p>
                      <p className="truncate text-sm text-gray-500">
                        {pickupName(d.pickup)} → {[d.drop?.customerName, d.drop?.city].filter(Boolean).join(", ")}
                      </p>
                      <p className="text-xs text-gray-400">
                        {formatDateTime(d.deliveredAt ?? d.pickedUpAt ?? d.assignedAt)}
                        {d.deliveryDistanceKm != null && ` · ${Number(d.deliveryDistanceKm).toFixed(1)} km`}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-green-700">{formatPrice(d.payout)}</p>
                      {d.paymentMethod === "CASH_ON_DELIVERY" && <p className="text-xs text-yellow-700">COD {formatPrice(d.amountToCollect)}</p>}
                    </div>
                    <FaChevronRight className="text-gray-400" />
                  </Link>
                </li>
              );
            })}
          </ul>
          {tab !== "active" && (
            <Pager
              page={current.page ?? 0}
              totalPages={current.totalPages ?? 0}
              totalElements={current.totalElements ?? 0}
              onPage={(p) => router.push(`/rider/deliveries?tab=${tab}&page=${p}`)}
            />
          )}
        </>
      )}
    </div>
  );
}
