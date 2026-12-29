"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaPhone } from "react-icons/fa6";
import { ApiError, api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { humanize } from "@/lib/registration";
import type { PageResponse } from "@/lib/types";
import { Pager, StatusPill } from "../admin/ui";
import { PageLoader, Spinner } from "../Spinner";
import { usePartner } from "./PartnerShell";
import type { PartnerRider, RiderAssociationStatus } from "./types";

const TABS: { status: RiderAssociationStatus; label: string }[] = [
  { status: "PENDING", label: "Join requests" },
  { status: "ACTIVE", label: "Active riders" },
  { status: "REJECTED", label: "Rejected" },
  { status: "ENDED", label: "Removed" },
];

const AVAILABILITY: Record<string, string> = {
  ONLINE: "bg-green-100 text-green-700",
  BUSY: "bg-blue-100 text-blue-700",
  OFFLINE: "bg-gray-100 text-gray-600",
};

interface Loaded {
  key: string;
  page?: PageResponse<PartnerRider>;
  error?: string;
}

export default function PartnerRiders() {
  const router = useRouter();
  const params = useSearchParams();
  const { onboarding } = usePartner();
  const statusParam = params.get("status") as RiderAssociationStatus | null;
  const status = TABS.some((t) => t.status === statusParam) ? statusParam! : "PENDING";
  const page = Number(params.get("page") ?? 0);
  const [state, setState] = useState<Loaded | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const key = `${status}:${page}`;

  useEffect(() => {
    api<PageResponse<PartnerRider>>("/v1/delivery-partners/me/riders", { query: { status, page, size: 20 } })
      .then((res) => setState({ key, page: res }))
      .catch((e) =>
        setState({
          key,
          error:
            e instanceof ApiError && e.code === "ACCOUNT_NOT_ACTIVE"
              ? "You can manage riders once your partner account is approved."
              : errorMessage(e),
        }),
      );
  }, [key, status, page]);

  const current = state?.key === key ? state : null;

  const decide = async (r: PartnerRider, next: "ACTIVE" | "REJECTED" | "ENDED") => {
    const verb = next === "ACTIVE" ? "Approve" : next === "REJECTED" ? "Reject" : "Remove";
    if (next !== "ACTIVE" && !window.confirm(`${verb} ${r.fullName}?`)) return;
    setBusy(r.associationId);
    try {
      await api(`/v1/delivery-partners/me/riders/${r.associationId}`, { method: "PATCH", body: { status: next } });
      toast.success(`${r.fullName}: ${next === "ACTIVE" ? "approved" : next === "REJECTED" ? "rejected" : "removed from your fleet"}`);
      // The rider moves to another tab, so drop it from this list.
      setState((s) =>
        s?.page
          ? {
              ...s,
              page: {
                ...s.page,
                content: s.page.content.filter((x) => x.associationId !== r.associationId),
                totalElements: s.page.totalElements - 1,
              },
            }
          : s,
      );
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
    router.push(`/partner/riders?${next.toString()}`);
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">Riders</h1>
      <div className="flex flex-wrap gap-2" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.status}
            role="tab"
            aria-selected={t.status === status}
            onClick={() => go({ status: t.status })}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${
              t.status === status ? "bg-indigo-600 text-white" : "border border-gray-200 bg-white text-gray-700 hover:border-indigo-400"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {status === "PENDING" && (
        <p className="text-sm text-gray-500">
          Riders who entered your partner code. A rider must also be approved by our team (their own verification) before they can take
          deliveries.
        </p>
      )}

      {!current ? (
        <PageLoader />
      ) : current.error ? (
        <p className={`rounded-lg p-3 text-sm ${onboarding?.canOperate === false ? "bg-amber-50 text-amber-900" : "bg-red-50 text-red-700"}`}>
          {current.error}
        </p>
      ) : current.page!.content.length === 0 ? (
        <div className="card py-12 text-center text-gray-500">No riders here.</div>
      ) : (
        <>
          <ul className="card divide-y divide-gray-100 p-0">
            {current.page!.content.map((r) => (
              <li key={r.associationId} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700">
                  {r.fullName.trim()[0]?.toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-gray-900">
                    {r.fullName}
                    {r.status === "ACTIVE" && r.availabilityStatus && (
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${AVAILABILITY[r.availabilityStatus] ?? AVAILABILITY.OFFLINE}`}>
                        {humanize(r.availabilityStatus)}
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-gray-500">
                    {[r.city, r.status === "ACTIVE" && r.joinedAt ? `joined ${formatDateTime(r.joinedAt)}` : r.requestedAt && `requested ${formatDateTime(r.requestedAt)}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-xs text-gray-500">
                    Rider verification: <StatusPill status={r.verificationStatus} />
                  </p>
                </div>
                {r.phone && (
                  <a href={`tel:${r.phone}`} className="flex items-center gap-1.5 text-sm text-blue-600 hover:underline">
                    <FaPhone className="h-3 w-3" /> {r.phone}
                  </a>
                )}
                <div className="flex gap-2">
                  {busy === r.associationId && <Spinner className="h-4 w-4 text-indigo-600" />}
                  {r.status === "PENDING" && (
                    <>
                      <button
                        onClick={() => decide(r, "ACTIVE")}
                        disabled={!!busy}
                        className="rounded-full bg-green-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => decide(r, "REJECTED")}
                        disabled={!!busy}
                        className="rounded-full border border-red-200 px-4 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {r.status === "ACTIVE" && (
                    <button
                      onClick={() => decide(r, "ENDED")}
                      disabled={!!busy}
                      className="rounded-full border border-gray-300 px-4 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                      Remove from fleet
                    </button>
                  )}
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
