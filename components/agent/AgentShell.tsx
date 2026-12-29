"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaHeadset, FaInbox, FaRightFromBracket, FaUsers } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import type { PageResponse } from "@/lib/types";
import { AGENT_API, type AgentAvailability, type SupportAgent, type SupportConversation } from "@/lib/support";
import { useAuth } from "@/store/auth";
import { PageLoader, Spinner } from "../Spinner";
import { useRequireAuth } from "../useRequireAuth";

const COUNTS_POLL_MS = 15000;

interface Counts {
  queue: number;
  mine: number;
  unread: number;
}

interface AgentContext {
  me: SupportAgent | null;
  counts: Counts;
  /** Re-reads availability/load and the queue + my-chats counters. */
  refresh: () => void;
}

const Ctx = createContext<AgentContext>({ me: null, counts: { queue: 0, mine: 0, unread: 0 }, refresh: () => {} });

export const useAgent = () => useContext(Ctx);

const AVAILABILITY: { value: AgentAvailability; label: string; dot: string }[] = [
  { value: "ONLINE", label: "Online", dot: "bg-green-500" },
  { value: "AWAY", label: "Away", dot: "bg-amber-400" },
  { value: "OFFLINE", label: "Offline", dot: "bg-gray-300" },
];

function AvailabilityControl({ me, onChange }: { me: SupportAgent; onChange: (a: SupportAgent) => void }) {
  const [busy, setBusy] = useState(false);
  const [max, setMax] = useState(String(me.maxConcurrentChats));

  const save = async (availability: AgentAvailability, maxConcurrentChats = me.maxConcurrentChats) => {
    setBusy(true);
    try {
      const updated = await api<SupportAgent>(`${AGENT_API}/me/status`, { method: "PUT", body: { availability, maxConcurrentChats } });
      onChange(updated);
      setMax(String(updated.maxConcurrentChats));
      if (availability !== me.availability) {
        toast.success(availability === "ONLINE" ? "You're online - waiting chats will be assigned to you" : `You're ${availability.toLowerCase()}`);
      }
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const saveMax = () => {
    const n = Number(max);
    if (!Number.isInteger(n) || n < 1 || n > 20) {
      toast.error("Max chats must be between 1 and 20");
      setMax(String(me.maxConcurrentChats));
      return;
    }
    if (n !== me.maxConcurrentChats) void save(me.availability, n);
  };

  return (
    <div className="space-y-2 rounded-xl border border-gray-100 p-3 text-sm">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-gray-900">Availability</span>
        {busy && <Spinner className="h-4 w-4 text-indigo-600" />}
      </div>
      <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Availability">
        {AVAILABILITY.map((a) => (
          <button
            key={a.value}
            role="radio"
            aria-checked={me.availability === a.value}
            disabled={busy}
            onClick={() => me.availability !== a.value && void save(a.value)}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold ${
              me.availability === a.value ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${a.dot}`} />
            {a.label}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-gray-600">
        <span>
          Active chats <b className="text-gray-900">{me.activeChats}</b>
        </span>
        <label className="flex items-center gap-1">
          Max
          <input
            type="number"
            min={1}
            max={20}
            value={max}
            onChange={(e) => setMax(e.target.value)}
            onBlur={saveMax}
            onKeyDown={(e) => e.key === "Enter" && saveMax()}
            className="h-7 w-14 rounded border border-gray-200 px-1.5 text-center"
            aria-label="Maximum concurrent chats"
          />
        </label>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
        <div className="h-full bg-indigo-500" style={{ width: `${Math.min(100, (me.activeChats / Math.max(1, me.maxConcurrentChats)) * 100)}%` }} />
      </div>
    </div>
  );
}

/** Support desk: requires sign-in with role SUPPORT_AGENT (admins may also work the queue). */
export default function AgentShell({ children }: { children: React.ReactNode }) {
  const { ready, user } = useRequireAuth();
  const logout = useAuth((s) => s.logout);
  const pathname = usePathname();
  const router = useRouter();
  const allowed = ready && (user?.role === "SUPPORT_AGENT" || user?.role === "ADMIN");
  const [me, setMe] = useState<SupportAgent | null>(null);
  const [counts, setCounts] = useState<Counts>({ queue: 0, mine: 0, unread: 0 });
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      const [agent, queue, mine] = await Promise.all([
        api<SupportAgent>(`${AGENT_API}/me`).catch(() => null),
        api<PageResponse<SupportConversation>>(`${AGENT_API}/conversations`, { query: { scope: "QUEUE", size: 1 } }).catch(() => null),
        api<PageResponse<SupportConversation>>(`${AGENT_API}/conversations`, { query: { scope: "MINE", status: "ASSIGNED", size: 50 } }).catch(() => null),
      ]);
      if (cancelled) return;
      if (agent) setMe(agent);
      setCounts({
        queue: queue?.totalElements ?? 0,
        mine: mine?.totalElements ?? 0,
        unread: mine?.content.reduce((n, c) => n + (c.unreadCount ?? 0), 0) ?? 0,
      });
      timer = setTimeout(load, COUNTS_POLL_MS);
    };
    void load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [allowed, tick]);

  if (!ready || !user) return <PageLoader label="Checking access..." />;

  if (!allowed) {
    return (
      <div className="card mx-auto mt-10 max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold text-gray-900">Support agents only</h1>
        <p className="text-gray-600">Sign in with a support agent account to answer customer chats.</p>
      </div>
    );
  }

  const signOut = async () => {
    if (me && me.availability !== "OFFLINE") {
      await api(`${AGENT_API}/me/status`, { method: "PUT", body: { availability: "OFFLINE", maxConcurrentChats: me.maxConcurrentChats } }).catch(() => undefined);
    }
    await logout();
    toast.success("Signed out");
    router.push("/");
  };

  const menu = [
    { href: "/agent", label: "Chats", icon: <FaInbox />, exact: true, badge: counts.unread || counts.queue },
    { href: "/agent/team", label: "Team", icon: <FaUsers /> },
  ];

  return (
    <Ctx.Provider value={{ me, counts, refresh }}>
      <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
        <aside className="h-fit space-y-3 rounded-2xl border border-gray-100 bg-white p-3 shadow-sm lg:sticky lg:top-28">
          <div className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-white">
            <p className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-indigo-100">
              <FaHeadset /> Support desk
            </p>
            <p className="truncate font-semibold">{me?.displayName ?? user.fullName}</p>
            <p className="mt-1 text-xs text-indigo-100">
              {counts.queue} waiting · {counts.mine} with me
            </p>
          </div>
          {me ? (
            <AvailabilityControl key={me.maxConcurrentChats} me={me} onChange={(a) => {
              setMe(a);
              refresh();
            }} />
          ) : (
            user.role === "ADMIN" && <p className="px-1 text-xs text-gray-500">You&apos;re viewing the desk as an admin.</p>
          )}
          <nav className="space-y-1" aria-label="Support desk menu">
            {menu.map((m) => {
              const active = m.exact ? pathname === m.href : pathname.startsWith(m.href);
              return (
                <Link
                  key={m.href}
                  href={m.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    active ? "bg-indigo-50 text-indigo-700" : "text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  <span className={`w-4 ${active ? "text-indigo-600" : "text-gray-400"}`}>{m.icon}</span>
                  <span className="flex-1">{m.label}</span>
                  {m.badge ? <span className="rounded-full bg-red-500 px-1.5 text-xs font-bold text-white">{m.badge}</span> : null}
                </Link>
              );
            })}
            <button onClick={signOut} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-100">
              <span className="w-4 text-gray-400">
                <FaRightFromBracket />
              </span>
              Logout
            </button>
          </nav>
        </aside>
        <div className="min-w-0">
          {me && me.availability !== "ONLINE" && (
            <p className="mb-4 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
              You&apos;re <b>{me.availability.toLowerCase()}</b> - new chats won&apos;t be assigned to you. Go online to start receiving chats from the queue.
            </p>
          )}
          {children}
        </div>
      </div>
    </Ctx.Provider>
  );
}
