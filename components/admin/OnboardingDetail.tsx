"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaArrowLeft, FaArrowUpRightFromSquare } from "react-icons/fa6";
import { ApiError, api, errorMessage } from "@/lib/api";
import { isOnboardingKind, ONBOARDING, type AdminDocument, type OnboardingKind, type VerificationStatus } from "@/lib/admin";
import { formatDateTime, formatPrice } from "@/lib/format";
import { humanize, VENDOR_TYPE_LABEL } from "@/lib/registration";
import { formatTime } from "../MenuItemCard";
import { PageLoader, Spinner } from "../Spinner";
import { Details, StatusPill } from "./ui";

type Obj = Record<string, unknown>;
type Profile = { user: Obj } & Record<string, Obj>;

const s = (v: unknown) => (v === null || v === undefined || v === "" ? undefined : String(v));
const yesNo = (v: unknown) => (v === undefined || v === null ? undefined : v ? "Yes" : "No");

function addressLine(a: unknown) {
  const x = (a ?? {}) as Obj;
  return [x.addressLine1, x.addressLine2, x.city, x.state, x.postalCode].filter(Boolean).join(", ") || undefined;
}

function hours(e: Obj) {
  if (!e.openingTime && !e.closingTime) return "Open 24 hours";
  return `${formatTime(e.openingTime)} - ${formatTime(e.closingTime)}`;
}

function entityDetails(kind: OnboardingKind, e: Obj): [string, React.ReactNode][] {
  const bank = (e.bankAccount ?? null) as Obj | null;
  const common: [string, React.ReactNode][] = [
    ["Address", addressLine(e.address)],
    ["Bank account", bank ? `${s(bank.accountHolderName)} · ${s(bank.accountNumber)} · ${s(bank.ifsc)}` : undefined],
    ["Registered", formatDateTime(s(e.createdAt))],
    ["Verified at", formatDateTime(s(e.verifiedAt))],
  ];
  const location: [string, React.ReactNode][] =
    e.latitude != null
      ? [
          [
            "Location",
            <a
              key="map"
              href={`https://www.google.com/maps?q=${e.latitude},${e.longitude}`}
              target="_blank"
              rel="noreferrer"
              className="text-blue-600 hover:underline"
            >
              {Number(e.latitude).toFixed(5)}, {Number(e.longitude).toFixed(5)} ↗
            </a>,
          ],
        ]
      : [];
  const business: [string, React.ReactNode][] = [
    ["Legal name", s(e.legalName)],
    ["Business type", e.businessType ? humanize(String(e.businessType)) : undefined],
    ["PAN", s(e.pan)],
    ["GSTIN", s(e.gstin)],
    ["FSSAI licence", e.fssaiLicenceNumber ? `${e.fssaiLicenceNumber} (valid until ${s(e.fssaiLicenceExpiresOn)})` : undefined],
  ];

  switch (kind) {
    case "food-vendors":
      return [
        ["Outlet", s(e.outletName)],
        ["Type", e.vendorType ? (VENDOR_TYPE_LABEL[String(e.vendorType)] ?? humanize(String(e.vendorType))) : undefined],
        ["Food", e.foodPreference ? humanize(String(e.foodPreference)) : undefined],
        ["Cuisines", (e.cuisines as string[] | undefined)?.join(", ")],
        ["Preparation time", e.avgPreparationMinutes ? `${e.avgPreparationMinutes} min` : undefined],
        ["Minimum order", e.minOrderAmount != null ? formatPrice(Number(e.minOrderAmount)) : undefined],
        ["Packaging charge", e.packagingCharge != null ? formatPrice(Number(e.packagingCharge)) : undefined],
        ["Hours", hours(e)],
        ["Accepting orders", yesNo(e.acceptingOrders)],
        ...business,
        ...location,
        ...common,
      ];
    case "fulfilment-centers":
      return [
        ["Center", `${s(e.centerName)}${e.centerCode ? ` (${e.centerCode})` : ""}`],
        ["Delivery radius", e.serviceRadiusKm != null ? `${e.serviceRadiusKm} km` : undefined],
        ["Storage area", e.storageAreaSqFt != null ? `${Number(e.storageAreaSqFt).toLocaleString("en-IN")} sq ft` : undefined],
        ["Chilled / frozen storage", `${yesNo(e.hasChilledStorage)} / ${yesNo(e.hasFrozenStorage)}`],
        ["Dispatch time", e.avgDispatchMinutes ? `${e.avgDispatchMinutes} min` : undefined],
        ["Max orders per hour", s(e.maxOrdersPerHour)],
        ["Hours", hours(e)],
        ["Accepting orders", yesNo(e.acceptingOrders)],
        ...business,
        ...location,
        ...common,
      ];
    case "delivery-partners":
      return [["Business", s(e.businessName)], ["Partner code", s(e.partnerCode)], ...business, ...common];
    case "delivery-persons": {
      const vehicles = (e.vehicles as Obj[] | undefined) ?? [];
      const partners = (e.partners as Obj[] | undefined) ?? [];
      return [
        ["Engagement", e.engagementType ? humanize(String(e.engagementType)) : undefined],
        ["Date of birth", s(e.dateOfBirth)],
        ["Gender", e.gender ? humanize(String(e.gender)) : undefined],
        ["Emergency contact", [s(e.emergencyContactName), s(e.emergencyContactPhone)].filter(Boolean).join(" · ") || undefined],
        ["Availability", e.availabilityStatus ? humanize(String(e.availabilityStatus)) : undefined],
        ["Rating / deliveries", `${e.rating ?? "-"} / ${e.totalDeliveries ?? 0}`],
        [
          "Vehicles",
          vehicles.length
            ? vehicles
                .map((v) => `${humanize(String(v.vehicleType))}${v.registrationNumber ? ` ${v.registrationNumber}` : ""} (${humanize(String(v.verificationStatus ?? ""))})`)
                .join(", ")
            : "None",
        ],
        ["Partners", partners.length ? partners.map((p) => `${p.businessName} (${humanize(String(p.status))})`).join(", ") : undefined],
        ...common,
      ];
    }
  }
}

function DocumentRow({ doc, onDecide, busy }: { doc: AdminDocument; onDecide: (status: "VERIFIED" | "REJECTED", reason?: string) => void; busy: boolean }) {
  return (
    <li className="flex flex-wrap items-center gap-3 px-5 py-3">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-medium text-gray-900">
          {humanize(doc.documentType)} <StatusPill status={doc.status} />
        </p>
        <p className="text-xs text-gray-500">
          {[doc.documentNumber, doc.expiresOn && `expires ${doc.expiresOn}`, doc.contentType].filter(Boolean).join(" · ")}
        </p>
        {doc.rejectionReason && <p className="text-xs text-red-600">Rejected: {doc.rejectionReason}</p>}
      </div>
      {doc.fileUrl && (
        <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-sm text-blue-600 hover:underline">
          View <FaArrowUpRightFromSquare className="h-3 w-3" />
        </a>
      )}
      <div className="flex gap-2">
        <button
          onClick={() => onDecide("VERIFIED")}
          disabled={busy || doc.status === "VERIFIED"}
          className="rounded-full bg-green-600 px-3 py-1 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-40"
        >
          Verify
        </button>
        <button
          onClick={() => {
            const reason = window.prompt("Reason for rejecting this document:");
            if (reason?.trim()) onDecide("REJECTED", reason.trim());
          }}
          disabled={busy || doc.status === "REJECTED"}
          className="rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-40"
        >
          Reject
        </button>
      </div>
    </li>
  );
}

export default function OnboardingDetail() {
  const params = useParams<{ kind: string; id: string }>();
  const kind = isOnboardingKind(params.kind) ? params.kind : null;
  const id = params.id;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(() => {
    if (!kind) return Promise.resolve();
    return api<Profile>(`/v1/admin/${kind}/${id}`)
      .then(setProfile)
      .catch((e) => setError(errorMessage(e)));
  }, [kind, id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!kind) return <p className="text-red-600">Unknown account type.</p>;
  if (error) {
    return (
      <div className="space-y-4">
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
        <Link href={`/admin/onboarding?kind=${kind}`} className="text-blue-600 hover:underline">
          Back
        </Link>
      </div>
    );
  }
  if (!profile) return <PageLoader />;

  const cfg = ONBOARDING[kind];
  const entity = profile[cfg.entityKey] ?? {};
  const user = profile.user ?? {};
  const docs = (entity.documents as AdminDocument[] | undefined) ?? [];
  const status = String(entity.verificationStatus ?? "PENDING");
  const pendingDocs = docs.filter((d) => d.status === "PENDING").length;

  const decideDocument = async (doc: AdminDocument, decision: "VERIFIED" | "REJECTED", reason?: string) => {
    setBusy(true);
    try {
      await api(`/v1/admin/${kind}/${id}/documents/${doc.id}`, { method: "PATCH", body: { status: decision, reason } });
      toast.success(`Document ${decision === "VERIFIED" ? "verified" : "rejected"}`);
      await load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const decide = async (decision: VerificationStatus) => {
    if ((decision === "REJECTED" || decision === "SUSPENDED") && !note.trim()) {
      toast.error("Add a note explaining the decision.");
      return;
    }
    setBusy(true);
    try {
      setProfile(await api<Profile>(`/v1/admin/${kind}/${id}/verification`, { method: "PATCH", body: { status: decision, note: note.trim() || undefined } }));
      setNote("");
      toast.success(`Status changed to ${humanize(decision)}`);
    } catch (e) {
      toast.error(e instanceof ApiError && e.code === "DOCUMENTS_PENDING_REVIEW" ? "Review all documents first (at least one must be verified)." : errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Link href={`/admin/onboarding?kind=${kind}`} className="inline-flex items-center gap-2 text-sm text-blue-600 hover:underline">
        <FaArrowLeft /> {cfg.label}
      </Link>

      <section className="card flex flex-wrap items-center gap-4">
        {Boolean(entity.logoUrl ?? entity.imageUrl ?? entity.profilePhotoUrl) && (
          // eslint-disable-next-line @next/next/no-img-element -- signed / external upload URLs
          <img src={String(entity.logoUrl ?? entity.imageUrl ?? entity.profilePhotoUrl)} alt="" className="h-16 w-16 rounded-xl object-cover" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-wide text-gray-500">{cfg.singular}</p>
          <h1 className="text-2xl font-bold text-gray-900">{cfg.name(entity, user) || "(no name)"}</h1>
          <p className="text-sm text-gray-500">
            {[s(user.fullName), s(user.email), s(user.phone)].filter(Boolean).join(" · ")}
          </p>
        </div>
        <StatusPill status={status} />
        {s(entity.verificationNote) && <p className="w-full text-sm text-gray-600">Note: {s(entity.verificationNote)}</p>}
      </section>

      <section className="card space-y-4">
        <h2 className="font-bold text-gray-900">Decision</h2>
        <p className="text-sm text-gray-500">
          Approving needs every document reviewed and at least one verified. Rejecting or suspending a merchant also stops it accepting
          orders.
        </p>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          rows={2}
          placeholder="Note to the applicant (required for reject / suspend)"
          className="input h-auto py-2"
        />
        <div className="flex flex-wrap gap-2">
          <button onClick={() => decide("ACTIVE")} disabled={busy || status === "ACTIVE"} className="btn-primary h-10 bg-green-600 text-sm hover:bg-green-700">
            {busy && <Spinner className="h-4 w-4" />} Approve
          </button>
          <button onClick={() => decide("REJECTED")} disabled={busy || status === "REJECTED"} className="btn-outline h-10 text-sm text-red-600">
            Reject
          </button>
          <button onClick={() => decide("SUSPENDED")} disabled={busy || status === "SUSPENDED"} className="btn-outline h-10 text-sm">
            Suspend
          </button>
          {status !== "PENDING" && (
            <button onClick={() => decide("PENDING")} disabled={busy} className="btn-outline h-10 text-sm">
              Back to pending
            </button>
          )}
        </div>
        {pendingDocs > 0 && <p className="text-sm text-amber-700">{pendingDocs} document(s) still need review.</p>}
      </section>

      <section className="card p-0">
        <h2 className="border-b border-gray-100 px-5 py-4 font-bold text-gray-900">Documents ({docs.length})</h2>
        {docs.length === 0 ? (
          <p className="px-5 py-4 text-sm text-gray-500">No documents uploaded.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {docs.map((d) => (
              <DocumentRow key={d.id} doc={d} busy={busy} onDecide={(st, reason) => decideDocument(d, st, reason)} />
            ))}
          </ul>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold text-gray-900">Details</h2>
        <Details items={entityDetails(kind, entity)} />
      </section>
    </div>
  );
}
