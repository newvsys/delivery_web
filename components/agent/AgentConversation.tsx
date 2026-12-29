"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { FaArrowLeft, FaArrowRightArrowLeft, FaCheck, FaComments, FaEnvelope, FaHandPointer, FaPaperclip, FaPaperPlane, FaPhone, FaRobot, FaRotateLeft, FaXmark } from "react-icons/fa6";
import { ApiError, apiUpload, api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { StoredFile } from "@/lib/registration";
import { humanize } from "@/lib/registration";
import {
  AGENT_API,
  CANNED_REPLIES,
  CATEGORIES,
  mergeMessages,
  participantName,
  STATUS_LABEL,
  type ConversationDetail,
  type SupportAgent,
  type SupportConversation,
  type SupportMessage,
} from "@/lib/support";
import { useAuth } from "@/store/auth";
import { Spinner } from "../Spinner";

const POLL_MS = 4000;
const ATTACHMENT_TYPES = "application/pdf,image/jpeg,image/png,image/webp";
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

function Message({ m, seen }: { m: SupportMessage; seen: boolean }) {
  if (m.senderType === "SYSTEM") {
    return <p className="mx-auto max-w-[80%] rounded-full bg-gray-100 px-3 py-1 text-center text-xs text-gray-600">{m.body}</p>;
  }
  // Agent view: the customer is on the left, our side (agents + bot) on the right.
  const ours = m.senderType !== "USER";
  const isImage = m.attachment?.contentType?.startsWith("image/");
  return (
    <div className={`flex flex-col ${ours ? "items-end" : "items-start"}`}>
      <span className="mb-0.5 flex items-center gap-1 text-[11px] font-medium text-gray-500">
        {m.senderType === "BOT" && <FaRobot className="h-3 w-3" />}
        {m.senderName ?? (m.senderType === "BOT" ? "Assistant" : m.senderType === "USER" ? "Customer" : "Agent")}
      </span>
      <div
        className={`max-w-[75%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${
          m.senderType === "USER"
            ? "rounded-bl-sm bg-gray-100 text-gray-900"
            : m.senderType === "BOT"
              ? "rounded-br-sm border border-dashed border-gray-300 bg-white text-gray-700"
              : "rounded-br-sm bg-indigo-600 text-white"
        } ${m.failed ? "opacity-60 ring-2 ring-red-400" : ""}`}
      >
        {m.attachment &&
          (isImage && m.attachment.url ? (
            <a href={m.attachment.url} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element -- signed attachment URL */}
              <img src={m.attachment.url} alt={m.attachment.filename ?? "attachment"} className="mb-1 max-h-56 rounded-lg" />
            </a>
          ) : (
            <a href={m.attachment.url ?? undefined} target="_blank" rel="noreferrer" className="mb-1 block underline">
              📎 {m.attachment.filename ?? "Attachment"}
            </a>
          ))}
        {m.body}
        {m.quickReplies?.length ? <span className="mt-1 block text-[11px] opacity-70">Offered: {m.quickReplies.map((q) => q.label).join(" · ")}</span> : null}
      </div>
      <span className="mt-0.5 text-[10px] text-gray-400">
        {m.failed ? "Not sent" : m.pending ? "Sending…" : time(m.createdAt)}
        {m.senderType === "AGENT" && seen && !m.pending && " · Seen"}
      </span>
    </div>
  );
}

function TransferDialog({ conversationId, onDone, onCancel }: { conversationId: string; onDone: (c: SupportConversation) => void; onCancel: () => void }) {
  const myId = useAuth((s) => s.user?.id);
  const [agents, setAgents] = useState<SupportAgent[] | null>(null);
  const [target, setTarget] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<SupportAgent[]>(`${AGENT_API}/agents`)
      .then((list) => setAgents(list.filter((a) => a.userId !== myId)))
      .catch((e) => {
        toast.error(errorMessage(e));
        setAgents([]);
      });
  }, [myId]);

  const submit = async () => {
    if (!target) return;
    setBusy(true);
    try {
      onDone(await api<SupportConversation>(`${AGENT_API}/conversations/${conversationId}/transfer`, { method: "POST", body: { agentUserId: target, note: note.trim() || undefined } }));
      toast.success("Chat transferred");
    } catch (e) {
      toast.error(e instanceof ApiError && e.code === "SUPPORT_AGENT_UNAVAILABLE" ? "That agent is not online or has no free slot." : errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 border-b border-gray-100 bg-indigo-50 p-3 text-sm">
      <p className="font-semibold text-gray-900">Transfer to another agent</p>
      {!agents ? (
        <Spinner className="h-4 w-4 text-indigo-600" />
      ) : agents.length === 0 ? (
        <p className="text-gray-600">No other agents.</p>
      ) : (
        <ul className="max-h-40 space-y-1 overflow-y-auto">
          {agents.map((a) => {
            const free = a.availability === "ONLINE" && a.activeChats < a.maxConcurrentChats;
            return (
              <li key={a.userId}>
                <label className={`flex items-center gap-2 rounded-lg bg-white px-2 py-1.5 ${free ? "" : "opacity-50"}`}>
                  <input type="radio" name="transfer" value={a.userId} disabled={!free} checked={target === a.userId} onChange={() => setTarget(a.userId)} className="accent-indigo-600" />
                  <span className={`h-2 w-2 rounded-full ${a.availability === "ONLINE" ? "bg-green-500" : a.availability === "AWAY" ? "bg-amber-400" : "bg-gray-300"}`} />
                  <span className="flex-1">{a.displayName}</span>
                  <span className="text-xs text-gray-500">
                    {a.activeChats}/{a.maxConcurrentChats} chats
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Note for the next agent (optional)" className="input h-9" />
      <div className="flex gap-2">
        <button onClick={submit} disabled={!target || busy} className="btn-primary h-9 bg-indigo-600 text-sm hover:bg-indigo-700">
          {busy && <Spinner className="h-4 w-4" />} Transfer
        </button>
        <button onClick={onCancel} className="btn-outline h-9 text-sm">
          Cancel
        </button>
      </div>
    </div>
  );
}

export default function AgentConversation({
  conversationId,
  onBack,
  onChanged,
}: {
  conversationId: string;
  onBack: () => void;
  /** Called after an action that moves the chat between lists (claim, resolve, transfer, ...). */
  onChanged: () => void;
}) {
  const myId = useAuth((s) => s.user?.id);
  const isAdmin = useAuth((s) => s.user?.role === "ADMIN");
  const [conversation, setConversation] = useState<SupportConversation | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [transferring, setTransferring] = useState(false);
  const [showCanned, setShowCanned] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastRead = useRef(0);

  const apply = useCallback((d: ConversationDetail) => {
    setConversation(d.conversation);
    setMessages((cur) => mergeMessages(cur, d.messages ?? []));
  }, []);

  const closed = conversation?.status === "CLOSED";
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const d = await api<ConversationDetail>(`${AGENT_API}/conversations/${conversationId}`, { query: { limit: 50 } });
        if (cancelled) return;
        apply(d);
        setError(null);
        if (d.conversation.status === "CLOSED") return;
      } catch (e) {
        if (!cancelled) setError(errorMessage(e));
      }
      if (!cancelled) timer = setTimeout(poll, POLL_MS);
    };
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [conversationId, apply, closed]);

  // Read receipt for the customer's newest message, only when the chat is assigned to me.
  const mine = conversation?.status === "ASSIGNED" && conversation.agent?.userId === myId;
  useEffect(() => {
    if (!mine) return;
    const newest = [...messages].reverse().find((m) => m.senderType === "USER" && !m.pending);
    if (!newest || newest.id <= lastRead.current) return;
    lastRead.current = newest.id;
    api(`${AGENT_API}/conversations/${conversationId}/read`, { method: "POST", body: { lastReadMessageId: newest.id } }).catch(() => undefined);
  }, [messages, conversationId, mine]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const send = async (payload: { body?: string; attachmentFileId?: string }) => {
    const clientMessageId = crypto.randomUUID();
    stick.current = true;
    setMessages((cur) => [
      ...cur,
      {
        id: Number.MAX_SAFE_INTEGER - cur.length,
        conversationId,
        senderType: "AGENT",
        senderName: "You",
        body: payload.body ?? "📎 Attachment",
        clientMessageId,
        createdAt: new Date().toISOString(),
        pending: true,
      },
    ]);
    setSending(true);
    try {
      // Replying claims an unassigned conversation automatically.
      apply(await api<ConversationDetail>(`${AGENT_API}/conversations/${conversationId}/messages`, { method: "POST", body: { ...payload, clientMessageId } }));
      onChanged();
    } catch (e) {
      setMessages((cur) => cur.map((m) => (m.clientMessageId === clientMessageId ? { ...m, pending: false, failed: true } : m)));
      toast.error(
        e instanceof ApiError && e.code === "SUPPORT_CONVERSATION_ALREADY_ASSIGNED" ? "Another agent is handling this chat." : errorMessage(e),
      );
    } finally {
      setSending(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setText("");
    void send({ body });
  };

  const attach = async (file?: File) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024 || !ATTACHMENT_TYPES.split(",").includes(file.type)) {
      toast.error("Attach a PDF, JPEG, PNG or WEBP file up to 10 MB.");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const stored = await apiUpload<StoredFile>("/v1/uploads", form, { purpose: "CHAT_ATTACHMENT" });
      await send({ attachmentFileId: stored.fileId, body: text.trim() || undefined });
      setText("");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const act = async (name: "claim" | "release" | "resolve" | "close", confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(name);
    try {
      setConversation(await api<SupportConversation>(`${AGENT_API}/conversations/${conversationId}/${name}`, { method: "POST" }));
      toast.success({ claim: "Chat claimed", release: "Back in the queue", resolve: "Marked resolved", close: "Chat closed" }[name]);
      onChanged();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "";
      toast.error(
        code === "SUPPORT_CONVERSATION_ALREADY_ASSIGNED"
          ? "Another agent already took this chat."
          : code === "SUPPORT_CONVERSATION_STATE_CONFLICT"
            ? "Not possible in the chat's current state."
            : errorMessage(e),
      );
    } finally {
      setBusy(null);
    }
  };

  const fillCanned = (template: string) => {
    const name = participantName(conversation?.requester).split(" ")[0];
    const order = conversation?.orderNumber ? `#${conversation.orderNumber}` : "your order";
    setText((t) => (t ? `${t} ` : "") + template.replaceAll("{name}", name).replaceAll("{order}", order));
    setShowCanned(false);
  };

  if (error && !conversation) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-sm">
        <p className="text-red-700">{error}</p>
        <button onClick={onBack} className="btn-outline h-9 text-sm">
          Back
        </button>
      </div>
    );
  }
  if (!conversation) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner className="h-6 w-6 text-indigo-600" />
      </div>
    );
  }

  const c = conversation;
  const r = c.requester;
  const assignedToOther = c.status === "ASSIGNED" && c.agent?.userId && c.agent.userId !== myId;
  const canClaim = c.status === "WAITING_FOR_AGENT" || c.status === "BOT" || (c.status === "RESOLVED" && !c.agent);
  const ended = c.status === "CLOSED";
  const customerSeen = c.otherSideLastReadMessageId ?? 0;
  const orderHref = c.orderId ? `/admin/orders/${c.orderType === "FOOD" ? "food" : "grocery"}/${c.orderId}` : null;

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-2 border-b border-gray-100 px-4 py-3">
        <div className="flex items-start gap-2">
          <button onClick={onBack} aria-label="Back to list" className="rounded p-2 text-gray-500 hover:bg-gray-100 lg:hidden">
            <FaArrowLeft />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-gray-900">
              {participantName(r)} {r?.role && <span className="text-xs font-normal text-gray-500">· {humanize(r.role)}</span>}
            </p>
            <p className="flex flex-wrap gap-x-3 text-xs text-gray-500">
              {r?.phone && (
                <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1 hover:text-indigo-600">
                  <FaPhone className="h-3 w-3" /> {r.phone}
                </a>
              )}
              {r?.email && (
                <a href={`mailto:${r.email}`} className="inline-flex items-center gap-1 hover:text-indigo-600">
                  <FaEnvelope className="h-3 w-3" /> {r.email}
                </a>
              )}
            </p>
          </div>
          <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-700">{STATUS_LABEL[c.status]}</span>
        </div>
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-600">
          <span>
            {CATEGORIES.find((x) => x.value === c.category)?.icon} {CATEGORIES.find((x) => x.value === c.category)?.label}
          </span>
          {c.orderNumber &&
            (orderHref && isAdmin ? (
              <Link href={orderHref} className="font-semibold text-indigo-600 hover:underline">
                {c.orderType === "FOOD" ? "Food" : "Grocery"} order #{c.orderNumber}
              </Link>
            ) : (
              <span className="font-semibold">
                {c.orderType === "FOOD" ? "Food" : "Grocery"} order #{c.orderNumber}
              </span>
            ))}
          <span>Opened {formatDateTime(c.createdAt)}</span>
          {c.agent && <span>Agent: {c.agent.userId === myId ? "you" : participantName(c.agent)}</span>}
          {c.rating ? (
            <span>
              Rated {"★".repeat(c.rating)}
              {c.ratingComment ? ` - "${c.ratingComment}"` : ""}
            </span>
          ) : null}
        </p>
        {!ended && (
          <div className="flex flex-wrap gap-2">
            {canClaim && (
              <button onClick={() => act("claim")} disabled={!!busy} className="btn-primary h-8 bg-indigo-600 px-3 text-xs hover:bg-indigo-700">
                {busy === "claim" ? <Spinner className="h-3 w-3" /> : <FaHandPointer />} {c.status === "BOT" ? "Take over from bot" : "Claim"}
              </button>
            )}
            {mine && (
              <>
                <button onClick={() => act("resolve")} disabled={!!busy} className="btn-outline h-8 px-3 text-xs text-green-700">
                  {busy === "resolve" ? <Spinner className="h-3 w-3" /> : <FaCheck />} Resolve
                </button>
                <button onClick={() => setTransferring((t) => !t)} disabled={!!busy} className="btn-outline h-8 px-3 text-xs">
                  <FaArrowRightArrowLeft /> Transfer
                </button>
                <button onClick={() => act("release", "Put this chat back into the queue for another agent?")} disabled={!!busy} className="btn-outline h-8 px-3 text-xs">
                  {busy === "release" ? <Spinner className="h-3 w-3" /> : <FaRotateLeft />} Release
                </button>
              </>
            )}
            <button
              onClick={() => act("close", "Close this chat for good (spam / duplicate)? The customer will need to start a new chat.")}
              disabled={!!busy}
              className="btn-outline h-8 px-3 text-xs text-red-600"
            >
              <FaXmark /> Close
            </button>
          </div>
        )}
        {assignedToOther && <p className="text-xs text-amber-700">Assigned to {participantName(c.agent)} - you can read along.</p>}
      </div>

      {transferring && (
        <TransferDialog
          conversationId={conversationId}
          onCancel={() => setTransferring(false)}
          onDone={(updated) => {
            setTransferring(false);
            setConversation(updated);
            onChanged();
          }}
        />
      )}

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}
        className="flex-1 space-y-3 overflow-y-auto bg-gray-50/50 px-4 py-3"
        aria-live="polite"
      >
        {messages.length === 0 && <p className="text-center text-sm text-gray-400">No messages yet.</p>}
        {messages.map((m) => (
          <Message key={m.clientMessageId ?? m.id} m={m} seen={m.id <= customerSeen} />
        ))}
      </div>

      {ended ? (
        <p className="border-t border-gray-100 p-3 text-center text-sm text-gray-500">This chat is closed.</p>
      ) : assignedToOther ? null : (
        <div className="border-t border-gray-100">
          {showCanned && (
            <div className="flex flex-wrap gap-1.5 border-b border-gray-100 p-2">
              {CANNED_REPLIES.map((cr) => (
                <button key={cr.label} onClick={() => fillCanned(cr.text)} title={cr.text} className="rounded-full border border-indigo-200 bg-white px-2.5 py-1 text-xs text-indigo-700 hover:bg-indigo-50">
                  {cr.label}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={submit} className="flex items-end gap-2 p-2">
            <button type="button" onClick={() => setShowCanned((s) => !s)} aria-label="Canned replies" title="Canned replies" className={`rounded p-2 ${showCanned ? "bg-indigo-100 text-indigo-700" : "text-gray-500 hover:bg-gray-100"}`}>
              <FaComments />
            </button>
            <label className="cursor-pointer rounded p-2 text-gray-500 hover:bg-gray-100" title="Attach a photo or PDF">
              {uploading ? <Spinner className="h-4 w-4" /> : <FaPaperclip />}
              <input type="file" accept={ATTACHMENT_TYPES} className="sr-only" aria-label="Attach file" onChange={(e) => void attach(e.target.files?.[0])} disabled={uploading} />
            </label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit(e);
                }
              }}
              maxLength={4000}
              rows={2}
              placeholder={canClaim ? "Reply to claim this chat…" : "Type a reply… (Enter to send, Shift+Enter for a new line)"}
              aria-label="Reply"
              className="max-h-40 min-h-12 flex-1 resize-y rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <button disabled={!text.trim() || sending} aria-label="Send reply" className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-600 text-white disabled:opacity-40">
              <FaPaperPlane className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
