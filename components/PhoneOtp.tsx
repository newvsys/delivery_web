"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { FaCircleCheck } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import { normalizePhone } from "@/lib/format";
import type { PhoneVerification } from "@/lib/types";
import { Spinner } from "./Spinner";

const BASE = "/v1/phone-verification";

/** Two-step mobile verification (send OTP, verify). Calls onVerified with the VERIFIED verification. */
export default function PhoneOtp({
  verified,
  onVerified,
  onReset,
}: {
  verified: PhoneVerification | null;
  onVerified: (v: PhoneVerification) => void;
  onReset: () => void;
}) {
  const [phone, setPhone] = useState("");
  const [pending, setPending] = useState<PhoneVerification | null>(null);
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (verified) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-green-50 p-3 text-sm text-green-700">
        <span className="flex items-center gap-2">
          <FaCircleCheck /> {verified.phone} verified
        </span>
        <button
          type="button"
          onClick={() => {
            setPending(null);
            setOtp("");
            onReset();
          }}
          className="text-blue-600 hover:underline"
        >
          Change number
        </button>
      </div>
    );
  }

  const send = () => {
    const normalized = normalizePhone(phone);
    if (!/^\+\d{8,15}$/.test(normalized)) {
      setError("Enter a valid mobile number.");
      return;
    }
    void run(async () => {
      const v = await api<PhoneVerification>(`${BASE}/send`, { method: "POST", body: { phone: normalized }, auth: false });
      setPending(v);
      toast.success(`OTP sent to ${v.phone}`);
    });
  };

  const resend = () =>
    run(async () => {
      if (!pending) return;
      setPending(
        await api<PhoneVerification>(`${BASE}/resend`, {
          method: "POST",
          body: { verificationId: pending.verificationId },
          auth: false,
        }),
      );
      toast.success("OTP resent");
    });

  const verify = () => {
    if (!pending || !otp) return;
    void run(async () => {
      const v = await api<PhoneVerification>(`${BASE}/verify`, {
        method: "POST",
        body: { verificationId: pending.verificationId, otp },
        auth: false,
      });
      onVerified(v);
    });
  };

  // Enter inside these inputs must not submit the surrounding registration form.
  const onEnter = (fn: () => void) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      fn();
    }
  };

  return (
    <div className="space-y-3">
      {!pending ? (
        <div className="flex gap-2">
          <input
            id="phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            onKeyDown={onEnter(send)}
            className="input"
            placeholder="Mobile number, e.g. 9876543210"
            aria-label="Mobile number"
          />
          <button type="button" onClick={send} disabled={busy} className="btn-primary h-11 shrink-0 px-4 text-sm">
            {busy && <Spinner className="h-4 w-4" />} Send OTP
          </button>
        </div>
      ) : (
        <>
          <p className="text-sm text-gray-600">
            OTP sent to <span className="font-semibold">{pending.phone}</span>.{" "}
            <button type="button" onClick={() => setPending(null)} className="text-blue-600 hover:underline">
              Change
            </button>
          </p>
          <div className="flex gap-2">
            <input
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))}
              onKeyDown={onEnter(verify)}
              inputMode="numeric"
              autoComplete="one-time-code"
              className="input text-center tracking-[0.4em]"
              placeholder="OTP"
              aria-label="OTP"
              autoFocus
            />
            <button type="button" onClick={verify} disabled={busy || !otp} className="btn-primary h-11 shrink-0 px-4 text-sm">
              {busy && <Spinner className="h-4 w-4" />} Verify
            </button>
          </div>
          <button type="button" onClick={resend} disabled={busy} className="text-sm text-blue-600 hover:underline disabled:opacity-50">
            Resend OTP
          </button>
        </>
      )}
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
