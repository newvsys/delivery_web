"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaChevronRight } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import { isOnboardingKind, ONBOARDING, ONBOARDING_KINDS, VERIFICATION_STATUSES, type AdminDocument } from "@/lib/admin";
import { formatDateTime } from "@/lib/format";
import { humanize } from "@/lib/registration";
import type { PageResponse } from "@/lib/types";
import { PageLoader } from "../Spinner";
import { Pager, StatusPill } from "./ui";

type Profile = { user: Record<string, unknown>; [entity: string]: Record<string, unknown> };

interface Loaded {
  key: string;
  page?: PageResponse<Profile>;
  error?: string;
}

export default function OnboardingList() {
  const router = useRouter();
  const params = useSearchParams();
  const kindParam = params.get("kind");
  const kind = isOnboardingKind(kindParam) ? kindParam : "food-vendors";
  const status = params.get("status") ?? "PENDING";
  const engagementType = params.get("engagementType") ?? "";
  const page = Number(params.get("page") ?? 0);
  const cfg = ONBOARDING[kind];

  const [state, setState] = useState<Loaded | null>(null);
  const key = JSON.stringify([kind, status, engagementType, page]);

  useEffect(() => {
    api<PageResponse<Profile>>(`/v1/admin/${kind}`, {
      query: {
        status: status && status !== "ALL" ? status : undefined,
        engagementType: kind === "delivery-persons" ? engagementType || undefined : undefined,
        page,
        size: 20,
        sort: "createdAt,desc",
      },
    })
      .then((res) => setState({ key, page: res }))
      .catch((e) => {
        setState({ key, error: errorMessage(e) });
        toast.error(errorMessage(e));
      });
  }, [key, kind, status, engagementType, page]);

  const current = state?.key === key ? state : null;

  const go = (patch: Record<string, string | number | null>) => {
    const next = new URLSearchParams(params.toString());
    next.set("kind", kind);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, String(v));
    }
    if (!("page" in patch)) next.delete("page");
    router.push(`/admin/onboarding?${next.toString()}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">{cfg.label}</h1>
        <div className="flex flex-wrap gap-2">
          {ONBOARDING_KINDS.map((k) => (
            <Link
              key={k}
              href={`/admin/onboarding?kind=${k}&status=${status}`}
              className={`rounded-full px-3 py-1 text-sm font-medium ${k === kind ? "bg-blue-600 text-white" : "border border-gray-200 bg-white text-gray-700"}`}
            >
              {ONBOARDING[k].label}
            </Link>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          Status
          <select value={status} onChange={(e) => go({ status: e.target.value || "ALL" })} className="input h-9 w-40">
            {VERIFICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {humanize(s)}
              </option>
            ))}
            <option value="ALL">All</option>
          </select>
        </label>
        {kind === "delivery-persons" && (
          <label className="flex items-center gap-2">
            Type
            <select value={engagementType} onChange={(e) => go({ engagementType: e.target.value })} className="input h-9 w-40">
              <option value="">All riders</option>
              <option value="DIRECT">Direct</option>
              <option value="PARTNER">Partner</option>
            </select>
          </label>
        )}
      </div>

      {!current ? (
        <PageLoader />
      ) : current.error ? (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{current.error}</p>
      ) : current.page!.content.length === 0 ? (
        <div className="card py-12 text-center text-gray-500">Nothing here.</div>
      ) : (
        <>
          <ul className="card divide-y divide-gray-100 p-0">
            {current.page!.content.map((p) => {
              const entity = p[cfg.entityKey] ?? {};
              const docs = (entity.documents as AdminDocument[] | undefined) ?? [];
              const pendingDocs = docs.filter((d) => d.status === "PENDING").length;
              return (
                <li key={String(entity.id)}>
                  <Link href={`/admin/onboarding/${kind}/${entity.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-gray-50">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-semibold text-gray-900">
                        {cfg.name(entity, p.user) || "(no name)"} <StatusPill status={String(entity.verificationStatus)} />
                        {entity.engagementType ? <span className="text-xs font-normal text-gray-500">{humanize(String(entity.engagementType))}</span> : null}
                      </p>
                      <p className="truncate text-sm text-gray-500">
                        {[String(p.user.fullName ?? ""), String(p.user.phone ?? ""), (entity.address as { city?: string } | undefined)?.city]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <div className="hidden text-right text-xs text-gray-500 sm:block">
                      <p>{formatDateTime(String(entity.createdAt ?? ""))}</p>
                      <p>
                        {docs.length} document{docs.length === 1 ? "" : "s"}
                        {pendingDocs > 0 && <span className="text-amber-600"> · {pendingDocs} to review</span>}
                      </p>
                    </div>
                    <FaChevronRight className="text-gray-400" />
                  </Link>
                </li>
              );
            })}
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
