"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaBuilding, FaChartPie, FaFileLines, FaRightFromBracket, FaUsers } from "react-icons/fa6";
import { api } from "@/lib/api";
import type { OnboardingStatus } from "@/lib/registration";
import { useAuth } from "@/store/auth";
import { PageLoader } from "../Spinner";
import { useRequireAuth } from "../useRequireAuth";
import { StatusPill } from "../admin/ui";

const MENU = [
  { href: "/partner", label: "Dashboard", icon: <FaChartPie />, exact: true },
  { href: "/partner/riders", label: "Riders", icon: <FaUsers /> },
  { href: "/partner/profile", label: "Business profile", icon: <FaBuilding /> },
  { href: "/partner/documents", label: "Documents", icon: <FaFileLines /> },
];

interface PartnerContext {
  onboarding: OnboardingStatus | null;
  refreshOnboarding: () => Promise<void>;
}

const Ctx = createContext<PartnerContext>({ onboarding: null, refreshOnboarding: async () => {} });

/** Approval status of the signed-in partner (riders can only be managed once ACTIVE). */
export const usePartner = () => useContext(Ctx);

/** Delivery-partner portal: requires sign-in with role DELIVERY_PARTNER. */
export default function PartnerShell({ children }: { children: React.ReactNode }) {
  const { ready, user } = useRequireAuth();
  const logout = useAuth((s) => s.logout);
  const pathname = usePathname();
  const router = useRouter();
  const [onboarding, setOnboarding] = useState<OnboardingStatus | null>(null);
  const isPartner = ready && user?.role === "DELIVERY_PARTNER";

  const refreshOnboarding = async () => {
    setOnboarding(await api<OnboardingStatus>("/v1/me/onboarding-status").catch(() => null));
  };

  useEffect(() => {
    if (!isPartner) return;
    api<OnboardingStatus>("/v1/me/onboarding-status")
      .then(setOnboarding)
      .catch(() => undefined);
  }, [isPartner, pathname]);

  if (!ready || !user) return <PageLoader label="Checking access..." />;

  if (!isPartner) {
    return (
      <div className="card mx-auto mt-10 max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold text-gray-900">Delivery partners only</h1>
        <p className="text-gray-600">Sign in with a delivery partner account to manage your fleet.</p>
        <Link href="/join/delivery-partner" className="btn-outline">
          Register as a delivery partner
        </Link>
      </div>
    );
  }

  const signOut = async () => {
    await logout();
    toast.success("Signed out");
    router.push("/");
  };

  return (
    <Ctx.Provider value={{ onboarding, refreshOnboarding }}>
      <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
        <aside className="h-fit rounded-2xl border border-gray-100 bg-white p-3 shadow-sm lg:sticky lg:top-28">
          <div className="mb-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-3 text-white">
            <p className="text-xs uppercase tracking-wide text-indigo-100">Delivery partner</p>
            <p className="truncate font-semibold">{onboarding?.displayName ?? user.fullName}</p>
            {onboarding && (
              <span className="mt-1 inline-block">
                <StatusPill status={onboarding.status} />
              </span>
            )}
          </div>
          <nav className="space-y-1" aria-label="Partner menu">
            {MENU.map((m) => {
              const active = m.exact ? pathname === m.href : pathname.startsWith(m.href);
              return (
                <Link
                  key={m.href}
                  href={m.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    active ? "bg-indigo-50 text-indigo-700" : "text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  <span className={`w-4 ${active ? "text-indigo-600" : "text-gray-400"}`}>{m.icon}</span>
                  {m.label}
                </Link>
              );
            })}
            <button onClick={signOut} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-100">
              <span className="w-4 text-gray-400">
                <FaRightFromBracket />
              </span>
              Logout
            </button>
          </nav>
        </aside>
        <div className="min-w-0 space-y-5">
          {onboarding && !onboarding.canOperate && (
            <div
              className={`rounded-2xl p-4 text-sm ${
                onboarding.status === "REJECTED" || onboarding.status === "SUSPENDED" ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"
              }`}
            >
              <p className="font-semibold">
                {onboarding.status === "PENDING"
                  ? "Your account is waiting for approval"
                  : onboarding.status === "REJECTED"
                    ? "Your registration was rejected"
                    : "Your account is suspended"}
              </p>
              <p>{onboarding.message ?? "Riders can join your fleet once an admin approves your account."}</p>
              {onboarding.verificationNote && <p className="mt-1">Note from our team: {onboarding.verificationNote}</p>}
            </div>
          )}
          {children}
        </div>
      </div>
    </Ctx.Provider>
  );
}
