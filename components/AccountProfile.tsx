"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaCircleCheck, FaCircleExclamation } from "react-icons/fa6";
import { ApiError, api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { GENDERS, humanize } from "@/lib/registration";
import type { CustomerProfile } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { PageLoader, Spinner } from "./Spinner";

const LANGUAGES: [string, string][] = [
  ["en", "English"],
  ["hi-IN", "हिन्दी (Hindi)"],
  ["ta-IN", "தமிழ் (Tamil)"],
  ["te-IN", "తెలుగు (Telugu)"],
  ["kn-IN", "ಕನ್ನಡ (Kannada)"],
  ["ml-IN", "മലയാളം (Malayalam)"],
  ["mr-IN", "मराठी (Marathi)"],
  ["bn-IN", "বাংলা (Bengali)"],
];

const today = () => new Date().toISOString().slice(0, 10);

function Verified({ ok }: { ok: boolean }) {
  return ok ? (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700">
      <FaCircleCheck /> Verified
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600">
      <FaCircleExclamation /> Not verified
    </span>
  );
}

export default function AccountProfile() {
  const router = useRouter();
  const { updateUser, logoutAll } = useAuth();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [form, setForm] = useState({ fullName: "", dateOfBirth: "", gender: "", preferredLanguage: "en", marketingOptIn: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const fill = (p: CustomerProfile) => {
    setProfile(p);
    setForm({
      fullName: p.user.fullName ?? "",
      dateOfBirth: p.customer.dateOfBirth ?? "",
      gender: p.customer.gender ?? "",
      preferredLanguage: p.customer.preferredLanguage ?? "en",
      marketingOptIn: Boolean(p.customer.marketingOptIn),
    });
  };

  useEffect(() => {
    api<CustomerProfile>("/v1/customers/me")
      .then(fill)
      .catch((e) => toast.error(errorMessage(e)));
  }, []);

  if (!profile) return <PageLoader label="Loading your profile..." />;

  const dirty =
    form.fullName.trim() !== profile.user.fullName ||
    form.dateOfBirth !== (profile.customer.dateOfBirth ?? "") ||
    form.gender !== (profile.customer.gender ?? "") ||
    form.preferredLanguage !== (profile.customer.preferredLanguage ?? "en") ||
    form.marketingOptIn !== Boolean(profile.customer.marketingOptIn);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!form.fullName.trim()) found.fullName = "Enter your name.";
    if (form.dateOfBirth && form.dateOfBirth >= today()) found.dateOfBirth = "Date of birth must be in the past.";
    setErrors(found);
    if (Object.keys(found).length) return;

    // PATCH is partial: only send what changed (null / missing = unchanged).
    const body: Record<string, unknown> = {};
    if (form.fullName.trim() !== profile.user.fullName) body.fullName = form.fullName.trim();
    if (form.dateOfBirth && form.dateOfBirth !== profile.customer.dateOfBirth) body.dateOfBirth = form.dateOfBirth;
    if (form.gender && form.gender !== profile.customer.gender) body.gender = form.gender;
    if (form.preferredLanguage !== (profile.customer.preferredLanguage ?? "en")) body.preferredLanguage = form.preferredLanguage;
    if (form.marketingOptIn !== Boolean(profile.customer.marketingOptIn)) body.marketingOptIn = form.marketingOptIn;

    setSaving(true);
    try {
      const updated = await api<CustomerProfile>("/v1/customers/me", { method: "PATCH", body });
      fill(updated);
      updateUser({ fullName: updated.user.fullName });
      toast.success("Profile updated");
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors.length) setErrors(Object.fromEntries(err.fieldErrors.map((f) => [f.field, f.message])));
      else toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const signOutEverywhere = async () => {
    if (!window.confirm("Sign out of all devices, including this one?")) return;
    setSigningOut(true);
    try {
      await logoutAll();
      toast.success("Signed out of all devices");
      router.push("/login");
    } catch (e) {
      toast.error(errorMessage(e));
      setSigningOut(false);
    }
  };

  const u = profile.user;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">Profile info</h1>

      <form onSubmit={save} noValidate className="card space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="fullName" className="label">
              Full name <span className="text-red-500">*</span>
            </label>
            <input
              id="fullName"
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              className="input"
              maxLength={100}
              autoComplete="name"
            />
            {errors.fullName && <p className="mt-1 text-xs text-red-600">{errors.fullName}</p>}
          </div>
          <div>
            <span className="label">Email</span>
            <p className="flex h-11 items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 text-sm text-gray-700">
              <span className="truncate">{u.email}</span> <Verified ok={u.emailVerified} />
            </p>
          </div>
          <div>
            <span className="label">Mobile number</span>
            <p className="flex h-11 items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 text-sm text-gray-700">
              <span>{u.phone ?? "-"}</span> {u.phone && <Verified ok={u.phoneVerified} />}
            </p>
          </div>
          <p className="text-xs text-gray-500 sm:col-span-2">Email and mobile number are your sign-in IDs and cannot be changed here.</p>
          <div>
            <label htmlFor="dateOfBirth" className="label">
              Date of birth
            </label>
            <input
              id="dateOfBirth"
              type="date"
              max={today()}
              value={form.dateOfBirth}
              onChange={(e) => setForm((f) => ({ ...f, dateOfBirth: e.target.value }))}
              className="input"
            />
            {errors.dateOfBirth && <p className="mt-1 text-xs text-red-600">{errors.dateOfBirth}</p>}
          </div>
          <div>
            <label htmlFor="gender" className="label">
              Gender
            </label>
            <select id="gender" value={form.gender} onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value }))} className="input">
              {!profile.customer.gender && <option value="">Not set</option>}
              {GENDERS.map((g) => (
                <option key={g} value={g}>
                  {humanize(g)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="preferredLanguage" className="label">
              Preferred language
            </label>
            <select
              id="preferredLanguage"
              value={form.preferredLanguage}
              onChange={(e) => setForm((f) => ({ ...f, preferredLanguage: e.target.value }))}
              className="input"
            >
              {!LANGUAGES.some(([v]) => v === form.preferredLanguage) && <option value={form.preferredLanguage}>{form.preferredLanguage}</option>}
              {LANGUAGES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            {errors.preferredLanguage && <p className="mt-1 text-xs text-red-600">{errors.preferredLanguage}</p>}
          </div>
          <label className="flex items-center gap-2 self-end pb-3 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.marketingOptIn}
              onChange={(e) => setForm((f) => ({ ...f, marketingOptIn: e.target.checked }))}
              className="h-4 w-4 accent-blue-600"
            />
            Send me offers and updates
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-4">
          <button disabled={saving || !dirty} className="btn-primary">
            {saving && <Spinner className="h-4 w-4" />} Save changes
          </button>
          {dirty && (
            <button type="button" onClick={() => fill(profile)} className="btn-outline">
              Discard
            </button>
          )}
          <span className="ml-auto text-xs text-gray-500">Member since {formatDateTime(u.createdAt)}</span>
        </div>
      </form>

      <section className="card space-y-3">
        <h2 className="font-bold text-gray-900">Security</h2>
        <p className="text-sm text-gray-600">Lost a phone or signed in on a shared computer? Sign out everywhere; you&apos;ll need to sign in again.</p>
        <button onClick={signOutEverywhere} disabled={signingOut} className="btn-outline text-red-600">
          {signingOut && <Spinner className="h-4 w-4" />} Sign out of all devices
        </button>
      </section>
    </div>
  );
}
