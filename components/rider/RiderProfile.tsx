"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaCamera, FaPlus } from "react-icons/fa6";
import { ApiError, apiUpload, api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { humanize, NON_MOTORIZED, PATTERNS, UPLOAD_LIMITS, VEHICLE_TYPES, type StoredFile } from "@/lib/registration";
import type { PartnerAssociation, RiderProfile as Profile, RiderVehicle } from "@/lib/rider";
import { Details, StatusPill } from "../admin/ui";
import { PageLoader, Spinner } from "../Spinner";

const ME = "/v1/delivery-persons/me";
const mask = (v?: string) => (v ? `•••• ${v.slice(-4)}` : undefined);

function PhotoUpload({ url, name, onChanged }: { url?: string | null; name: string; onChanged: (p: Profile) => void }) {
  const [busy, setBusy] = useState(false);
  const limit = UPLOAD_LIMITS.PROFILE_PHOTO;

  const change = async (file?: File) => {
    if (!file) return;
    if (file.size > limit.maxBytes || !limit.accept.split(",").includes(file.type)) {
      toast.error("Use a JPEG, PNG or WEBP image up to 5 MB.");
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const stored = await apiUpload<StoredFile>("/v1/uploads", form, { purpose: "PROFILE_PHOTO" });
      onChanged(await api<Profile>(`${ME}/profile-photo`, { method: "PUT", body: { fileId: stored.fileId } }));
      toast.success("Profile photo updated");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <label className="group relative block h-20 w-20 shrink-0 cursor-pointer overflow-hidden rounded-full bg-emerald-100" title="Change photo">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- upload CDN URL
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-2xl font-bold text-emerald-700">{name.trim()[0]?.toUpperCase()}</span>
      )}
      <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white opacity-0 transition group-hover:opacity-100">
        {busy ? <Spinner className="h-5 w-5" /> : <FaCamera />}
      </span>
      <input type="file" accept={limit.accept} className="sr-only" aria-label="Change profile photo" onChange={(e) => void change(e.target.files?.[0])} />
    </label>
  );
}

function VehicleForm({ onAdded, onCancel }: { onAdded: (v: RiderVehicle) => void; onCancel: () => void }) {
  const [f, setF] = useState({ vehicleType: "MOTORCYCLE", registrationNumber: "", make: "", model: "", color: "", insuranceExpiresOn: "" });
  const [saving, setSaving] = useState(false);
  const motorized = !NON_MOTORIZED.has(f.vehicleType);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (motorized && !PATTERNS.vehicleNumber.test(f.registrationNumber.trim())) {
      toast.error("Enter the registration number, e.g. KA 01 AB 1234.");
      return;
    }
    setSaving(true);
    try {
      const v = await api<RiderVehicle>(`${ME}/vehicles`, {
        method: "POST",
        body: {
          vehicleType: f.vehicleType,
          registrationNumber: f.registrationNumber.trim().toUpperCase() || undefined,
          make: f.make.trim() || undefined,
          model: f.model.trim() || undefined,
          color: f.color.trim() || undefined,
          insuranceExpiresOn: f.insuranceExpiresOn || undefined,
        },
      });
      toast.success("Vehicle added - it will be verified by our team");
      onAdded(v);
    } catch (err) {
      toast.error(err instanceof ApiError && err.code === "VEHICLE_ALREADY_REGISTERED" ? "This vehicle is already registered." : errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="grid gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 sm:grid-cols-3">
      <label className="text-sm">
        <span className="label">Type</span>
        <select value={f.vehicleType} onChange={set("vehicleType")} className="input">
          {VEHICLE_TYPES.map((t) => (
            <option key={t} value={t}>
              {humanize(t)}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        <span className="label">Registration number{motorized && <span className="text-red-500"> *</span>}</span>
        <input value={f.registrationNumber} onChange={set("registrationNumber")} maxLength={20} className="input uppercase" placeholder="KA 01 AB 1234" />
      </label>
      <label className="text-sm">
        <span className="label">Insurance valid until</span>
        <input type="date" value={f.insuranceExpiresOn} onChange={set("insuranceExpiresOn")} className="input" />
      </label>
      <label className="text-sm">
        <span className="label">Make</span>
        <input value={f.make} onChange={set("make")} maxLength={50} className="input" />
      </label>
      <label className="text-sm">
        <span className="label">Model</span>
        <input value={f.model} onChange={set("model")} maxLength={50} className="input" />
      </label>
      <label className="text-sm">
        <span className="label">Colour</span>
        <input value={f.color} onChange={set("color")} maxLength={30} className="input" />
      </label>
      <div className="flex gap-2 sm:col-span-3">
        <button disabled={saving} className="btn-primary h-10 text-sm">
          {saving && <Spinner className="h-4 w-4" />} Add vehicle
        </button>
        <button type="button" onClick={onCancel} className="btn-outline h-10 text-sm">
          Cancel
        </button>
      </div>
    </form>
  );
}

function PartnerSection({ partners, onChanged }: { partners: PartnerAssociation[]; onChanged: () => Promise<void> }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const current = partners.find((p) => p.status === "ACTIVE" || p.status === "PENDING");
  const past = partners.filter((p) => p !== current);

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!PATTERNS.partnerCode.test(code.trim())) {
      toast.error("Partner codes are 4 to 12 letters or digits.");
      return;
    }
    setBusy(true);
    try {
      await api(`${ME}/partner`, { method: "POST", body: { partnerCode: code.trim().toUpperCase() } });
      toast.success("Request sent - the partner has to approve it");
      setCode("");
      await onChanged();
    } catch (err) {
      const c = err instanceof ApiError ? err.code : "";
      toast.error(c === "INVALID_PARTNER_CODE" ? "No active delivery partner has this code." : c === "ALREADY_WITH_PARTNER" ? "You already have a partner." : errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    if (!current || !window.confirm(current.status === "PENDING" ? `Withdraw your request to join ${current.businessName}?` : `Leave ${current.businessName}?`)) return;
    setBusy(true);
    try {
      await api(`${ME}/partner`, { method: "DELETE" });
      toast.success(current.status === "PENDING" ? "Request withdrawn" : "You left the partner");
      await onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card space-y-3">
      <h2 className="font-bold text-gray-900">Delivery partner</h2>
      {current ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-50 p-3">
          <div>
            <p className="flex items-center gap-2 font-semibold text-gray-900">
              {current.businessName} <StatusPill status={current.status} />
            </p>
            <p className="text-xs text-gray-500">
              Code {current.partnerCode}
              {current.joinedAt ? ` · joined ${formatDateTime(current.joinedAt)}` : " · waiting for the partner to approve"}
            </p>
          </div>
          <button onClick={leave} disabled={busy} className="btn-outline h-9 text-sm text-red-600">
            {current.status === "PENDING" ? "Withdraw request" : "Leave partner"}
          </button>
        </div>
      ) : (
        <form onSubmit={join} className="flex flex-wrap gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            maxLength={12}
            placeholder="Partner code, e.g. DPX7K2M9"
            aria-label="Partner code"
            className="input w-64 uppercase"
          />
          <button disabled={busy} className="btn-primary h-11 text-sm">
            {busy && <Spinner className="h-4 w-4" />} Request to join
          </button>
        </form>
      )}
      {past.length > 0 && (
        <p className="text-xs text-gray-500">Previously: {past.map((p) => `${p.businessName} (${humanize(p.status)})`).join(", ")}</p>
      )}
    </section>
  );
}

export default function RiderProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [addingVehicle, setAddingVehicle] = useState(false);

  const load = async () => {
    try {
      setProfile(await api<Profile>(ME));
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  useEffect(() => {
    api<Profile>(ME)
      .then(setProfile)
      .catch((e) => toast.error(errorMessage(e)));
  }, []);

  if (!profile) return <PageLoader />;
  const { user: u, deliveryPerson: p } = profile;
  const a = p.address;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">Profile &amp; vehicles</h1>

      <section className="card flex flex-wrap items-center gap-5">
        <PhotoUpload url={p.profilePhotoUrl} name={u.fullName} onChanged={setProfile} />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold text-gray-900">{u.fullName}</h2>
          <p className="text-sm text-gray-500">{[u.email, u.phone].filter(Boolean).join(" · ")}</p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
            <StatusPill status={p.verificationStatus} />
            <span className="text-gray-600">{p.engagementType === "DIRECT" ? "Direct rider" : "Partner rider"}</span>
            {p.rating != null && <span className="text-gray-600">· ★ {Number(p.rating).toFixed(1)}</span>}
            <span className="text-gray-600">· {p.totalDeliveries ?? 0} deliveries</span>
          </p>
        </div>
      </section>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-gray-900">Vehicles</h2>
          {!addingVehicle && (
            <button onClick={() => setAddingVehicle(true)} className="btn-outline h-9 text-sm">
              <FaPlus /> Add vehicle
            </button>
          )}
        </div>
        {addingVehicle && (
          <VehicleForm
            onCancel={() => setAddingVehicle(false)}
            onAdded={(v) => {
              setAddingVehicle(false);
              setProfile((pr) => (pr ? { ...pr, deliveryPerson: { ...pr.deliveryPerson, vehicles: [...pr.deliveryPerson.vehicles, v] } } : pr));
            }}
          />
        )}
        {p.vehicles.length === 0 ? (
          <p className="text-sm text-gray-500">No vehicles yet.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {p.vehicles.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                <span className="flex-1">
                  <span className="font-semibold text-gray-900">{humanize(v.vehicleType)}</span>
                  {v.registrationNumber && <span className="ml-2 font-mono">{v.registrationNumber}</span>}
                  <span className="block text-xs text-gray-500">
                    {[v.make, v.model, v.color, v.insuranceExpiresOn && `insured until ${v.insuranceExpiresOn}`].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {v.active && <span className="text-xs font-semibold text-green-700">In use</span>}
                <StatusPill status={v.verificationStatus} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {p.engagementType === "PARTNER" && <PartnerSection partners={p.partners ?? []} onChanged={load} />}

      <section className="card space-y-3">
        <h2 className="font-bold text-gray-900">Personal details</h2>
        <Details
          items={[
            ["Date of birth", p.dateOfBirth],
            ["Gender", p.gender ? humanize(p.gender) : undefined],
            ["Address", a ? [a.addressLine1, a.addressLine2, a.city, a.state, a.postalCode].filter(Boolean).join(", ") : undefined],
            ["Emergency contact", [p.emergencyContactName, p.emergencyContactPhone].filter(Boolean).join(" · ") || undefined],
            ["Payout account", p.bankAccount ? `${p.bankAccount.accountHolderName} · ${mask(p.bankAccount.accountNumber)} · ${p.bankAccount.ifsc}` : "Not added"],
            ["Rider since", formatDateTime(p.createdAt)],
            ["Note from our team", p.verificationNote],
          ]}
        />
        <p className="text-xs text-gray-500">To change personal or bank details, contact support.</p>
      </section>
    </div>
  );
}
