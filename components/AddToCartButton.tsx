"use client";

import { usePathname, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { FaMinus, FaPlus } from "react-icons/fa6";
import { ApiError, errorMessage } from "@/lib/api";
import { KIND } from "@/lib/orders";
import type { CartItem, OrderKind } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { cartStore } from "@/store/cart";
import { Spinner } from "./Spinner";

interface Props {
  productId: string;
  /** Food only: the selected portion */
  variantId?: string | null;
  inStock: boolean;
  /** The restaurant / store isn't taking orders: new items can't be added (items already in the cart can still be changed). */
  closed?: boolean;
  maxOrderQuantity?: number;
  size?: "sm" | "lg";
  kind?: OrderKind;
}

function matches(line: CartItem, productId: string, variantId?: string | null) {
  if (line.productId !== productId) return false;
  return !variantId || !line.variantId || line.variantId === variantId;
}

/** "Add" button that turns into a quantity stepper once the item is in the cart. */
export default function AddToCartButton({
  productId,
  variantId,
  inStock,
  closed = false,
  maxOrderQuantity,
  size = "sm",
  kind = "grocery",
}: Props) {
  const useStore = cartStore(kind);
  const status = useAuth((s) => s.status);
  const line = useStore((s) =>
    s.cart.items.find((i) => matches(i, productId, variantId)),
  );
  const busy = useStore(
    (s) =>
      s.pending !== null &&
      (s.pending === line?.lineId || s.pending === (variantId ?? productId)),
  );
  const router = useRouter();
  const pathname = usePathname();

  const quantity = line?.quantity ?? 0;
  const height = size === "lg" ? "h-11 text-base" : "h-9 text-sm";
  const atMax =
    maxOrderQuantity !== undefined &&
    maxOrderQuantity > 0 &&
    quantity >= maxOrderQuantity;

  const handleAdd = async () => {
    if (status !== "authenticated") {
      toast("Please sign in to add items to your cart.");
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    const { add } = useStore.getState();
    try {
      await add(productId, 1, false, variantId);
      toast.success("Added to cart");
    } catch (e) {
      if (e instanceof ApiError && e.code === KIND[kind].mismatchCode) {
        const noun = KIND[kind].merchantNoun;
        if (
          window.confirm(
            `Your cart has items from another ${noun}. Start a new cart with this item?`,
          )
        ) {
          try {
            await add(productId, 1, true, variantId);
            toast.success("New cart started");
          } catch (err) {
            toast.error(errorMessage(err));
          }
        }
        return;
      }
      toast.error(errorMessage(e));
    }
  };

  const change = async (next: number) => {
    if (!line) return;
    try {
      await useStore.getState().setQuantity(line.lineId, next);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  if (!inStock && quantity === 0) {
    return (
      <button
        disabled
        className={`${height} w-full rounded-full bg-gray-100 font-semibold text-gray-400`}
      >
        {kind === "food" ? "Unavailable" : "Out of stock"}
      </button>
    );
  }

  if (closed && quantity === 0) {
    return (
      <button
        disabled
        title={`This ${KIND[kind].merchantNoun} isn't taking orders right now`}
        className={`${height} w-full rounded-full bg-gray-100 font-semibold text-gray-400`}
      >
        Closed
      </button>
    );
  }

  if (quantity === 0) {
    return (
      <button
        onClick={handleAdd}
        disabled={busy}
        className={`${height} flex w-full items-center justify-center gap-2 rounded-full border border-blue-600 bg-blue-600 font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60`}
      >
        {busy ? (
          <Spinner className="h-4 w-4" />
        ) : kind === "food" ? (
          "Add"
        ) : (
          "Add to cart"
        )}
      </button>
    );
  }

  return (
    <div
      className={`${height} flex w-full items-center justify-between rounded-full bg-blue-600 px-1 font-semibold text-white`}
    >
      <button
        onClick={() => change(quantity - 1)}
        disabled={busy}
        aria-label="Decrease quantity"
        className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-blue-700 disabled:opacity-60"
      >
        <FaMinus className="h-3 w-3" />
      </button>
      <span aria-live="polite">
        {busy ? <Spinner className="h-4 w-4" /> : quantity}
      </span>
      <button
        onClick={() => change(quantity + 1)}
        disabled={busy || atMax}
        aria-label="Increase quantity"
        title={atMax ? "Maximum quantity per order reached" : undefined}
        className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-blue-700 disabled:opacity-40"
      >
        <FaPlus className="h-3 w-3" />
      </button>
    </div>
  );
}
