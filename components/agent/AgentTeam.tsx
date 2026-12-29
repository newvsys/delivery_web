"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { AGENT_API, type SupportAgent } from "@/lib/support";
import { useAuth } from "@/store/auth";
import { StatCard } from "../admin/ui";
import { Spinner } from "../Spinner";
import { useAgent } from "./AgentShell";

const ORDER = { ONLINE: 0, AWAY: 1, OFFLINE: 2 } as const;
const DOT = { ONLINE: "bg-green-500", AWAY: "bg-amber-400", OFFLINE: "bg-gray-300" } as const;

export default function AgentTeam() {
  const myId = useAuth((s) => s.user?.id);
  const { counts } = useAgent();
  const [agents, setAgents] = useState<SupportAgent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      try {
        const list = await api<SupportAgent[]>(`${AGENT_API}/agents`);
        if (!cancelled) {
          setAgents([...list].sort((a, b) => ORDER[a.availability] - ORDER[b.availability] || a.displayName.localeCompare(b.displayName)));
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(errorMessage(e));
      }
      if (!cancelled) timer = setTimeout(load, 20000);
    };
    void load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  const online = agents?.filter((a) => a.availability === "ONLINE") ?? [];
  const freeSlots = online.reduce((n, a) => n + Math.max(0, a.maxConcurrentChats - a.activeChats), 0);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">Team</h1>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Agents online" value={agents ? online.length : "-"} tone="green" />
        <StatCard label="Free chat slots" value={agents ? freeSlots : "-"} />
        <StatCard label="Customers waiting" value={counts.queue} tone={counts.queue > freeSlots ? "red" : "amber"} href="/agent?scope=QUEUE" />
      </div>
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {!agents ? (
        !error && <Spinner className="h-6 w-6 text-indigo-600" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Agent</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Load</th>
                <th className="px-4 py-3">Last seen</th>
                <th className="px-4 py-3">Last assigned</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {agents.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-gray-500">
                    No support agents yet.
                  </td>
                </tr>
              )}
              {agents.map((a) => (
                <tr key={a.userId}>
                  <td className="px-4 py-3 font-medium text-gray-900">
                    {a.displayName}
                    {a.userId === myId && <span className="ml-1 text-xs text-gray-500">(you)</span>}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className={`h-2 w-2 rounded-full ${DOT[a.availability]}`} />
                      {a.availability.charAt(0) + a.availability.slice(1).toLowerCase()}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-gray-100">
                        <div className="h-full bg-indigo-500" style={{ width: `${Math.min(100, (a.activeChats / Math.max(1, a.maxConcurrentChats)) * 100)}%` }} />
                      </div>
                      <span className="text-xs text-gray-600">
                        {a.activeChats}/{a.maxConcurrentChats}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{formatDateTime(a.lastSeenAt) || "-"}</td>
                  <td className="px-4 py-3 text-gray-600">{formatDateTime(a.lastAssignedAt) || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
