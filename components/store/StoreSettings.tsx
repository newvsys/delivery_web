"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { FaUpload } from "react-icons/fa6";
import { ApiError, apiUpload, api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { humanize, UPLOAD_LIMITS, type StoredFile } from "@/lib/registration";
import { STORE_API, type FulfilmentCenter, type FulfilmentCenterProfile } from "@/lib/store";
import { Details, StatusPill } from "../admin/ui";
import { formatTime } from "../MenuItemCard";
import { PageLoader, Spinner } from "../Spinner";
import { useStoreCenter } from "./StoreShell";

const IMAGE = UPLOAD_LIMITS.BUSINESS_IMAGE;
const mask = (v?: string) => (v ? `•••• ${v.slice(-4)}` : undefined);

function toForm(c: FulfilmentCenter) {
  const open24h = !c.openingTime && !c.closingTime;
  return {
    centerName: c.centerName,
    serviceRadiusKm: String(c.serviceRadiusKm),
    storageAreaSqFt: String(c.storageAreaSqFt),
    hasChilledStorage: c.hasChilledStorage,
    hasFrozenStorage: c.hasFrozenStorage,
    avgDispatchMinutes: String(c.avgDispatchMinutes),
    maxOrdersPerHour: c.maxOrdersPerHour != null ? String(c.maxOrdersPerHour) : "",
    open24h,
    openingTime: open24h ? "06:00" : formatTime(c.openingTime),
    closingTime: open24h ? "23:00" : formatTime(c.closingTime),
  };
}

function SettingsForm({ center, onSaved }: { center: FulfilmentCenter; onSaved: (p: FulfilmentCenterProfile) => void }) {
  const [f, setF] = useState(() => toForm(center));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setF((x) => ({ ...x, [k]: v }));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!f.centerName.trim()) found.centerName = "Required.";
    const radius = Number(f.serviceRadiusKm);
    if (!(radius >= 0.5 && radius <= 15)) found.serviceRadiusKm = "0.5 to 15 km.";
    const area = Number(f.storageAreaSqFt);
    if (!Number.isInteger(area) || area < 100 || area > 500000) found.storageAreaSqFt = "100 to 500,000 sq ft.";
    const dispatch = Number(f.avgDispatchMinutes);
    if (!Number.isInteger(dispatch) || dispatch < 1 || dispatch > 60) found.avgDispatchMinutes = "1 to 60 minutes.";
    if (f.maxOrdersPerHour.trim() && !(Number.isInteger(Number(f.maxOrdersPerHour)) && Number(f.maxOrdersPerHour) >= 1)) found.maxOrdersPerHour = "1 or more.";
    if (!f.open24h && f.openingTime === f.closingTime) found.openingTime = "Opening and closing time cannot be the same.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const saved = await api<FulfilmentCenterProfile>(`${STORE_API}/settings`, {
        method: "PUT",
        body: {
          centerName: f.centerName.trim(),
          serviceRadiusKm: radius,
          storageAreaSqFt: area,
          hasChilledStorage: f.hasChilledStorage,
          hasFrozenStorage: f.hasFrozenStorage,
          avgDispatchMinutes: dispatch,
          maxOrdersPerHour: f.maxOrdersPerHour.trim() ? Number(f.maxOrdersPerHour) : undefined,
          openingTime: f.open24h ? undefined : f.openingTime,
          closingTime: f.open24h ? undefined : f.closingTime,
        },
      });
      onSaved(saved);
      toast.success("Store settings saved");
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors.length) setErrors(Object.fromEntries(err.fieldErrors.map((x) => [x.field, x.message])));
      else toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const fe = (k: string) => errors[k] && <p className="mt-1 text-xs text-red-600">{errors[k]}</p>;

  return (
    <form onSubmit={save} noValidate className="card space-y-4">
      <h2 className="font-bold text-gray-900">Operations</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm sm:col-span-2">
          <span className="label">Center name *</span>
          <input value={f.centerName} onChange={set("centerName")} maxLength={150} className="input" />
          {fe("centerName")}
        </label>
        <label className="text-sm">
          <span className="label">Delivery radius (km) *</span>
          <input type="number" min={0.5} max={15} step="0.5" value={f.serviceRadiusKm} onChange={set("serviceRadiusKm")} className="input" />
          {fe("serviceRadiusKm")}
        </label>
        <label className="text-sm">
          <span className="label">Storage area (sq ft) *</span>
          <input type="number" min={100} max={500000} value={f.storageAreaSqFt} onChange={set("storageAreaSqFt")} className="input" />
          {fe("storageAreaSqFt")}
        </label>
        <label className="text-sm">
          <span className="label">Average dispatch time (min) *</span>
          <input type="number" min={1} max={60} value={f.avgDispatchMinutes} onChange={set("avgDispatchMinutes")} className="input" />
          {fe("avgDispatchMinutes")}
        </label>
        <label className="text-sm">
          <span className="label">Max orders per hour</span>
          <input type="number" min={1} value={f.maxOrdersPerHour} onChange={set("maxOrdersPerHour")} className="input" placeholder="No limit" />
          {fe("maxOrdersPerHour")}
        </label>
        <div className="space-y-2 text-sm sm:col-span-2">
          <span className="label">Cold storage</span>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={f.hasChilledStorage} onChange={set("hasChilledStorage")} className="h-4 w-4 accent-blue-600" /> Chilled (dairy, fresh produce)
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={f.hasFrozenStorage} onChange={set("hasFrozenStorage")} className="h-4 w-4 accent-blue-600" /> Frozen (ice cream, frozen food)
          </label>
          <p className="text-xs text-gray-500">Cannot be turned off while active chilled / frozen products exist.</p>
        </div>
        <div className="space-y-2 text-sm sm:col-span-2">
          <span className="label">Opening hours</span>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={f.open24h} onChange={set("open24h")} className="h-4 w-4 accent-blue-600" /> Open 24 hours
          </label>
          {!f.open24h && (
            <div className="flex flex-wrap items-center gap-3">
              <input type="time" value={f.openingTime} onChange={set("openingTime")} className="input w-36" aria-label="Opening time" />
              <span className="text-gray-500">to</span>
              <input type="time" value={f.closingTime} onChange={set("closingTime")} className="input w-36" aria-label="Closing time" />
              <span className="text-xs text-gray-500">Closing earlier than opening means open past midnight.</span>
            </div>
          )}
          {fe("openingTime")}
        </div>
      </div>
      <button disabled={saving} className="btn-primary">
        {saving && <Spinner className="h-4 w-4" />} Save settings
      </button>
    </form>
  );
}

export default function StoreSettings() {
  const { profile, setProfile } = useStoreCenter();
  const [uploading, setUploading] = useState(false);
  if (!profile) return <PageLoader />;
  const c = profile.center;
  const a = c.address;

  const changeImage = async (file?: File) => {
    if (!file) return;
    if (file.size > IMAGE.maxBytes || !IMAGE.accept.split(",").includes(file.type)) {
      toast.error("Use a JPEG, PNG or WEBP image up to 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const stored = await apiUpload<StoredFile>("/v1/uploads", form, { purpose: "BUSINESS_IMAGE" });
      setProfile(await api<FulfilmentCenterProfile>(`${STORE_API}/image`, { method: "PUT", body: { fileId: stored.fileId } }));
      toast.success("Store photo updated");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">Store settings</h1>

      <section className="card flex flex-wrap items-center gap-5">
        <div className="aspect-[16/9] w-64 overflow-hidden rounded-xl bg-gray-100">
          {c.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- upload CDN URL
            <img src={c.imageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full items-center justify-center text-sm text-gray-400">No photo</span>
          )}
        </div>
        <div className="space-y-2">
          <p className="font-semibold text-gray-900">
            {c.centerName} {c.centerCode && <span className="font-mono text-sm text-gray-500">({c.centerCode})</span>}
          </p>
          <label className="btn-outline h-9 cursor-pointer text-sm">
            {uploading ? <Spinner className="h-4 w-4" /> : <FaUpload />} {c.imageUrl ? "Replace photo" : "Upload photo"}
            <input type="file" accept={IMAGE.accept} className="sr-only" onChange={(e) => void changeImage(e.target.files?.[0])} />
          </label>
        </div>
      </section>

      <SettingsForm key={JSON.stringify([c.centerName, c.serviceRadiusKm, c.openingTime, c.closingTime, c.hasChilledStorage, c.hasFrozenStorage])} center={c} onSaved={setProfile} />

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-gray-900">Business &amp; licence</h2>
          <StatusPill status={c.verificationStatus} />
        </div>
        <Details
          items={[
            ["Legal name", c.legalName],
            ["Business type", c.businessType ? humanize(c.businessType) : undefined],
            ["GSTIN", c.gstin],
            ["PAN", c.pan],
            ["FSSAI licence", c.fssaiLicenceNumber ? `${c.fssaiLicenceNumber} (valid until ${c.fssaiLicenceExpiresOn})` : undefined],
            ["Address", a ? [a.addressLine1, a.addressLine2, a.city, a.state, a.postalCode].filter(Boolean).join(", ") : undefined],
            ["Payout account", c.bankAccount ? `${c.bankAccount.accountHolderName} · ${mask(c.bankAccount.accountNumber)} · ${c.bankAccount.ifsc}` : "Not added"],
            ["Approved on", formatDateTime(c.verifiedAt)],
            ["Note from our team", c.verificationNote],
          ]}
        />
        <p className="text-xs text-gray-500">Legal, licence, address, location and bank details are verified by our team - contact support to change them.</p>
      </section>
    </div>
  );
}
