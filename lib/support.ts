export type ConversationStatus = "BOT" | "WAITING_FOR_AGENT" | "ASSIGNED" | "RESOLVED" | "CLOSED";
export type SupportCategory = "ORDER_ISSUE" | "DELIVERY" | "PAYMENT_REFUND" | "ACCOUNT" | "PARTNER_SUPPORT" | "FEEDBACK" | "OTHER";

export interface Participant {
  id?: string;
  userId?: string;
  name?: string;
  fullName?: string;
  role?: string;
  email?: string;
  phone?: string;
}

export interface SupportConversation {
  id: string;
  status: ConversationStatus;
  category: SupportCategory;
  channel: "WEB" | "ANDROID" | "IOS";
  subject?: string | null;
  orderType?: "GROCERY" | "FOOD" | null;
  orderId?: string | null;
  orderNumber?: string | null;
  requester?: Participant | null;
  agent?: Participant | null;
  unreadCount: number;
  /** Highest of my message ids the other side has read (read receipt) */
  otherSideLastReadMessageId?: number | null;
  lastMessageId?: number | null;
  lastMessageAt?: string | null;
  lastMessagePreview?: string | null;
  handoffRequestedAt?: string | null;
  assignedAt?: string | null;
  resolvedAt?: string | null;
  closedAt?: string | null;
  closedBy?: "REQUESTER" | "AGENT" | "SYSTEM" | null;
  rating?: number | null;
  ratingComment?: string | null;
  canRate: boolean;
  createdAt: string;
}

export interface QuickReply {
  label: string;
  payload: string;
}

export interface SupportMessage {
  id: number;
  conversationId: string;
  senderType: "USER" | "BOT" | "AGENT" | "SYSTEM";
  senderId?: string | null;
  senderName?: string | null;
  body?: string | null;
  attachment?: { fileId: string; url?: string | null; contentType?: string; sizeBytes?: number; filename?: string } | null;
  quickReplies?: QuickReply[] | null;
  clientMessageId?: string | null;
  createdAt: string;
  /** Client only: sent optimistically, waiting for the server */
  pending?: boolean;
  /** Client only: sending failed */
  failed?: boolean;
}

export interface ConversationDetail {
  conversation: SupportConversation;
  messages: SupportMessage[];
}

export const SUPPORT_API = "/v1/support/conversations";

export const CATEGORIES: { value: SupportCategory; label: string; icon: string }[] = [
  { value: "ORDER_ISSUE", label: "Problem with an order", icon: "📦" },
  { value: "DELIVERY", label: "Delivery", icon: "🛵" },
  { value: "PAYMENT_REFUND", label: "Payment / refund", icon: "💳" },
  { value: "ACCOUNT", label: "My account", icon: "👤" },
  { value: "PARTNER_SUPPORT", label: "Partner support", icon: "🤝" },
  { value: "FEEDBACK", label: "Feedback", icon: "💬" },
  { value: "OTHER", label: "Something else", icon: "❓" },
];

export const STATUS_LABEL: Record<ConversationStatus, string> = {
  BOT: "Assistant",
  WAITING_FOR_AGENT: "Waiting for an agent",
  ASSIGNED: "With an agent",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};

/** Merges messages by id (server copies replace optimistic ones with the same clientMessageId). */
export function mergeMessages(current: SupportMessage[], incoming: SupportMessage[]): SupportMessage[] {
  const byClientId = new Set(incoming.map((m) => m.clientMessageId).filter(Boolean));
  const map = new Map<number, SupportMessage>();
  for (const m of current) {
    if (m.pending && m.clientMessageId && byClientId.has(m.clientMessageId)) continue;
    map.set(m.id, m);
  }
  for (const m of incoming) map.set(m.id, m);
  return [...map.values()].sort((a, b) => a.id - b.id);
}

export const participantName = (p?: Participant | null) => p?.name ?? p?.fullName ?? "Support agent";

export const AGENT_API = "/v1/support/agent";

export type AgentAvailability = "ONLINE" | "AWAY" | "OFFLINE";

export interface SupportAgent {
  userId: string;
  displayName: string;
  availability: AgentAvailability;
  maxConcurrentChats: number;
  activeChats: number;
  lastSeenAt?: string | null;
  lastAssignedAt?: string | null;
}

export type AgentScope = "MINE" | "QUEUE" | "ALL";

/** Agent-side canned replies; {name} and {order} are filled in from the open conversation. */
export const CANNED_REPLIES: { label: string; text: string }[] = [
  { label: "Greeting", text: "Hi {name}, thanks for reaching out! I'm looking into this for you right now." },
  { label: "Checking order", text: "Let me check the latest status of order {order} with the store and the delivery partner. Please give me a minute." },
  { label: "Delay apology", text: "I'm sorry your order {order} is running late. The delivery partner is on the way and I'll keep an eye on it until it reaches you." },
  { label: "Refund initiated", text: "I've initiated the refund for order {order}. It will reach your original payment method in 5-7 business days." },
  { label: "Missing item", text: "Sorry about the missing item. Could you share a photo of the items you received? I'll arrange a refund or replacement right away." },
  { label: "Need details", text: "Could you share a few more details (and a photo if possible) so I can resolve this faster?" },
  { label: "Anything else?", text: "Is there anything else I can help you with today?" },
  { label: "Closing", text: "Glad I could help, {name}! I'll mark this chat as resolved - just reply here if you need anything else." },
];
