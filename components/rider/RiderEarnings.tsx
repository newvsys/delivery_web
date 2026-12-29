"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import type { Earnings } from "@/lib/rider";
import { StatCard } from "../admin/ui";
import { PageLoader } from "../Spinner";

/** yyyy-mm-dd in India time; the API's date range is inclusive and in IST. */
const istDate = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);

function preset(name: "today" | "yesterday" | "week" | "month"): [string, string] {
  const now = new Date();
  const today = istDate(now);
  const shift = (days: number) => istDate(new Date(now.getTime() - days * 86400000));
  switch (name) {
    case "today":
      return [today, today];
    case "yesterday":
      return [shift(1), shift(1)];
    case "week":
      return [shift(6), today];
    case "month":
      return [`${today.slice(0, 8)}01`, today];
  }
}

const PRESETS = [
  ["today", "Today"],
  ["yesterday", "Yesterday"],
  ["week", "Last 7 days"],
  ["month", "This month"],
] as const;

const dayLabel = (ymd: string) =>
  new Date(`${ymd}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default function RiderEarnings() {
  const [range, setRange] = useState<[string, string]>(() => preset("today"));
  const [state, setState] = useState<{ key: string; data?: Earnings; error?: string } | null>(null);
  const key = range.join("|");

  useEffect(() => {
    const [from, to] = key.split("|");
    api<Earnings>("/v1/delivery-persons/me/earnings", { query: { from, to } })
      .then((data) => setState({ key, data }))
      .catch((e) => setState({ key, error: errorMessage(e) }));
  }, [key]);

  const current = state?.key === key ? state : null;
  const active = PRESETS.find(([p]) => preset(p).join("|") === key)?.[0];

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">Earnings</h1>
      <div className="flex flex-wrap items-end gap-3">
        {PRESETS.map(([p, label]) => (
          <button
            key={p}
            onClick={() => setRange(preset(p))}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${
              active === p ? "bg-emerald-600 text-white" : "border border-gray-200 bg-white text-gray-700 hover:border-emerald-400"
            }`}
          >
            {label}
          </button>
        ))}
        <label className="flex flex-col gap-1 text-xs text-gray-500">
          From
          <input type="date" value={range[0]} max={range[1]} onChange={(e) => e.target.value && setRange([e.target.value, range[1]])} className="input h-9 w-40 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-xs text-gray-500">
          To
          <input type="date" value={range[1]} min={range[0]} onChange={(e) => e.target.value && setRange([range[0], e.target.value])} className="input h-9 w-40 text-sm" />
        </label>
      </div>

      {!current ? (
        <PageLoader />
      ) : current.error ? (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{current.error}</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Deliveries" value={current.data!.deliveries} />
            <StatCard label="Delivery fees earned" value={formatPrice(current.data!.totalPayout)} tone="green" />
            <StatCard label="COD cash collected" value={formatPrice(current.data!.cashCollected)} tone="amber" />
          </div>
          <p className="text-sm text-gray-500">
            {range[0] === range[1] ? dayLabel(range[0]) : `${dayLabel(range[0])} to ${dayLabel(range[1])}`} (India time). Fees cover
            grocery and food deliveries. Hand over cash collected on delivery as agreed with your partner or the platform.
          </p>
        </>
      )}
    </div>
  );
}
