"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { FaArrowLeft, FaHeadset, FaPaperclip, FaPaperPlane, FaRobot, FaStar, FaXmark } from "react-icons/fa6";
import { ApiError, apiUpload, api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { StoredFile } from "@/lib/registration";
import {
  mergeMessages,
  participantName,
  STATUS_LABEL,
  SUPPORT_API,
  type ConversationDetail,
  type SupportConversation,
  type SupportMessage,
} from "@/lib/support";
import { useSupport } from "@/store/support";
import { Spinner } from "../Spinner";

/** Polling interval while the chat is open (the API documents afterId polling as a WebSocket alternative). */
const POLL_MS = 4000;
const ATTACHMENT_TYPES = "application/pdf,image/jpeg,image/png,image/webp";
const MAX_ATTACHMENT = 10 * 1024 * 1024;

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

function Bubble({ m, mine, seen }: { m: SupportMessage; mine: boolean; seen: boolean }) {
  if (m.senderType === "SYSTEM") {
    return <p className="mx-auto max-w-[85%] rounded-full bg-gray-100 px-3 py-1 text-center text-xs text-gray-600">{m.body}</p>;
  }
  const isImage = m.attachment?.contentType?.startsWith("image/");
  return (
    <div className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
      {!mine && (
        <span className="mb-0.5 flex items-center gap-1 text-[11px] font-medium text-gray-500">
          {m.senderType === "BOT" ? <FaRobot className="h-3 w-3" /> : <FaHeadset className="h-3 w-3" />}
          {m.senderName ?? (m.senderType === "BOT" ? "Assistant" : "Support")}
        </span>
      )}
      <div
        className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${
          mine ? "rounded-br-sm bg-blue-600 text-white" : m.senderType === "BOT" ? "rounded-bl-sm bg-gray-100 text-gray-900" : "rounded-bl-sm bg-indigo-50 text-gray-900"
        } ${m.failed ? "opacity-60 ring-2 ring-red-400" : ""}`}
      >
        {m.attachment &&
          (isImage && m.attachment.url ? (
            <a href={m.attachment.url} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element -- signed attachment URL */}
              <img src={m.attachment.url} alt={m.attachment.filename ?? "attachment"} className="mb-1 max-h-48 rounded-lg" />
            </a>
          ) : (
            <a href={m.attachment.url ?? undefined} target="_blank" rel="noreferrer" className={`mb-1 block underline ${mine ? "text-white" : "text-blue-700"}`}>
              📎 {m.attachment.filename ?? "Attachment"}
            </a>
          ))}
        {m.body}
      </div>
      <span className="mt-0.5 text-[10px] text-gray-400">
        {m.failed ? "Not sent" : m.pending ? "Sending…" : time(m.createdAt)}
        {mine && seen && !m.pending && " · Seen"}
      </span>
    </div>
  );
}

function Rating({ conversation, onRated }: { conversation: SupportConversation; onRated: (c: SupportConversation) => void }) {
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  if (conversation.rating) {
    return (
      <p className="text-center text-sm text-gray-600">
        You rated this chat {"★".repeat(conversation.rating)}
        {"☆".repeat(5 - conversation.rating)}. Thank you!
      </p>
    );
  }
  if (!conversation.canRate) return null;

  const submit = async () => {
    if (!stars) return;
    setBusy(true);
    try {
      onRated(
        await api<SupportConversation>(`${SUPPORT_API}/${conversation.id}/rating`, {
          method: "POST",
          body: { rating: stars, comment: comment.trim() || undefined },
        }),
      );
      toast.success("Thanks for your feedback!");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 rounded-xl bg-yellow-50 p-3 text-sm">
      <p className="font-semibold text-gray-900">How was your support experience?</p>
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setStars(n)} className="p-0.5">
            <FaStar className={`h-6 w-6 ${n <= stars ? "text-yellow-400" : "text-gray-300"}`} />
          </button>
        ))}
      </div>
      {stars > 0 && (
        <>
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} rows={2} placeholder="Anything to add? (optional)" className="input h-auto py-2" />
          <button onClick={submit} disabled={busy} className="btn-primary h-9 text-sm">
            {busy && <Spinner className="h-4 w-4" />} Send rating
          </button>
        </>
      )}
    </div>
  );
}

export default function ConversationView({ conversationId }: { conversationId: string }) {
  const showList = useSupport((s) => s.showList);
  const [conversation, setConversation] = useState<SupportConversation | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [olderDone, setOlderDone] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const lastRead = useRef(0);
  const stickToBottom = useRef(true);

  const apply = useCallback((detail: ConversationDetail) => {
    setConversation(detail.conversation);
    setMessages((cur) => mergeMessages(cur, detail.messages ?? []));
  }, []);

  // Initial load + polling (stops once the chat is closed).
  const closed = conversation?.status === "CLOSED";
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const detail = await api<ConversationDetail>(`${SUPPORT_API}/${conversationId}`, { query: { limit: 30 } });
        if (cancelled) return;
        apply(detail);
        setError(null);
        if (detail.conversation.status === "CLOSED") return;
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

  // Read receipt for the newest message from the other side.
  useEffect(() => {
    const newest = [...messages].reverse().find((m) => m.senderType !== "USER" && !m.pending);
    if (!newest || newest.id <= lastRead.current) return;
    lastRead.current = newest.id;
    api(`${SUPPORT_API}/${conversationId}/read`, { method: "POST", body: { lastReadMessageId: newest.id } }).catch(() => undefined);
  }, [messages, conversationId]);

  // Keep the view pinned to the newest message unless the user scrolled up.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const loadOlder = async () => {
    const first = messages.find((m) => !m.pending);
    if (!first) return;
    const el = scroller.current;
    const before = el?.scrollHeight ?? 0;
    try {
      const older = await api<SupportMessage[]>(`${SUPPORT_API}/${conversationId}/messages`, { query: { beforeId: first.id, limit: 30 } });
      if (older.length < 30) setOlderDone(true);
      stickToBottom.current = false;
      setMessages((cur) => mergeMessages(cur, older));
      requestAnimationFrame(() => {
        if (el) el.scrollTop = el.scrollHeight - before;
      });
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const send = async (payload: { body?: string; quickReplyPayload?: string; attachmentFileId?: string; label?: string }) => {
    const clientMessageId = crypto.randomUUID();
    const optimistic: SupportMessage = {
      id: Number.MAX_SAFE_INTEGER - messages.length,
      conversationId,
      senderType: "USER",
      body: payload.body ?? payload.label ?? (payload.attachmentFileId ? "📎 Attachment" : ""),
      clientMessageId,
      createdAt: new Date().toISOString(),
      pending: true,
    };
    stickToBottom.current = true;
    setMessages((cur) => [...cur, optimistic]);
    setSending(true);
    try {
      // The response contains my message followed by any chatbot reply.
      apply(
        await api<ConversationDetail>(`${SUPPORT_API}/${conversationId}/messages`, {
          method: "POST",
          body: { body: payload.body, quickReplyPayload: payload.quickReplyPayload, attachmentFileId: payload.attachmentFileId, clientMessageId },
        }),
      );
    } catch (e) {
      setMessages((cur) => cur.map((m) => (m.clientMessageId === clientMessageId ? { ...m, pending: false, failed: true } : m)));
      toast.error(e instanceof ApiError && e.code === "SUPPORT_CONVERSATION_CLOSED" ? "This chat is closed - start a new one." : errorMessage(e));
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
    if (file.size > MAX_ATTACHMENT || !ATTACHMENT_TYPES.split(",").includes(file.type)) {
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

  const action = async (name: "escalate" | "close") => {
    if (name === "close" && !window.confirm("Close this chat?")) return;
    setBusy(name);
    try {
      const res = await api<ConversationDetail | SupportConversation>(`${SUPPORT_API}/${conversationId}/${name}`, { method: "POST" });
      if ("conversation" in res) apply(res);
      else setConversation(res);
      if (name === "escalate") toast.success("We're connecting you to an agent");
    } catch (e) {
      toast.error(
        e instanceof ApiError && e.code === "SUPPORT_CONVERSATION_STATE_CONFLICT" ? "This can't be done for the chat right now." : errorMessage(e),
      );
    } finally {
      setBusy(null);
    }
  };

  if (error && !conversation) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm">
        <p className="text-red-700">{error}</p>
        <button onClick={showList} className="btn-outline h-9 text-sm">
          Back to chats
        </button>
      </div>
    );
  }
  if (!conversation) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner className="h-6 w-6 text-blue-600" />
      </div>
    );
  }

  const status = conversation.status;
  const ended = status === "CLOSED";
  const seenUpTo = conversation.otherSideLastReadMessageId ?? 0;
  const lastBot = [...messages].reverse().find((m) => m.senderType !== "USER");
  const quickReplies = !ended && lastBot?.senderType === "BOT" && lastBot === messages[messages.length - 1] ? (lastBot.quickReplies ?? []) : [];

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-gray-100 px-3 py-2">
        <button onClick={showList} aria-label="Back to chats" className="rounded p-2 text-gray-500 hover:bg-gray-100">
          <FaArrowLeft />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-gray-900">
            {status === "ASSIGNED" ? participantName(conversation.agent) : conversation.subject || (conversation.orderNumber ? `Order #${conversation.orderNumber}` : "Support")}
          </p>
          <p className="flex items-center gap-1.5 text-xs text-gray-500">
            <span
              className={`h-2 w-2 rounded-full ${
                status === "ASSIGNED" ? "bg-green-500" : status === "WAITING_FOR_AGENT" ? "animate-pulse bg-amber-400" : status === "BOT" ? "bg-blue-500" : "bg-gray-300"
              }`}
            />
            {STATUS_LABEL[status]}
            {conversation.orderNumber && status === "ASSIGNED" && ` · #${conversation.orderNumber}`}
          </p>
        </div>
        {status === "BOT" && (
          <button onClick={() => action("escalate")} disabled={!!busy} className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100">
            {busy === "escalate" ? <Spinner className="h-3 w-3" /> : <FaHeadset className="mr-1 inline" />} Talk to a human
          </button>
        )}
        {!ended && (
          <button onClick={() => action("close")} disabled={!!busy} aria-label="Close chat" title="Close chat" className="rounded p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
            <FaXmark />
          </button>
        )}
      </div>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}
        className="flex-1 space-y-3 overflow-y-auto px-3 py-3"
        aria-live="polite"
      >
        {!olderDone && messages.length >= 30 && (
          <button onClick={loadOlder} className="mx-auto block text-xs text-blue-600 hover:underline">
            Load earlier messages
          </button>
        )}
        {messages.map((m) => (
          <Bubble key={m.clientMessageId ?? m.id} m={m} mine={m.senderType === "USER"} seen={m.id <= seenUpTo} />
        ))}
        {status === "WAITING_FOR_AGENT" && (
          <p className="text-center text-xs text-amber-700">All agents are busy - you&apos;re in the queue. You can keep typing; an agent will see everything.</p>
        )}
        {(status === "RESOLVED" || status === "CLOSED") && (
          <div className="space-y-2 pt-2">
            <p className="text-center text-xs text-gray-500">
              {status === "RESOLVED" ? "Marked resolved" : "Chat closed"} {formatDateTime(conversation.resolvedAt ?? conversation.closedAt)}
              {status === "RESOLVED" && " - reply to reopen it."}
            </p>
            <Rating conversation={conversation} onRated={setConversation} />
          </div>
        )}
      </div>

      {quickReplies.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-t border-gray-100 px-3 py-2">
          {quickReplies.map((q) => (
            <button
              key={q.payload}
              onClick={() => send({ quickReplyPayload: q.payload, label: q.label })}
              disabled={sending}
              className="rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
            >
              {q.label}
            </button>
          ))}
        </div>
      )}

      {ended ? (
        <div className="border-t border-gray-100 p-3 text-center">
          <button onClick={() => useSupport.getState().startNew()} className="btn-primary h-9 text-sm">
            Start a new chat
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex items-end gap-2 border-t border-gray-100 p-2">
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
            rows={1}
            placeholder={status === "BOT" ? "Ask the assistant…" : "Type a message…"}
            aria-label="Message"
            className="max-h-28 min-h-10 flex-1 resize-none rounded-2xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
          />
          <button disabled={!text.trim() || sending} aria-label="Send" className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white disabled:opacity-40">
            <FaPaperPlane className="h-4 w-4" />
          </button>
        </form>
      )}
    </div>
  );
}
