"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { FaChevronRight, FaComments, FaPlus, FaXmark } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { CATEGORIES, STATUS_LABEL, SUPPORT_API, type SupportConversation } from "@/lib/support";
import type { PageResponse } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { useSupport } from "@/store/support";
import { Spinner } from "../Spinner";
import ConversationView from "./ConversationView";
import NewChat from "./NewChat";

/** Background check for unread agent / bot replies while the widget is closed. */
const UNREAD_POLL_MS = 30000;

function ChatList() {
  const { openChat, startNew } = useSupport();
  const [chats, setChats] = useState<SupportConversation[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<PageResponse<SupportConversation>>(SUPPORT_API, { query: { size: 20 } })
      .then((p) => setChats(p.content))
      .catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <p className="p-4 text-sm text-red-700">{error}</p>;
  if (!chats) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner className="h-6 w-6 text-blue-600" />
      </div>
    );
  }

  const active = chats.filter((c) => c.status !== "CLOSED");
  const past = chats.filter((c) => c.status === "CLOSED");

  const row = (c: SupportConversation) => (
    <li key={c.id}>
      <button onClick={() => openChat(c.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-gray-50">
        <span className="text-xl" aria-hidden>
          {CATEGORIES.find((x) => x.value === c.category)?.icon ?? "💬"}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold text-gray-900">{c.subject || (c.orderNumber ? `Order #${c.orderNumber}` : "Support chat")}</span>
            {c.unreadCount > 0 && <span className="rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">{c.unreadCount}</span>}
          </span>
          <span className="block truncate text-xs text-gray-500">{c.lastMessagePreview ?? STATUS_LABEL[c.status]}</span>
          <span className="block text-[10px] text-gray-400">
            {STATUS_LABEL[c.status]} · {formatDateTime(c.lastMessageAt ?? c.createdAt)}
          </span>
        </span>
        <FaChevronRight className="h-3 w-3 text-gray-300" />
      </button>
    </li>
  );

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto">
        {chats.length === 0 ? (
          <div className="space-y-2 p-6 text-center text-sm text-gray-500">
            <p className="text-4xl">👋</p>
            <p>Hi! Ask us anything about your orders, payments or account.</p>
          </div>
        ) : (
          <>
            {active.length > 0 && <ul className="divide-y divide-gray-100">{active.map(row)}</ul>}
            {past.length > 0 && (
              <>
                <p className="bg-gray-50 px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-gray-400">Closed</p>
                <ul className="divide-y divide-gray-100 opacity-70">{past.map(row)}</ul>
              </>
            )}
          </>
        )}
      </div>
      <div className="border-t border-gray-100 p-3">
        <button onClick={() => startNew()} className="btn-primary h-10 w-full text-sm">
          <FaPlus /> New chat
        </button>
      </div>
    </div>
  );
}

/** Floating help launcher + chat panel, available on every page. */
export default function SupportWidget() {
  const { status, user } = useAuth();
  const pathname = usePathname();
  const { open, view, unread, setOpen, setUnread } = useSupport();
  const signedIn = status === "authenticated";
  // Admins and agents answer chats (agent desk); they don't open requester chats here.
  const staff = user?.role === "ADMIN" || user?.role === "SUPPORT_AGENT";

  // Unread count across active chats while the panel is closed.
  useEffect(() => {
    if (!signedIn || staff || open) return;
    let cancelled = false;
    const check = () =>
      api<PageResponse<SupportConversation>>(SUPPORT_API, { query: { activeOnly: true, size: 20 } })
        .then((p) => {
          if (!cancelled) setUnread(p.content.reduce((n, c) => n + (c.unreadCount ?? 0), 0));
        })
        .catch(() => undefined);
    void check();
    const timer = setInterval(() => void check(), UNREAD_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [signedIn, staff, open, setUnread]);

  if (status === "loading" || staff) return null;

  const toggle = () => {
    if (!open) setUnread(0);
    setOpen(!open);
  };

  return (
    <>
      {open && (
        <section
          role="dialog"
          aria-label="Help chat"
          className="fixed inset-x-2 bottom-20 z-50 flex h-[70vh] max-h-[620px] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl sm:inset-x-auto sm:right-5 sm:w-[380px]"
        >
          <header className="flex items-center justify-between bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-white">
            <div>
              <p className="font-bold">Help &amp; support</p>
              <p className="text-xs text-blue-100">Instant answers, 24×7</p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Minimise chat" className="rounded p-1 hover:bg-white/20">
              <FaXmark />
            </button>
          </header>
          <div className="min-h-0 flex-1">
            {!signedIn ? (
              <div className="space-y-3 p-6 text-center text-sm text-gray-600">
                <p className="text-4xl">💬</p>
                <p>Sign in to chat with our assistant and support team about your orders.</p>
                <Link href={`/login?next=${encodeURIComponent(pathname)}`} onClick={() => setOpen(false)} className="btn-primary h-10 text-sm">
                  Sign in
                </Link>
              </div>
            ) : view.name === "chat" ? (
              <ConversationView key={view.conversationId} conversationId={view.conversationId} />
            ) : view.name === "new" ? (
              <NewChat order={view.order} />
            ) : (
              <ChatList />
            )}
          </div>
        </section>
      )}
      <button
        onClick={toggle}
        aria-label={open ? "Close help chat" : "Open help chat"}
        aria-expanded={open}
        className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-xl transition hover:scale-105"
      >
        {open ? <FaXmark className="h-5 w-5" /> : <FaComments className="h-6 w-6" />}
        {!open && unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-red-500 px-1 text-xs font-bold">{unread}</span>
        )}
      </button>
    </>
  );
}
