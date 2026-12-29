"use client";

import { create } from "zustand";
import { api } from "@/lib/api";
import { EMPTY_CART, normalizeCart } from "@/lib/cart";
import { KIND } from "@/lib/orders";
import type { Cart, OrderKind } from "@/lib/types";

export interface CartState {
  cart: Cart;
  loaded: boolean;
  /** lineId / productId currently being updated, for per-button spinners */
  pending: string | null;
  load: () => Promise<void>;
  /** Grocery: productId. Food: menuItemId (+ optional variantId, default portion when omitted). */
  add: (productId: string, quantity?: number, replaceCart?: boolean, variantId?: string | null) => Promise<void>;
  /** Sets the quantity of a cart line (0 removes it). */
  setQuantity: (lineId: string, quantity: number) => Promise<void>;
  remove: (lineId: string) => Promise<void>;
  clear: () => Promise<void>;
  reset: () => void;
}

function createCartStore(kind: OrderKind) {
  const base = KIND[kind].cartApi;
  return create<CartState>((set) => {
    const run = async (key: string | null, call: () => Promise<unknown>) => {
      set({ pending: key });
      try {
        set({ cart: normalizeCart(await call(), kind), loaded: true });
      } finally {
        set({ pending: null });
      }
    };

    return {
      cart: EMPTY_CART,
      loaded: false,
      pending: null,

      load: () => run(null, () => api(base)),

      add: (productId, quantity = 1, replaceCart = false, variantId) =>
        run(variantId ?? productId, () =>
          api(`${base}/items`, {
            method: "POST",
            body:
              kind === "food"
                ? { menuItemId: productId, variantId: variantId ?? undefined, quantity, replaceCart }
                : { productId, quantity, replaceCart },
          }),
        ),

      setQuantity: (lineId, quantity) =>
        run(lineId, () => api(`${base}/items/${lineId}`, { method: "PUT", body: { quantity } })),

      remove: (lineId) => run(lineId, () => api(`${base}/items/${lineId}`, { method: "DELETE" })),

      clear: () => run(null, () => api(base, { method: "DELETE" })),

      reset: () => set({ cart: EMPTY_CART, loaded: false, pending: null }),
    };
  });
}

export const useCart = createCartStore("grocery");
export const useFoodCart = createCartStore("food");

export const cartStore = (kind: OrderKind) => (kind === "food" ? useFoodCart : useCart);
