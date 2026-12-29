"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaCopy } from "react-icons/fa6";
import { api } from "@/lib/api";
import type { PageResponse } from "@/lib/types";
import { StatCard } from "../admin/ui";
import { PageLoader } from "../Spinner";
import { usePartner } from "./PartnerShell";
import type { PartnerProfile, PartnerRider } from "./types";

const RIDER_STATUSES = ["PENDING", "ACTIVE"] as const;

export default function PartnerDashboard() {
  const { onboarding } = usePartner();
  const [profile, setProfile] = useState<PartnerProfile | null>(null);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [online, setOnline] = useState<number | null>(null);

  useEffect(() => {
    api<PartnerProfile>("/v1/delivery-partners/me")
      .then(setProfile)
      .catch(() => undefined);
  }, []);

  // Rider endpoints are operational: they answer 403 ACCOUNT_NOT_ACTIVE until the partner is approved.
  const canOperate = onboarding?.canOperate ?? false;
  useEffect(() => {
    if (!canOperate) return;
    Promise.all(
      RIDER_STATUSES.map((status) =>
        api<PageResponse<PartnerRider>>("/v1/delivery-partners/me/riders", { query: { status, size: 100 } }).catch(() => null),
      ),
    ).then(([pending, active]) => {
      setCounts({ PENDING: pending?.totalElements ?? 0, ACTIVE: active?.totalElements ?? 0 });
      setOnline(active ? active.content.filter((r) => r.availabilityStatus !== "OFFLINE").length : null);
    });
  }, [canOperate]);

  if (!profile) return <PageLoader label="Loading your dashboard..." />;

  const p = profile.partner;
  const docs = p.documents ?? [];
  const copyCode = async () => {
    await navigator.clipboard.writeText(p.partnerCode);
    toast.success("Partner code copied");
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">{p.businessName}</h1>

      <section className="card flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-gray-500">Your partner code</p>
          <p className="font-mono text-3xl font-bold tracking-widest text-indigo-700">{p.partnerCode}</p>
          <p className="mt-1 text-sm text-gray-500">Riders enter this code when they register (or later in the rider app) to join your fleet.</p>
        </div>
        <button onClick={copyCode} className="btn-outline">
          <FaCopy /> Copy code
        </button>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Join requests"
          value={canOperate ? (counts?.PENDING ?? "…") : "-"}
          href="/partner/riders?status=PENDING"
          tone={counts?.PENDING ? "amber" : "green"}
        />
        <StatCard label="Active riders" value={canOperate ? (counts?.ACTIVE ?? "…") : "-"} href="/partner/riders?status=ACTIVE" />
        <StatCard label="Riders on duty now" value={canOperate && online != null ? online : "-"} tone="green" />
        <StatCard
          label="Documents verified"
          value={`${docs.filter((d) => d.status === "VERIFIED").length} / ${docs.length}`}
          href="/partner/documents"
          tone={docs.some((d) => d.status === "REJECTED") ? "red" : "blue"}
        />
      </div>

      {!canOperate && (
        <section className="card space-y-2 text-sm text-gray-600">
          <h2 className="font-bold text-gray-900">While you wait</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              Make sure your <Link href="/partner/documents" className="text-blue-600 hover:underline">business documents</Link> are uploaded
              (GST certificate, PAN card, registration, cancelled cheque).
            </li>
            <li>
              Check your <Link href="/partner/profile" className="text-blue-600 hover:underline">business profile and bank account</Link>.
            </li>
            <li>Share your partner code with riders so they can request to join.</li>
          </ul>
        </section>
      )}
    </div>
  );
}
