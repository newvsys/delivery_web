"use client";

import { useEffect, useRef, useState } from "react";

export interface PincodeInfo {
  pincode: string;
  city: string;
  state: string;
  areas: string[];
}

export type PincodeLookupState =
  | { status: "idle" | "loading" | "notfound" | "error"; info?: undefined }
  | { status: "found"; info: PincodeInfo };

const cache = new Map<string, PincodeInfo | null>();

async function fetchPincode(
  pin: string,
  signal: AbortSignal,
): Promise<PincodeInfo | null> {
  if (cache.has(pin)) return cache.get(pin)!;
  const res = await fetch(`/pincode/${pin}`, { signal });
  if (res.status === 404) {
    cache.set(pin, null);
    return null;
  }
  if (!res.ok) throw new Error("lookup failed");
  const info = (await res.json()) as PincodeInfo;
  cache.set(pin, info);
  return info;
}

/**
 * Looks up city / state for a 6-digit Indian PIN code (India Post public API via /pincode/[pin]).
 * `onFound` runs with the result of every newly entered valid PIN.
 */
export function usePincodeLookup(
  value: string,
  onFound: (info: PincodeInfo) => void,
): PincodeLookupState {
  const pin = value.replace(/\D/g, "");
  const valid = /^[1-9]\d{5}$/.test(pin);
  const [result, setResult] = useState<{
    pin: string;
    state: PincodeLookupState;
  } | null>(null);
  const callback = useRef(onFound);

  useEffect(() => {
    callback.current = onFound;
  });

  useEffect(() => {
    if (!valid) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      fetchPincode(pin, ctrl.signal)
        .then((info) => {
          setResult({
            pin,
            state: info ? { status: "found", info } : { status: "notfound" },
          });
          if (info) callback.current(info);
        })
        .catch(() => {
          if (!ctrl.signal.aborted)
            setResult({ pin, state: { status: "error" } });
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [pin, valid]);

  if (!valid) return { status: "idle" };
  return result?.pin === pin ? result.state : { status: "loading" };
}

/** City and state come from the PIN lookup; they only become editable when the lookup service is unreachable. */
export const cityStateEditable = (s: PincodeLookupState) =>
  s.status === "error";

/** Keeps only digits (max 6) of a typed PIN code. */
export const cleanPin = (value: string) => value.replace(/\D/g, "").slice(0, 6);

/** Small status line under a PIN code input. */
export function pincodeHint(
  s: PincodeLookupState,
): { text: string; tone: "muted" | "ok" | "warn" } | null {
  switch (s.status) {
    case "loading":
      return { text: "Looking up PIN code…", tone: "muted" };
    case "found":
      return { text: `${s.info.city}, ${s.info.state}`, tone: "ok" };
    case "notfound":
      return { text: "PIN code not found - please check it.", tone: "warn" };
    case "error":
      return {
        text: "Couldn't look up this PIN code - enter city and state yourself.",
        tone: "warn",
      };
    default:
      return null;
  }
}
