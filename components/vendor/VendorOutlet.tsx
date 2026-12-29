"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { FaUpload, FaXmark } from "react-icons/fa6";
import { ApiError, apiUpload, api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { CUISINE_SUGGESTIONS, FOOD_PREFERENCES, humanize, UPLOAD_LIMITS, VENDOR_TYPE_LABEL, type StoredFile } from "@/lib/registration";
import { VENDOR_API, type FoodVendor, type FoodVendorProfile } from "@/lib/vendor";
import { Details, StatusPill } from "../admin/ui";
import { formatTime } from "../MenuItemCard";
import { PageLoader, Spinner } from "../Spinner";
import { useVendor } from "./VendorShell";

const IMAGE = UPLOAD_LIMITS.BUSINESS_IMAGE;
const mask = (v?: string) => (v ? `•••• ${v.slice(-4)}` : undefined);

function toForm(v: FoodVendor) {
  const open24h = !v.openingTime && !v.closingTime;
  return {
    outletName: v.outletName,
    foodPreference: v.foodPreference,
    avgPreparationMinutes: String(v.avgPreparationMinutes ?? 20),
    minOrderAmount: v.minOrderAmount != null ? String(v.minOrderAmount) : "",
    packagingCharge: v.packagingCharge != null ? String(v.packagingCharge) : "",
    open24h,
    openingTime: open24h ? "10:00" : formatTime(v.openingTime),
    closingTime: open24h ? "23:00" : formatTime(v.closingTime),
  };
}

function ImageSlot({ label, url, purpose, onUploaded }: { label: string; url?: string | null; purpose: "BUSINESS_LOGO" | "BUSINESS_IMAGE"; onUploaded: (fileId: string) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    if (file.size > IMAGE.maxBytes || !IMAGE.accept.split(",").includes(file.type)) {
      toast.error("Use a JPEG, PNG or WEBP image up to 5 MB.");
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const stored = await apiUpload<StoredFile>("/v1/uploads", form, { purpose });
      await onUploaded(stored.fileId);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2">
      <span className="label">{label}</span>
      <div className={`relative overflow-hidden rounded-xl bg-gray-100 ${purpose === "BUSINESS_LOGO" ? "h-24 w-24" : "aspect-[16/9] w-full max-w-sm"}`}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- upload CDN URL
          <img src={url} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full items-center justify-center text-sm text-gray-400">No image</span>
        )}
      </div>
      <label className="btn-outline h-9 cursor-pointer text-sm">
        {busy ? <Spinner className="h-4 w-4" /> : <FaUpload />} {url ? "Replace" : "Upload"}
        <input type="file" accept={IMAGE.accept} className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
      </label>
    </div>
  );
}

function OutletForm({ vendor, onSaved }: { vendor: FoodVendor; onSaved: (p: FoodVendorProfile) => void }) {
  const [f, setF] = useState(() => toForm(vendor));
  const [cuisines, setCuisines] = useState<string[]>(vendor.cuisines ?? []);
  const [cuisineInput, setCuisineInput] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const v = e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value;
    setF((x) => ({ ...x, [k]: v }));
  };
  const addCuisine = (value: string) => {
    const c = value.trim();
    if (c && cuisines.length < 10 && !cuisines.some((x) => x.toLowerCase() === c.toLowerCase())) setCuisines([...cuisines, c]);
    setCuisineInput("");
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!f.outletName.trim()) found.outletName = "Required.";
    if (!cuisines.length) found.cuisines = "Add at least one cuisine.";
    const prep = Number(f.avgPreparationMinutes);
    if (!Number.isInteger(prep) || prep < 5 || prep > 120) found.avgPreparationMinutes = "Whole minutes between 5 and 120.";
    for (const k of ["minOrderAmount", "packagingCharge"] as const) if (f[k].trim() && !(Number(f[k]) >= 0)) found[k] = "Enter 0 or more.";
    if (!f.open24h && f.openingTime === f.closingTime) found.openingTime = "Opening and closing time cannot be the same.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      const saved = await api<FoodVendorProfile>(`${VENDOR_API}/outlet`, {
        method: "PUT",
        body: {
          outletName: f.outletName.trim(),
          foodPreference: f.foodPreference,
          cuisines,
          avgPreparationMinutes: prep,
          minOrderAmount: f.minOrderAmount.trim() ? Number(f.minOrderAmount) : undefined,
          packagingCharge: f.packagingCharge.trim() ? Number(f.packagingCharge) : undefined,
          // Omitting both times means open 24 hours.
          openingTime: f.open24h ? undefined : f.openingTime,
          closingTime: f.open24h ? undefined : f.closingTime,
        },
      });
      onSaved(saved);
      toast.success("Outlet settings saved");
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors.length) setErrors(Object.fromEntries(err.fieldErrors.map((x) => [x.field, x.message])));
      else toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const err = (k: string) => errors[k] && <p className="mt-1 text-xs text-red-600">{errors[k]}</p>;

  return (
    <form onSubmit={save} noValidate className="card space-y-4">
      <h2 className="font-bold text-gray-900">Outlet details</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm sm:col-span-2">
          <span className="label">Outlet name *</span>
          <input value={f.outletName} onChange={set("outletName")} maxLength={150} className="input" />
          {err("outletName")}
        </label>
        <label className="text-sm">
          <span className="label">Food served *</span>
          <select value={f.foodPreference} onChange={set("foodPreference")} className="input">
            {FOOD_PREFERENCES.map((p) => (
              <option key={p} value={p}>
                {humanize(p).replace("And", "and")}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="label">Average preparation time (min) *</span>
          <input type="number" min={5} max={120} value={f.avgPreparationMinutes} onChange={set("avgPreparationMinutes")} className="input" />
          {err("avgPreparationMinutes")}
        </label>
        <div className="text-sm sm:col-span-2">
          <span className="label">Cuisines * (up to 10)</span>
          <div className="mb-2 flex flex-wrap gap-2">
            {cuisines.map((c) => (
              <span key={c} className="flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1 text-orange-800">
                {c}
                <button type="button" onClick={() => setCuisines(cuisines.filter((x) => x !== c))} aria-label={`Remove ${c}`}>
                  <FaXmark className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <input
            value={cuisineInput}
            onChange={(e) => setCuisineInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addCuisine(cuisineInput);
              }
            }}
            onBlur={() => addCuisine(cuisineInput)}
            maxLength={50}
            className="input"
            placeholder="Type a cuisine and press Enter"
            aria-label="Add cuisine"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {CUISINE_SUGGESTIONS.filter((s) => !cuisines.includes(s)).map((s) => (
              <button key={s} type="button" onClick={() => addCuisine(s)} className="rounded-full border border-gray-200 px-2.5 py-0.5 text-xs text-gray-600 hover:border-orange-400">
                + {s}
              </button>
            ))}
          </div>
          {err("cuisines")}
        </div>
        <label className="text-sm">
          <span className="label">Minimum order (₹)</span>
          <input type="number" min={0} step="0.01" value={f.minOrderAmount} onChange={set("minOrderAmount")} className="input" />
          {err("minOrderAmount")}
        </label>
        <label className="text-sm">
          <span className="label">Packaging charge per order (₹)</span>
          <input type="number" min={0} step="0.01" value={f.packagingCharge} onChange={set("packagingCharge")} className="input" />
          {err("packagingCharge")}
        </label>
        <div className="space-y-2 text-sm sm:col-span-2">
          <span className="label">Opening hours</span>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={f.open24h} onChange={set("open24h")} className="h-4 w-4 accent-orange-500" /> Open 24 hours
          </label>
          {!f.open24h && (
            <div className="flex flex-wrap items-center gap-3">
              <input type="time" value={f.openingTime} onChange={set("openingTime")} className="input w-36" aria-label="Opening time" />
              <span className="text-gray-500">to</span>
              <input type="time" value={f.closingTime} onChange={set("closingTime")} className="input w-36" aria-label="Closing time" />
              <span className="text-xs text-gray-500">Closing earlier than opening means open past midnight.</span>
            </div>
          )}
          {err("openingTime")}
        </div>
      </div>
      <button disabled={saving} className="btn-primary bg-orange-500 hover:bg-orange-600">
        {saving && <Spinner className="h-4 w-4" />} Save outlet details
      </button>
    </form>
  );
}

export default function VendorOutlet() {
  const { profile, setProfile } = useVendor();
  if (!profile) return <PageLoader />;
  const v = profile.vendor;
  const a = v.address;

  const setImage = (key: "logoFileId" | "coverImageFileId") => async (fileId: string) => {
    setProfile(await api<FoodVendorProfile>(`${VENDOR_API}/images`, { method: "PUT", body: { [key]: fileId } }));
    toast.success("Image updated");
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">Outlet settings</h1>

      <section className="card grid gap-6 sm:grid-cols-[auto_1fr]">
        <ImageSlot label="Logo" url={v.logoUrl} purpose="BUSINESS_LOGO" onUploaded={setImage("logoFileId")} />
        <ImageSlot label="Cover photo (shown on your restaurant page)" url={v.coverImageUrl} purpose="BUSINESS_IMAGE" onUploaded={setImage("coverImageFileId")} />
      </section>

      {/* Remount with fresh values whenever the saved profile changes. */}
      <OutletForm key={JSON.stringify([v.outletName, v.cuisines, v.openingTime, v.closingTime, v.avgPreparationMinutes])} vendor={v} onSaved={setProfile} />

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-gray-900">Business &amp; licence</h2>
          <StatusPill status={v.verificationStatus} />
        </div>
        <Details
          items={[
            ["Outlet type", VENDOR_TYPE_LABEL[v.vendorType] ?? humanize(v.vendorType)],
            ["Legal name", v.legalName],
            ["Business type", v.businessType ? humanize(v.businessType) : undefined],
            ["PAN", v.pan],
            ["GSTIN", v.gstin ?? "Not provided"],
            ["FSSAI licence", v.fssaiLicenceNumber ? `${v.fssaiLicenceNumber} (valid until ${v.fssaiLicenceExpiresOn})` : undefined],
            ["Address", a ? [a.addressLine1, a.addressLine2, a.city, a.state, a.postalCode].filter(Boolean).join(", ") : undefined],
            ["Payout account", v.bankAccount ? `${v.bankAccount.accountHolderName} · ${mask(v.bankAccount.accountNumber)} · ${v.bankAccount.ifsc}` : "Not added"],
            ["Approved on", formatDateTime(v.verifiedAt)],
            ["Note from our team", v.verificationNote],
          ]}
        />
        <p className="text-xs text-gray-500">Legal, licence, address and bank details are verified by our team - contact support to change them.</p>
      </section>
    </div>
  );
}
