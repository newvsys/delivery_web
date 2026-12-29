"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { humanize } from "@/lib/registration";
import { useAuth } from "@/store/auth";
import { Details, StatusPill } from "../admin/ui";
import { PageLoader, Spinner } from "../Spinner";
import type { PartnerProfile as Profile } from "./types";

/** Masks all but the last 4 digits of an account number. */
const mask = (v?: string) => (v ? `•••• ${v.slice(-4)}` : undefined);

export default function PartnerProfile() {
  const router = useRouter();
  const logoutAll = useAuth((s) => s.logoutAll);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    api<Profile>("/v1/delivery-partners/me")
      .then(setProfile)
      .catch((e) => toast.error(errorMessage(e)));
  }, []);

  if (!profile) return <PageLoader />;
  const { user: u, partner: p } = profile;
  const a = p.address;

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

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">Business profile</h1>

      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-gray-900">{p.businessName}</h2>
          <StatusPill status={p.verificationStatus} />
        </div>
        <Details
          items={[
            ["Partner code", <span key="code" className="font-mono">{p.partnerCode}</span>],
            ["Business type", humanize(p.businessType)],
            ["PAN", p.pan],
            ["GSTIN", p.gstin ?? "Not provided"],
            ["Registered address", a ? [a.addressLine1, a.addressLine2, a.city, a.state, a.postalCode].filter(Boolean).join(", ") : undefined],
            ["Registered on", formatDateTime(p.createdAt)],
            ["Approved on", formatDateTime(p.verifiedAt)],
            ["Note from our team", p.verificationNote],
          ]}
        />
      </section>

      <section className="card space-y-4">
        <h2 className="font-bold text-gray-900">Contact person</h2>
        <Details
          items={[
            ["Name", u.fullName],
            ["Email", `${u.email}${u.emailVerified ? " ✓" : ""}`],
            ["Mobile", u.phone ? `${u.phone}${u.phoneVerified ? " ✓" : ""}` : undefined],
          ]}
        />
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold text-gray-900">Payout bank account</h2>
        {p.bankAccount ? (
          <Details
            items={[
              ["Account holder", p.bankAccount.accountHolderName],
              ["Account number", mask(p.bankAccount.accountNumber)],
              ["IFSC", p.bankAccount.ifsc],
            ]}
          />
        ) : (
          <p className="text-sm text-amber-700">No bank account on file yet. Upload a cancelled cheque under Documents and contact support to add one.</p>
        )}
        <p className="text-xs text-gray-500">To change business, tax or bank details, contact support - changes are re-verified by our team.</p>
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold text-gray-900">Security</h2>
        <p className="text-sm text-gray-600">Sign out of every device where this partner account is signed in.</p>
        <button onClick={signOutEverywhere} disabled={signingOut} className="btn-outline text-red-600">
          {signingOut && <Spinner className="h-4 w-4" />} Sign out of all devices
        </button>
      </section>
    </div>
  );
}
