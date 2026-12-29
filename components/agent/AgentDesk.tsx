"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { FaHeadset } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import { humanize } from "@/lib/registration";
import type { PageResponse } from "@/lib/types";
import { AGENT_API, CATEGORIES, participantName, STATUS_LABEL, type AgentScope, type ConversationStatus, type SupportConversation } from "@/lib/support";
import { Pager } from "../admin/ui";
import { Spinner } from "../Spinner";
import AgentConversation from "./AgentConversation";
import { useAgent } from "./AgentShell";

const LIST_POLL_MS = 10000;
const SCOPES: { value: AgentScope; label: string }[] = [
  { value: "MINE", label: "My chats" },
  { value: "QUEUE", label: "Queue" },
  { value: "ALL", label: "All" },
];
const STATUSES: ConversationStatus[] = ["BOT", "WAITING_FOR_AGENT", "ASSIGNED", "RESOLVED", "CLOSED"];

const STATUS_CLASS: Record<ConversationStatus, string> = {
  BOT: "bg-gray-100 text-gray-700",
  WAITING_FOR_AGENT: "bg-amber-100 text-amber-800",
  ASSIGNED: "bg-indigo-100 text-indigo-800",
  RESOLVED: "bg-green-100 text-green-800",
  CLOSED: "bg-gray-100 text-gray-500",
};

function ago(iso?: string | null) {
  if (!iso) return "";
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h`;
  return `${Math.floor(mins / 1440)}d`;
}

interface Listing {
  key: string;
  data: PageResponse<SupportConversation> | null;
  error: string | null;
}

export default function AgentDesk() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { counts, refresh } = useAgent();

  const scope = (params.get("scope") as AgentScope) || "MINE";
  const status = params.get("status") ?? "";
  const category = params.get("category") ?? "";
  const page = Number(params.get("page") ?? 0);
  const selected = params.get("c");
  const [reload, setReload] = useState(0);
  const [listing, setListing] = useState<Listing>({ key: "", data: null, error: null });

  const setParams = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  const key = `${scope}|${status}|${category}|${page}`;
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      try {
        const data = await api<PageResponse<SupportConversation>>(`${AGENT_API}/conversations`, {
          query: { scope, status: status || undefined, category: category || undefined, page, size: 20 },
        });
        if (!cancelled) setListing({ key, data, error: null });
      } catch (e) {
        if (!cancelled) setListing((cur) => ({ key, data: cur.key === key ? cur.data : null, error: errorMessage(e) }));
      }
      if (!cancelled) timer = setTimeout(load, LIST_POLL_MS);
    };
    void load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, scope, status, category, page, reload]);

  const current = listing.key === key ? listing : null;
  const rows = current?.data?.content ?? [];

  const changed = () => {
    setReload((r) => r + 1);
    refresh();
  };

  return (
    <div className="grid h-[calc(100vh-9rem)] min-h-[560px] overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm lg:grid-cols-[360px_1fr]">
      <section className={`flex min-h-0 flex-col border-gray-100 lg:border-r ${selected ? "hidden lg:flex" : "flex"}`} aria-label="Conversations">
        <div className="space-y-2 border-b border-gray-100 p-3">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1" role="tablist">
            {SCOPES.map((s) => {
              const badge = s.value === "QUEUE" ? counts.queue : s.value === "MINE" ? counts.unread : 0;
              return (
                <button
                  key={s.value}
                  role="tab"
                  aria-selected={scope === s.value}
                  onClick={() => setParams({ scope: s.value, page: null, status: null })}
                  className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-sm font-semibold ${scope === s.value ? "bg-white text-indigo-700 shadow-sm" : "text-gray-600"}`}
                >
                  {s.label}
                  {badge ? <span className="rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">{badge}</span> : null}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {scope !== "QUEUE" && (
              <select value={status} onChange={(e) => setParams({ status: e.target.value || null, page: null })} className="input h-9 text-sm" aria-label="Status">
                <option value="">Any status</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            )}
            <select value={category} onChange={(e) => setParams({ category: e.target.value || null, page: null })} className={`input h-9 text-sm ${scope === "QUEUE" ? "col-span-2" : ""}`} aria-label="Category">
              <option value="">Any topic</option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {!current ? (
            <div className="flex justify-center p-6">
              <Spinner className="h-5 w-5 text-indigo-600" />
            </div>
          ) : current.error && !current.data ? (
            <p className="p-4 text-sm text-red-700">{current.error}</p>
          ) : rows.length === 0 ? (
            <p className="p-6 text-center text-sm text-gray-500">
              {scope === "QUEUE" ? "No one is waiting. 🎉" : scope === "MINE" ? "No chats assigned to you. Go online or pick one from the queue." : "No conversations found."}
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {rows.map((c) => {
                const cat = CATEGORIES.find((x) => x.value === c.category);
                const waitingSince = c.status === "WAITING_FOR_AGENT" ? c.handoffRequestedAt ?? c.createdAt : null;
                return (
                  <li key={c.id}>
                    <button
                      onClick={() => setParams({ c: c.id })}
                      className={`w-full space-y-1 px-3 py-3 text-left hover:bg-gray-50 ${selected === c.id ? "bg-indigo-50" : ""}`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`min-w-0 flex-1 truncate text-sm ${c.unreadCount ? "font-bold text-gray-900" : "font-semibold text-gray-800"}`}>
                          {participantName(c.requester)}
                          {c.requester?.role && c.requester.role !== "CUSTOMER" && <span className="ml-1 text-xs font-normal text-gray-500">({humanize(c.requester.role)})</span>}
                        </span>
                        <span className="shrink-0 text-xs text-gray-400">{ago(c.lastMessageAt ?? c.createdAt)}</span>
                      </div>
                      <p className="truncate text-xs text-gray-600">
                        {cat?.icon} {c.subject || cat?.label}
                        {c.orderNumber && <span className="font-medium"> · #{c.orderNumber}</span>}
                      </p>
                      <div className="flex items-center gap-2">
                        <p className="min-w-0 flex-1 truncate text-xs text-gray-500">{c.lastMessagePreview ?? "-"}</p>
                        {c.unreadCount > 0 && <span className="rounded-full bg-indigo-600 px-1.5 text-[10px] font-bold text-white">{c.unreadCount}</span>}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className={`rounded-full px-2 py-0.5 font-semibold ${STATUS_CLASS[c.status]}`}>{STATUS_LABEL[c.status]}</span>
                        {waitingSince && <span className="font-semibold text-amber-700">waiting {ago(waitingSince)}</span>}
                        {scope === "ALL" && c.agent && <span className="text-gray-500">· {participantName(c.agent)}</span>}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {current?.data && (
          <div className="border-t border-gray-100 p-2">
            <Pager page={page} totalPages={current.data.totalPages} totalElements={current.data.totalElements} onPage={(p) => setParams({ page: String(p) })} />
          </div>
        )}
      </section>

      <section className={`min-h-0 ${selected ? "flex flex-col" : "hidden lg:flex lg:flex-col"}`} aria-label="Conversation">
        {selected ? (
          <AgentConversation key={selected} conversationId={selected} onBack={() => setParams({ c: null })} onChanged={changed} />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-gray-500">
            <FaHeadset className="h-10 w-10 text-indigo-200" />
            <p className="font-semibold text-gray-700">Select a conversation</p>
            <p className="text-sm">Pick a chat from the list, or take the longest-waiting customer from the Queue.</p>
          </div>
        )}
      </section>
    </div>
  );
}
