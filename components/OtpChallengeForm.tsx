"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { errorMessage } from "@/lib/api";
import { otpErrorMessage, resendOtp, type OtpChallenge } from "@/lib/authOtp";
import { normalizeIdentifier, normalizePhone } from "@/lib/format";
import { Spinner } from "./Spinner";

const RESEND_COOLDOWN = 30;

/**
 * Identifier -> SMS OTP -> code entry, shared by login with OTP and forgot password.
 * `onSubmit` receives the verification id and code; throw to show an error. `extra` renders below the code input.
 */
export default function OtpChallengeForm({
  mode,
  send,
  submitLabel,
  onSubmit,
  extra,
  validateExtra,
  notRegisteredMessage,
}: {
  /** "phone": registered mobile only (login); "emailOrPhone": e-mail or mobile (forgot password). */
  mode: "phone" | "emailOrPhone";
  send: (value: string) => Promise<OtpChallenge>;
  submitLabel: string;
  onSubmit: (verificationId: string, otp: string) => Promise<void>;
  extra?: React.ReactNode;
  /** Extra checks before submitting (e.g. new password rules); return an error message to block. */
  validateExtra?: () => string | null;
  notRegisteredMessage: string;
}) {
  const [value, setValue] = useState("");
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const message = (e: unknown) =>
    otpErrorMessage(e, errorMessage, notRegisteredMessage);

  const requestOtp = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    setError(null);
    const raw = value.trim();
    let normalized: string;
    if (mode === "phone" || !raw.includes("@")) {
      normalized = normalizePhone(raw);
      if (!/^\+\d{8,15}$/.test(normalized)) {
        setError(
          mode === "phone"
            ? "Enter your registered mobile number."
            : "Enter your e-mail address or registered mobile number.",
        );
        return;
      }
    } else {
      normalized = normalizeIdentifier(raw);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
        setError("Enter a valid e-mail address.");
        return;
      }
    }
    setBusy(true);
    try {
      const c = await send(normalized);
      setChallenge(c);
      setOtp("");
      setCooldown(RESEND_COOLDOWN);
      toast.success(`OTP sent to ${c.maskedPhone}`);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (!challenge) return;
    setError(null);
    setBusy(true);
    try {
      setChallenge(await resendOtp(challenge));
      setOtp("");
      setCooldown(RESEND_COOLDOWN);
      toast.success("A new OTP is on its way");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!challenge) return;
    setError(null);
    if (!/^\d{4,8}$/.test(otp)) {
      setError("Enter the code from the SMS.");
      return;
    }
    const extraError = validateExtra?.();
    if (extraError) {
      setError(extraError);
      return;
    }
    setBusy(true);
    try {
      await onSubmit(challenge.verificationId, otp);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };

  if (!challenge) {
    return (
      <form onSubmit={requestOtp} className="space-y-4" noValidate>
        <div>
          <label htmlFor="otp-identifier" className="label">
            {mode === "phone"
              ? "Registered mobile number"
              : "E-mail or mobile number"}
          </label>
          <input
            id="otp-identifier"
            type={mode === "phone" ? "tel" : "text"}
            autoComplete={mode === "phone" ? "tel" : "username"}
            inputMode={mode === "phone" ? "tel" : "email"}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="input"
            placeholder={
              mode === "phone" ? "9876543210" : "you@example.com or 9876543210"
            }
            maxLength={254}
            autoFocus
          />
          {mode === "emailOrPhone" && (
            <p className="mt-1 text-xs text-gray-500">
              The code is always sent to the mobile number registered on your
              account.
            </p>
          )}
        </div>
        {error && (
          <p className="whitespace-pre-line rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy && <Spinner className="h-4 w-4" />} Send OTP
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <p className="text-sm text-gray-600">
        We&apos;ve sent a code by SMS to{" "}
        <span className="font-semibold">{challenge.maskedPhone}</span>.
        It&apos;s valid for 15 minutes.{" "}
        <button
          type="button"
          onClick={() => {
            setChallenge(null);
            setOtp("");
            setError(null);
          }}
          className="text-blue-600 hover:underline"
        >
          {mode === "phone" ? "Change number" : "Use a different account"}
        </button>
      </p>
      <div>
        <label htmlFor="otp-code" className="label">
          OTP
        </label>
        <input
          id="otp-code"
          value={otp}
          onChange={(e) =>
            setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))
          }
          inputMode="numeric"
          autoComplete="one-time-code"
          className="input text-center text-lg tracking-[0.5em]"
          placeholder="••••"
          autoFocus
        />
      </div>
      {extra}
      {error && (
        <p className="whitespace-pre-line rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn-primary w-full">
        {busy && <Spinner className="h-4 w-4" />} {submitLabel}
      </button>
      <p className="text-center text-sm text-gray-500">
        Didn&apos;t get it?{" "}
        {cooldown > 0 ? (
          <span>Resend in {cooldown}s</span>
        ) : (
          <button
            type="button"
            onClick={resend}
            disabled={busy}
            className="font-semibold text-blue-600 hover:underline disabled:opacity-50"
          >
            Resend OTP
          </button>
        )}
      </p>
    </form>
  );
}
