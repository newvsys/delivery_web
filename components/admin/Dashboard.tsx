"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { ONBOARDING, ONBOARDING_KINDS, type OrderStats, type PendingSummary, type SupportStats } from "@/lib/admin";
import { ORDER_STATUS_LABEL } from "@/lib/format";
import { humanize } from "@/lib/registration";
import { PageLoader } from "../Spinner";
import { StatCard } from "./ui";

interface DashboardData {
  orders: OrderStats | null;
  pending: PendingSummary | null;
  support: SupportStats | null;
  errors: string[];
}

const ACTIVE = ["PLACED", "ACCEPTED", "PACKED", "READY", "OUT_FOR_DELIVERY"];

function OrderStatsCard({ title, type, counts }: { title: string; type: "grocery" | "food"; counts: Record<string, number> }) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const active = ACTIVE.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
  return (
    <section className="card space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 className="font-bold text-gray-900">{title}</h2>
        <Link href={`/admin/orders?type=${type}`} className="text-sm text-blue-600 hover:underline">
          View orders →
        </Link>
      </div>
      <p className="text-sm text-gray-500">
        {total} total · <span className="font-semibold text-blue-700">{active} in progress</span>
      </p>
      <ul className="grid grid-cols-2 gap-2 text-sm">
        {Object.entries(counts)
          .sort(([, a], [, b]) => b - a)
          .map(([status, count]) => (
            <li key={status}>
              <Link
                href={`/admin/orders?type=${type}&status=${status}`}
                className="flex justify-between rounded-lg bg-gray-50 px-3 py-1.5 hover:bg-blue-50"
              >
                <span className="text-gray-600">{ORDER_STATUS_LABEL[status] ?? humanize(status)}</span>
                <span className="font-semibold">{count}</span>
              </Link>
            </li>
          ))}
      </ul>
    </section>
  );
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    const errors: string[] = [];
    const safe = <T,>(p: Promise<T>) =>
      p.catch((e) => {
        errors.push(errorMessage(e));
        return null;
      });
    Promise.all([
      safe(api<OrderStats>("/v1/admin/orders/stats")),
      safe(api<PendingSummary>("/v1/admin/onboarding/pending-summary")),
      safe(api<SupportStats>("/v1/admin/support/stats")),
    ]).then(([orders, pending, support]) => setData({ orders, pending, support, errors }));
  }, []);

  if (!data) return <PageLoader label="Loading dashboard..." />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Admin dashboard</h1>
      {data.errors.length > 0 && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{data.errors.join(" · ")}</p>}

      {data.pending && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-gray-900">
            Waiting for approval <span className="text-amber-600">({data.pending.total})</span>
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {ONBOARDING_KINDS.map((k) => (
              <StatCard
                key={k}
                label={ONBOARDING[k].label}
                value={data.pending![ONBOARDING[k].pendingKey]}
                href={`/admin/onboarding?kind=${k}&status=PENDING`}
                tone={data.pending![ONBOARDING[k].pendingKey] > 0 ? "amber" : "green"}
              />
            ))}
          </div>
        </section>
      )}

      {data.orders && (
        <div className="grid gap-4 lg:grid-cols-2">
          <OrderStatsCard title="Grocery orders" type="grocery" counts={data.orders.grocery ?? {}} />
          <OrderStatsCard title="Food orders" type="food" counts={data.orders.food ?? {}} />
        </div>
      )}

      {data.support && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-gray-900">Live support</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Waiting for an agent" value={data.support.waitingForAgent} tone={data.support.waitingForAgent > 0 ? "red" : "green"} href="/agent?scope=QUEUE" />
            <StatCard label="Agents online / away" value={`${data.support.onlineAgents} / ${data.support.awayAgents}`} href="/agent/team" />
            <StatCard
              label="Average rating"
              value={data.support.averageRating != null ? `${Number(data.support.averageRating).toFixed(1)} ★` : "-"}
            />
            <StatCard label="Rated chats" value={data.support.ratedConversations} />
          </div>
          {Object.keys(data.support.conversationsByStatus ?? {}).length > 0 && (
            <p className="text-sm text-gray-500">
              {Object.entries(data.support.conversationsByStatus)
                .map(([s, n]) => `${humanize(s)}: ${n}`)
                .join(" · ")}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
