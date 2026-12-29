"use client";

import Link from "next/link";
import { useState } from "react";
import { FaCircleCheck, FaEye, FaEyeSlash } from "react-icons/fa6";
import { resetPasswordWithOtp, sendPasswordResetOtp } from "@/lib/authOtp";
import { PATTERNS } from "@/lib/registration";
import FreshOnVisit from "./FreshOnVisit";
import OtpChallengeForm from "./OtpChallengeForm";

export default function ForgotPasswordForm() {
  return (
    <FreshOnVisit>
      <ResetFlow />
    </FreshOnVisit>
  );
}

/** Forgot password: SMS OTP to the registered mobile, then choose a new password (all sessions are signed out). */
function ResetFlow() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <div className="mx-auto mt-6 w-full max-w-md">
        <div className="card space-y-4 p-8 text-center">
          <FaCircleCheck className="mx-auto h-12 w-12 text-green-500" />
          <h1 className="text-2xl font-bold text-gray-900">Password updated</h1>
          <p className="text-gray-600">
            You can now sign in with your new password. For your security,
            you&apos;ve been signed out on all devices.
          </p>
          <Link href="/login" className="btn-primary w-full">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  const validate = () => {
    if (
      password.length < 8 ||
      password.length > 64 ||
      !PATTERNS.password.test(password)
    )
      return "New password must be 8-64 characters with a letter and a digit (no spaces at the start or end).";
    if (password !== confirm) return "The passwords don't match.";
    return null;
  };

  return (
    <div className="mx-auto mt-6 w-full max-w-md">
      <div className="card p-8">
        <h1 className="text-2xl font-bold text-gray-900">
          Reset your password
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Enter your account&apos;s e-mail or mobile number - we&apos;ll text a
          one-time code to the mobile number registered on it.
        </p>
        <div className="mt-6">
          <OtpChallengeForm
            mode="emailOrPhone"
            send={sendPasswordResetOtp}
            submitLabel="Reset password"
            validateExtra={validate}
            notRegisteredMessage="We couldn't find an account with that e-mail or mobile number."
            onSubmit={async (verificationId, otp) => {
              await resetPasswordWithOtp(verificationId, otp, password);
              setDone(true);
            }}
            extra={
              <>
                <div>
                  <label htmlFor="new-password" className="label">
                    New password
                  </label>
                  <div className="relative">
                    <input
                      id="new-password"
                      type={show ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      maxLength={64}
                      className="input pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShow((v) => !v)}
                      aria-label={show ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                    >
                      {show ? <FaEyeSlash /> : <FaEye />}
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    8-64 characters with a letter and a digit
                  </p>
                </div>
                <div>
                  <label htmlFor="confirm-password" className="label">
                    Confirm new password
                  </label>
                  <input
                    id="confirm-password"
                    type={show ? "text" : "password"}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    autoComplete="new-password"
                    maxLength={64}
                    className="input"
                  />
                </div>
              </>
            }
          />
        </div>
        <p className="mt-6 text-center text-sm text-gray-600">
          Remembered it?{" "}
          <Link
            href="/login"
            className="font-semibold text-blue-600 hover:underline"
          >
            Back to sign in
          </Link>
          {" · "}
          <Link
            href="/login?method=otp"
            className="font-semibold text-blue-600 hover:underline"
          >
            Sign in with OTP
          </Link>
        </p>
      </div>
    </div>
  );
}
