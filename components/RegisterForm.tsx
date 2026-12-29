"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaCircleCheck } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import { normalizePhone } from "@/lib/format";
import type { AuthResponse, PhoneVerification } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { safeNext } from "./LoginForm";
import { Spinner } from "./Spinner";

type Step = "phone" | "otp" | "details";

function passwordProblem(password: string): string | null {
  if (password.length < 8 || password.length > 64) return "Password must be 8 to 64 characters.";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Password needs at least one letter and one digit.";
  if (password !== password.trim()) return "Password cannot start or end with a space.";
  if (new TextEncoder().encode(password).length > 72) return "Password is too long.";
  return null;
}

export default function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const { status, setSession } = useAuth();

  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [verification, setVerification] = useState<PhoneVerification | null>(null);
  const [otp, setOtp] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === "authenticated" && !busy) router.replace(next);
  }, [status, busy, router, next]);

  const guard = async (fn: () => Promise<void>) => {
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

  const sendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizePhone(phone);
    if (!/^\+\d{8,15}$/.test(normalized)) {
      setError("Enter a valid mobile number.");
      return;
    }
    void guard(async () => {
      const v = await api<PhoneVerification>("/v1/customers/phone-verification/send", {
        method: "POST",
        body: { phone: normalized },
        auth: false,
      });
      setVerification(v);
      setStep("otp");
      toast.success(`OTP sent to ${v.phone}`);
    });
  };

  const resendOtp = () =>
    guard(async () => {
      if (!verification) return;
      const v = await api<PhoneVerification>("/v1/customers/phone-verification/resend", {
        method: "POST",
        body: { verificationId: verification.verificationId },
        auth: false,
      });
      setVerification(v);
      toast.success("OTP resent");
    });

  const verifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verification || !otp.trim()) return;
    void guard(async () => {
      const v = await api<PhoneVerification>("/v1/customers/phone-verification/verify", {
        method: "POST",
        body: { verificationId: verification.verificationId, otp: otp.trim() },
        auth: false,
      });
      setVerification(v);
      setStep("details");
    });
  };

  const register = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verification) return;
    if (!fullName.trim()) return setError("Enter your full name.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter a valid email address.");
    const pwError = passwordProblem(password);
    if (pwError) return setError(pwError);
    if (!acceptTerms) return setError("Please accept the terms and conditions.");

    void guard(async () => {
      const auth = await api<AuthResponse>("/v1/customers/register", {
        method: "POST",
        auth: false,
        body: {
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: verification.phone,
          phoneVerificationId: verification.verificationId,
          password,
          marketingOptIn,
          acceptTerms,
        },
      });
      setSession(auth);
      toast.success("Account created. Welcome!");
      router.replace(next);
    });
  };

  const steps: { key: Step; label: string }[] = [
    { key: "phone", label: "Mobile" },
    { key: "otp", label: "Verify" },
    { key: "details", label: "Details" },
  ];
  const stepIndex = steps.findIndex((s) => s.key === step);

  return (
    <div className="mx-auto mt-6 w-full max-w-md">
      <div className="card p-8">
        <h1 className="text-2xl font-bold text-gray-900">Create your account</h1>

        <ol className="mt-5 flex items-center gap-2 text-xs font-semibold">
          {steps.map((s, i) => (
            <li key={s.key} className="flex flex-1 items-center gap-2">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full ${
                  i <= stepIndex ? "bg-blue-600 text-white" : "bg-gray-200 text-gray-500"
                }`}
              >
                {i < stepIndex ? <FaCircleCheck /> : i + 1}
              </span>
              <span className={i <= stepIndex ? "text-gray-900" : "text-gray-400"}>{s.label}</span>
              {i < steps.length - 1 && <span className="h-px flex-1 bg-gray-200" />}
            </li>
          ))}
        </ol>

        {step === "phone" && (
          <form onSubmit={sendOtp} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="phone" className="label">
                Mobile number
              </label>
              <input
                id="phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input"
                placeholder="9876543210"
                autoFocus
              />
              <p className="mt-1 text-xs text-gray-500">We&apos;ll send an OTP to verify your number. +91 is assumed.</p>
            </div>
            {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button disabled={busy} className="btn-primary w-full">
              {busy && <Spinner className="h-4 w-4" />} Send OTP
            </button>
          </form>
        )}

        {step === "otp" && verification && (
          <form onSubmit={verifyOtp} className="mt-6 space-y-4" noValidate>
            <p className="text-sm text-gray-600">
              Enter the OTP sent to <span className="font-semibold">{verification.phone}</span>.{" "}
              <button type="button" onClick={() => setStep("phone")} className="text-blue-600 hover:underline">
                Change
              </button>
            </p>
            <input
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))}
              inputMode="numeric"
              autoComplete="one-time-code"
              className="input text-center text-lg tracking-[0.5em]"
              placeholder="••••"
              aria-label="OTP"
              autoFocus
            />
            {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button disabled={busy || !otp} className="btn-primary w-full">
              {busy && <Spinner className="h-4 w-4" />} Verify
            </button>
            <button type="button" onClick={resendOtp} disabled={busy} className="w-full text-sm text-blue-600 hover:underline disabled:opacity-50">
              Resend OTP
            </button>
          </form>
        )}

        {step === "details" && verification && (
          <form onSubmit={register} className="mt-6 space-y-4" noValidate>
            <p className="flex items-center gap-2 rounded-lg bg-green-50 p-3 text-sm text-green-700">
              <FaCircleCheck /> {verification.phone} verified
            </p>
            <div>
              <label htmlFor="fullName" className="label">
                Full name
              </label>
              <input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} className="input" maxLength={100} autoComplete="name" autoFocus />
            </div>
            <div>
              <label htmlFor="email" className="label">
                Email
              </label>
              <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" maxLength={254} autoComplete="email" />
            </div>
            <div>
              <label htmlFor="password" className="label">
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input"
                maxLength={64}
                autoComplete="new-password"
              />
              <p className="mt-1 text-xs text-gray-500">8-64 characters with at least one letter and one digit.</p>
            </div>
            <label className="flex items-start gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} className="mt-0.5 h-4 w-4 accent-blue-600" />
              I accept the terms and conditions
            </label>
            <label className="flex items-start gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={marketingOptIn} onChange={(e) => setMarketingOptIn(e.target.checked)} className="mt-0.5 h-4 w-4 accent-blue-600" />
              Send me offers and updates
            </label>
            {error && <p className="whitespace-pre-line rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button disabled={busy} className="btn-primary w-full">
              {busy && <Spinner className="h-4 w-4" />} Create account
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-gray-600">
          Already have an account?{" "}
          <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-blue-600 hover:underline">
            Sign in
          </Link>
        </p>
        <p className="mt-2 text-center text-sm text-gray-600">
          Own a restaurant or want to deliver?{" "}
          <Link href="/join" className="font-semibold text-indigo-600 hover:underline">
            Partner with us
          </Link>
        </p>
      </div>
    </div>
  );
}
