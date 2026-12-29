"use client";

import Link from "next/link";
import { verificationClass } from "@/lib/admin";
import { humanize } from "@/lib/registration";
import { Spinner } from "../Spinner";

export function StatusPill({ status }: { status: string }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${verificationClass(status)}`}>{humanize(status)}</span>;
}

export function Pager({
  page,
  totalPages,
  totalElements,
  onPage,
  loading,
}: {
  page: number;
  totalPages: number;
  totalElements: number;
  onPage: (page: number) => void;
  loading?: boolean;
}) {
  if (totalPages <= 1) return <p className="text-sm text-gray-500">{totalElements} total</p>;
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-gray-500">
        Page {page + 1} of {totalPages} · {totalElements} total
      </span>
      <div className="flex items-center gap-2">
        {loading && <Spinner className="h-4 w-4 text-blue-600" />}
        <button onClick={() => onPage(page - 1)} disabled={page === 0 || loading} className="btn-outline h-9 px-3 text-sm">
          Previous
        </button>
        <button onClick={() => onPage(page + 1)} disabled={page + 1 >= totalPages || loading} className="btn-outline h-9 px-3 text-sm">
          Next
        </button>
      </div>
    </div>
  );
}

export function StatCard({ label, value, href, tone = "blue" }: { label: string; value: number | string; href?: string; tone?: "blue" | "amber" | "green" | "red" }) {
  const tones = {
    blue: "text-blue-700",
    amber: "text-amber-600",
    green: "text-green-700",
    red: "text-red-600",
  };
  const body = (
    <>
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tones[tone]}`}>{value}</p>
    </>
  );
  return href ? (
    <Link href={href} className="card p-4 transition hover:border-blue-300 hover:shadow-md">
      {body}
    </Link>
  ) : (
    <div className="card p-4">{body}</div>
  );
}

/** Key/value list for profile details; empty values are skipped. */
export function Details({ items }: { items: [string, React.ReactNode][] }) {
  const shown = items.filter(([, v]) => v !== undefined && v !== null && v !== "");
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
      {shown.map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs text-gray-500">{k}</dt>
          <dd className="font-medium break-words text-gray-900">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
