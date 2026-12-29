import { ApiError, api } from "./api";
import type { AuthResponse } from "./types";

/** Login with OTP and forgot password with OTP (API.md 4.2a / 4.2b). OTPs go by SMS via MSG91. */

export interface OtpChallenge {
  verificationId: string;
  /** Masked registered mobile, e.g. +91******3210 */
  maskedPhone: string;
  expiresAt: string;
}

type RawChallenge = {
  verificationId: string;
  maskedPhone?: string;
  phone?: string;
  expiresAt: string;
};

const toChallenge = (
  r: RawChallenge,
  previous?: OtpChallenge,
): OtpChallenge => ({
  verificationId: r.verificationId,
  // /phone-verification/resend answers with the phone-verification shape; keep the masked number we already show.
  maskedPhone: r.maskedPhone ?? previous?.maskedPhone ?? r.phone ?? "",
  expiresAt: r.expiresAt,
});

/** Step 1 of login with OTP - the number must be registered. */
export const sendLoginOtp = async (phone: string) =>
  toChallenge(
    await api<RawChallenge>("/v1/auth/login/otp/send", {
      method: "POST",
      body: { phone },
      auth: false,
    }),
  );

/** Step 1 of forgot password - e-mail or mobile; the OTP always goes to the account's registered mobile. */
export const sendPasswordResetOtp = async (identifier: string) =>
  toChallenge(
    await api<RawChallenge>("/v1/auth/password/forgot", {
      method: "POST",
      body: { identifier },
      auth: false,
    }),
  );

/** Resend works for every OTP purpose. */
export const resendOtp = async (challenge: OtpChallenge) =>
  toChallenge(
    await api<RawChallenge>("/v1/phone-verification/resend", {
      method: "POST",
      body: { verificationId: challenge.verificationId },
      auth: false,
    }),
    challenge,
  );

/** Step 2 of login with OTP - returns the same tokens as a password login. */
export const loginWithOtp = (verificationId: string, otp: string) =>
  api<AuthResponse>("/v1/auth/login/otp/verify", {
    method: "POST",
    body: { verificationId, otp },
    auth: false,
  });

/** Step 2 of forgot password - 204; every session on every device is signed out. */
export const resetPasswordWithOtp = (
  verificationId: string,
  otp: string,
  newPassword: string,
) =>
  api<void>("/v1/auth/password/reset", {
    method: "POST",
    body: { verificationId, otp, newPassword },
    auth: false,
  });

const OTP_ERRORS: Record<string, string> = {
  ACCOUNT_HAS_NO_PHONE:
    "This account has no mobile number, so we can't send an OTP. Please contact support to reset your password.",
  ACCOUNT_DISABLED: "This account is disabled. Please contact support.",
  INVALID_OTP: "That code is not correct. Check the SMS and try again.",
  PHONE_VERIFICATION_EXPIRED:
    "This code has expired or was already used. Tap Resend to get a new one.",
  PHONE_VERIFICATION_NOT_FOUND:
    "This code request is no longer valid. Please request a new OTP.",
  OTP_LIMIT_EXCEEDED:
    "Too many attempts. Please wait a while before requesting a new OTP.",
  OTP_PROVIDER_ERROR:
    "We couldn't send the SMS right now. Please try again in a minute.",
};

export function otpErrorMessage(
  e: unknown,
  fallback: (e: unknown) => string,
  notRegistered: string,
): string {
  if (!(e instanceof ApiError)) return fallback(e);
  if (e.code === "ACCOUNT_NOT_REGISTERED") return notRegistered;
  return OTP_ERRORS[e.code] ?? fallback(e);
}
