"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { api, errorMessage } from "@/lib/api";
import { ROLES, type AdminUser } from "@/lib/admin";
import { formatDateTime } from "@/lib/format";
import { humanize } from "@/lib/registration";
import type { PageResponse } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { PageLoader, Spinner } from "../Spinner";
import { Pager, StatusPill } from "./ui";

const SORTS: [string, string][] = [
  ["createdAt,desc", "Newest first"],
  ["createdAt,asc", "Oldest first"],
  ["fullName,asc", "Name A-Z"],
  ["email,asc", "Email A-Z"],
  ["lastLoginAt,desc", "Last sign-in"],
];

interface Loaded {
  key: string;
  page?: PageResponse<AdminUser>;
  error?: string;
}

export default function AdminUsers() {
  const router = useRouter();
  const params = useSearchParams();
  const me = useAuth((s) => s.user);
  const page = Number(params.get("page") ?? 0);
  const sort = params.get("sort") ?? "createdAt,desc";
  const [state, setState] = useState<Loaded | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const key = JSON.stringify([page, sort]);

  useEffect(() => {
    api<PageResponse<AdminUser>>("/v1/admin/users", { query: { page, size: 25, sort } })
      .then((res) => setState({ key, page: res }))
      .catch((e) => setState({ key, error: errorMessage(e) }));
  }, [key, page, sort]);

  const current = state?.key === key ? state : null;

  const go = (patch: Record<string, string | number>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) next.set(k, String(v));
    if (!("page" in patch)) next.delete("page");
    router.push(`/admin/users?${next.toString()}`);
  };

  const replaceUser = (u: AdminUser) =>
    setState((s) => (s?.page ? { ...s, page: { ...s.page, content: s.page.content.map((x) => (x.id === u.id ? u : x)) } } : s));

  const changeRole = async (u: AdminUser, role: string) => {
    if (role === u.role) return;
    if (!window.confirm(`Change ${u.fullName}'s role from ${humanize(u.role)} to ${humanize(role)}? They will be signed out everywhere.`)) return;
    setBusyId(u.id);
    try {
      replaceUser(await api<AdminUser>(`/v1/admin/users/${u.id}/role`, { method: "PATCH", body: { role } }));
      toast.success("Role updated");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const toggleStatus = async (u: AdminUser) => {
    const status = u.status === "ACTIVE" ? "DISABLED" : "ACTIVE";
    if (status === "DISABLED" && !window.confirm(`Disable ${u.fullName}? All their sessions are revoked.`)) return;
    setBusyId(u.id);
    try {
      replaceUser(await api<AdminUser>(`/v1/admin/users/${u.id}/status`, { method: "PATCH", body: { status } }));
      toast.success(status === "ACTIVE" ? "User enabled" : "User disabled");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Users &amp; roles</h1>
        <label className="flex items-center gap-2 text-sm">
          Sort
          <select value={sort} onChange={(e) => go({ sort: e.target.value })} className="input h-9 w-44">
            {SORTS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-sm text-gray-500">
        Assign <span className="font-semibold">Support agent</span> to staff who answer live chat. Changing a role signs the user out of
        all sessions; disabling revokes them and re-enabling clears a login lock.
      </p>

      {!current ? (
        <PageLoader />
      ) : current.error ? (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{current.error}</p>
      ) : (
        <>
          <div className="card overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last sign-in</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {current.page!.content.map((u) => {
                  const self = u.id === me?.id;
                  const locked = u.lockedUntil && new Date(u.lockedUntil) > new Date();
                  return (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-gray-900">{u.fullName}</span>
                        {self && <span className="ml-2 text-xs text-blue-600">(you)</span>}
                        <span className="block text-xs text-gray-500">{[u.email, u.phone].filter(Boolean).join(" · ")}</span>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={u.role}
                          onChange={(e) => changeRole(u, e.target.value)}
                          disabled={self || busyId === u.id}
                          aria-label={`Role of ${u.fullName}`}
                          className="input h-9 w-48 text-sm"
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {humanize(r)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={u.status} />
                        {locked && <span className="block text-xs text-amber-600">Locked until {formatDateTime(u.lockedUntil)}</span>}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500">{formatDateTime(u.lastLoginAt) || "Never"}</td>
                      <td className="px-4 py-3 text-xs text-gray-500">{formatDateTime(u.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        {!self && (
                          <button
                            onClick={() => toggleStatus(u)}
                            disabled={busyId === u.id}
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              u.status === "ACTIVE" ? "bg-red-50 text-red-700 hover:bg-red-100" : "bg-green-50 text-green-700 hover:bg-green-100"
                            }`}
                          >
                            {busyId === u.id ? <Spinner className="h-3 w-3" /> : u.status === "ACTIVE" ? "Disable" : "Enable"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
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
