"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  FaBasketShopping,
  FaBell,
  FaBowlFood,
  FaChartPie,
  FaMotorcycle,
  FaStore,
  FaTruckFast,
  FaUserCheck,
  FaUsers,
  FaUtensils,
} from "react-icons/fa6";
import { api } from "@/lib/api";
import { ONBOARDING, type OnboardingKind, type PendingSummary } from "@/lib/admin";
import { useAuth } from "@/store/auth";
import { PageLoader } from "../Spinner";
import { useRequireAuth } from "../useRequireAuth";

const ONBOARDING_ICONS: Record<OnboardingKind, React.ReactNode> = {
  "food-vendors": <FaUtensils />,
  "fulfilment-centers": <FaStore />,
  "delivery-partners": <FaTruckFast />,
  "delivery-persons": <FaMotorcycle />,
};

function NavLink({ href, active, icon, children, badge }: { href: string; active: boolean; icon: React.ReactNode; children: React.ReactNode; badge?: number }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
        active ? "bg-blue-600 text-white" : "text-gray-700 hover:bg-gray-100"
      }`}
    >
      <span className="w-4">{icon}</span>
      <span className="flex-1">{children}</span>
      {badge ? (
        <span className={`rounded-full px-2 text-xs font-bold ${active ? "bg-white text-blue-700" : "bg-amber-400 text-gray-900"}`}>{badge}</span>
      ) : null}
    </Link>
  );
}

function Sidebar() {
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, setPending] = useState<PendingSummary | null>(null);

  // Refresh the "waiting for review" badges on every admin navigation.
  useEffect(() => {
    api<PendingSummary>("/v1/admin/onboarding/pending-summary")
      .then(setPending)
      .catch(() => undefined);
  }, [pathname]);

  const onboardingKind = pathname.startsWith("/admin/onboarding") ? (pathname.split("/")[3] ?? params.get("kind")) : null;
  const orderType = pathname.startsWith("/admin/orders") ? (pathname.split("/")[3] ?? params.get("type") ?? "grocery") : null;

  return (
    <nav className="space-y-5" aria-label="Admin menu">
      <div className="space-y-1">
        <NavLink href="/admin" active={pathname === "/admin"} icon={<FaChartPie />}>
          Dashboard
        </NavLink>
      </div>
      <div className="space-y-1">
        <p className="px-3 text-xs font-semibold uppercase tracking-wide text-gray-400">
          <FaUserCheck className="mr-1 inline" /> Approvals
        </p>
        {(Object.keys(ONBOARDING) as OnboardingKind[]).map((k) => (
          <NavLink
            key={k}
            href={`/admin/onboarding?kind=${k}`}
            active={onboardingKind === k}
            icon={ONBOARDING_ICONS[k]}
            badge={pending?.[ONBOARDING[k].pendingKey]}
          >
            {ONBOARDING[k].label}
          </NavLink>
        ))}
      </div>
      <div className="space-y-1">
        <p className="px-3 text-xs font-semibold uppercase tracking-wide text-gray-400">Orders</p>
        <NavLink href="/admin/orders?type=grocery" active={orderType === "grocery"} icon={<FaBasketShopping />}>
          Grocery orders
        </NavLink>
        <NavLink href="/admin/orders?type=food" active={orderType === "food"} icon={<FaBowlFood />}>
          Food orders
        </NavLink>
      </div>
      <div className="space-y-1">
        <p className="px-3 text-xs font-semibold uppercase tracking-wide text-gray-400">Platform</p>
        <NavLink href="/admin/users" active={pathname.startsWith("/admin/users")} icon={<FaUsers />}>
          Users &amp; roles
        </NavLink>
        <NavLink href="/admin/notifications" active={pathname.startsWith("/admin/notifications")} icon={<FaBell />}>
          Notifications
        </NavLink>
      </div>
    </nav>
  );
}

/** Admin-only area: requires sign-in with role ADMIN. */
export default function AdminShell({ children }: { children: React.ReactNode }) {
  const { ready, user } = useRequireAuth();
  const logout = useAuth((s) => s.logout);

  if (!ready || !user) return <PageLoader label="Checking access..." />;

  if (user.role !== "ADMIN") {
    return (
      <div className="card mx-auto mt-10 max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold text-gray-900">Admins only</h1>
        <p className="text-gray-600">
          You are signed in as {user.fullName} ({user.role.toLowerCase().replace(/_/g, " ")}). Sign in with an admin account to continue.
        </p>
        <button onClick={() => logout()} className="btn-primary">
          Sign out
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside className="h-fit rounded-2xl border border-gray-100 bg-white p-3 shadow-sm lg:sticky lg:top-28">
        <Sidebar />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
