"use client";

import { create } from "zustand";

export interface OrderRef {
  orderType: "GROCERY" | "FOOD";
  orderId: string;
  orderNumber?: string;
}

type View = { name: "list" } | { name: "new"; order?: OrderRef } | { name: "chat"; conversationId: string };

interface SupportState {
  open: boolean;
  view: View;
  unread: number;
  setOpen: (open: boolean) => void;
  showList: () => void;
  /** Opens the widget on the "new chat" form, optionally about an order. */
  startNew: (order?: OrderRef) => void;
  openChat: (conversationId: string) => void;
  setUnread: (n: number) => void;
}

export const useSupport = create<SupportState>((set) => ({
  open: false,
  view: { name: "list" },
  unread: 0,
  setOpen: (open) => set({ open }),
  showList: () => set({ view: { name: "list" } }),
  startNew: (order) => set({ open: true, view: { name: "new", order } }),
  openChat: (conversationId) => set({ open: true, view: { name: "chat", conversationId } }),
  setUnread: (unread) => set({ unread }),
}));
