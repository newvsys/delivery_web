"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaEye, FaEyeSlash, FaKey, FaMobileScreen } from "react-icons/fa6";
import { errorMessage } from "@/lib/api";
import { loginWithOtp, sendLoginOtp } from "@/lib/authOtp";
import { normalizeIdentifier } from "@/lib/format";
import { canUseWebApp, homeFor } from "@/lib/roles";
import type { User } from "@/lib/types";
import { useAuth } from "@/store/auth";
import OtpChallengeForm from "./OtpChallengeForm";
import { Spinner } from "./Spinner";

/** Only allow same-site relative redirects. */
export function safeNext(next: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

function destinationFor(role: string | undefined, next: string) {
  return homeFor(role, next);
}

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const { status, user: currentUser, login, logout, setSession } = useAuth();
  const [method, setMethod] = useState<"password" | "otp">(
    params.get("method") === "otp" ? "otp" : "password",
  );

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Admins land in the admin area unless they were sent here from another admin page.
  const destination = (role?: string) => destinationFor(role, next);

  useEffect(() => {
    if (status === "authenticated" && !submitting)
      router.replace(destinationFor(currentUser?.role, next));
  }, [status, submitting, router, next, currentUser?.role]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim() || !password) {
      setError("Enter your email/phone and password.");
      return;
    }
    setSubmitting(true);
    try {
      await finish(await login(normalizeIdentifier(identifier), password));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  /** Shared by password and OTP sign-in: block roles without a web area, then go to the right home. */
  const finish = async (user: User) => {
    if (!canUseWebApp(user.role)) {
      await logout();
      setError("This sign-in is not available for this account type.");
      return;
    }
    toast.success(`Welcome back, ${user.fullName.split(" ")[0]}!`);
    router.replace(destination(user.role));
  };

  const signInWithOtp = async (verificationId: string, otp: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const auth = await loginWithOtp(verificationId, otp);
      setSession(auth);
      await finish(auth.user);
    } finally {
      setSubmitting(false);
    }
  };

  const tab = (m: "password" | "otp", label: string, icon: React.ReactNode) => (
    <button
      type="button"
      role="tab"
      aria-selected={method === m}
      onClick={() => {
        setMethod(m);
        setError(null);
      }}
      className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition ${
        method === m
          ? "bg-white text-blue-700 shadow-sm"
          : "text-gray-600 hover:text-gray-900"
      }`}
    >
      {icon} {label}
    </button>
  );

  return (
    <div className="mx-auto mt-6 w-full max-w-md">
      <div className="card p-8">
        <h1 className="text-2xl font-bold text-gray-900">Sign in</h1>
        <p className="mt-1 text-sm text-gray-500">
          {method === "password"
            ? "Use your email address or mobile number."
            : "We'll text a one-time code to your registered mobile."}
        </p>

        <div
          className="mt-6 flex gap-1 rounded-xl bg-gray-100 p-1"
          role="tablist"
          aria-label="Sign-in method"
        >
          {tab("password", "Password", <FaKey className="h-3.5 w-3.5" />)}
          {tab("otp", "Mobile OTP", <FaMobileScreen className="h-3.5 w-3.5" />)}
        </div>

        {method === "otp" ? (
          <div className="mt-6 space-y-4">
            <OtpChallengeForm
              mode="phone"
              send={sendLoginOtp}
              submitLabel="Verify & sign in"
              onSubmit={signInWithOtp}
              notRegisteredMessage="No account is registered with this mobile number. Check the number or create an account."
            />
            {error && (
              <p className="whitespace-pre-line rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="identifier" className="label">
                Email or mobile number
              </label>
              <input
                id="identifier"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="input"
                placeholder="you@example.com or 9876543210"
                maxLength={254}
                autoFocus
              />
            </div>
            <div>
              <label htmlFor="password" className="label">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input pr-10"
                  maxLength={128}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                >
                  {showPassword ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
              <div className="mt-2 text-right">
                <Link
                  href="/forgot-password"
                  className="text-sm font-medium text-blue-600 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            {error && (
              <p className="whitespace-pre-line rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full"
            >
              {submitting && <Spinner className="h-4 w-4" />} Sign in
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-gray-600">
          New here?{" "}
          <Link
            href={`/register?next=${encodeURIComponent(next)}`}
            className="font-semibold text-blue-600 hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
