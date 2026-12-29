import type { AuthResponse } from "./types";

/** Requests go to the same origin; next.config.ts rewrites /api/* to the backend. */
const API_BASE = "/api";

export interface FieldError {
  field: string;
  message: string;
}

/** RFC 7807 problem returned by the backend, with its stable `code`. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fieldErrors: FieldError[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const FRIENDLY_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: "Incorrect email/phone or password.",
  ACCOUNT_LOCKED: "Too many failed attempts. Your account is locked for 15 minutes.",
  ACCOUNT_DISABLED: "This account is disabled. Please contact support.",
  GROCERY_NOT_SERVICEABLE: "Sorry, we don't deliver to this location yet.",
  CART_STORE_MISMATCH: "Your cart has items from another store.",
  INSUFFICIENT_STOCK: "Not enough stock for the requested quantity.",
  CART_EMPTY: "Your cart is empty.",
  MIN_ORDER_VALUE_NOT_MET: "Minimum order value not met.",
  ADDRESS_NOT_SERVICEABLE: "The store does not deliver to this address.",
  STORE_CLOSED: "The store is not accepting orders right now.",
  CART_ITEMS_UNAVAILABLE: "Some items in your cart need review.",
  OTP_LIMIT_EXCEEDED: "Too many OTP attempts. Please try again later.",
  INVALID_OTP: "Invalid OTP. Please try again.",
  INVALID_PARTNER_CODE: "No active delivery partner has this code.",
  PHONE_VERIFICATION_REQUIRED: "Please verify your mobile number again.",
  PHONE_VERIFICATION_EXPIRED: "Phone verification expired. Please verify your number again.",
  FILE_TOO_LARGE: "The file is too large.",
  INVALID_FILE: "Unsupported or empty file.",
  INVALID_FILE_REFERENCE: "An uploaded file is no longer valid. Please upload it again.",
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.fieldErrors.length) {
      return error.fieldErrors.map((e) => `${e.field}: ${e.message}`).join("\n");
    }
    return error.message || FRIENDLY_MESSAGES[error.code] || "Something went wrong.";
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}

// Access token lives in memory only; the refresh token is an HttpOnly cookie.
let accessToken: string | null = null;
let onSessionChange: ((auth: AuthResponse | null) => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function registerSessionListener(listener: (auth: AuthResponse | null) => void) {
  onSessionChange = listener;
}

let refreshInFlight: Promise<AuthResponse | null> | null = null;

/**
 * Rotates the refresh cookie and returns a new session, or null when signed out.
 * Calls are de-duplicated: replaying an already rotated refresh token would revoke the whole session.
 */
export function refreshSession(): Promise<AuthResponse | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await fetch(`${API_BASE}/v1/auth/refresh`, {
          method: "POST",
          credentials: "include",
          headers: { "X-Client-Type": "WEB", "Content-Type": "application/json" },
        });
        if (!res.ok) {
          setAccessToken(null);
          onSessionChange?.(null);
          return null;
        }
        const auth = (await res.json()) as AuthResponse;
        setAccessToken(auth.accessToken);
        onSessionChange?.(auth);
        return auth;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

type Query = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Query;
  /** Attach the bearer token (and refresh + retry once on 401). Default true. */
  auth?: boolean;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: Query) {
  const url = `${API_BASE}${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

async function toApiError(res: Response): Promise<ApiError> {
  let body: { code?: string; detail?: string; title?: string; errors?: FieldError[] } = {};
  try {
    body = await res.json();
  } catch {
    // non-JSON error body (e.g. backend not reachable through the proxy)
  }
  const code = body.code ?? `HTTP_${res.status}`;
  const message =
    body.detail ||
    FRIENDLY_MESSAGES[code] ||
    body.title ||
    (res.status >= 500 ? "Service unavailable. Please try again." : res.statusText);
  return new ApiError(res.status, code, message, body.errors ?? []);
}

/** Multipart upload (no JSON content type, browser sets the boundary). */
export async function apiUpload<T>(path: string, form: FormData, query?: Query): Promise<T> {
  const res = await fetch(buildUrl(path, query), {
    method: "POST",
    body: form,
    credentials: "include",
    headers: { Accept: "application/json", ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
  });
  if (!res.ok) throw await toApiError(res);
  return (await res.json()) as T;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, query, auth = true, signal } = options;

  const send = () => {
    const headers: Record<string, string> = { "X-Client-Type": "WEB", Accept: "application/json" };
    // The API answers 415 to body-less POSTs (refresh, logout, cancel, ...) without a JSON content type.
    if (method !== "GET") headers["Content-Type"] = "application/json";
    if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
    return fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: "include",
      cache: "no-store",
      signal,
    });
  };

  let res = await send();
  if (res.status === 401 && auth) {
    const refreshed = await refreshSession();
    if (refreshed) res = await send();
  }
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
