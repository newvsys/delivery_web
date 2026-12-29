"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import toast from "react-hot-toast";
import { FaRightFromBracket } from "react-icons/fa6";
import { ApiError, api, errorMessage } from "@/lib/api";
import type { OnboardingStatus } from "@/lib/registration";
import type { OrderSummary, PageResponse, Role } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { StatusPill } from "./admin/ui";
import { PageLoader, Spinner } from "./Spinner";
import { useRequireAuth } from "./useRequireAuth";

/** How often the shell checks for new (PLACED) orders. */
const NEW_ORDER_POLL_MS = 30000;

export interface MerchantMenuItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  match: (pathname: string) => boolean;
  /** Show the new-order count on this item */
  ordersBadge?: boolean;
}

export interface MerchantConfig<P> {
  role: Role;
  /** e.g. /v1/food-vendors/me - profile, accepting-orders and orders live under it */
  apiBase: string;
  kicker: string;
  /** Tailwind classes for the brand header gradient and the active menu item */
  gradient: string;
  activeItem: string;
  activeIcon: string;
  menu: MerchantMenuItem[];
  displayName: (profile: P) => string;
  imageUrl: (profile: P) => string | null | undefined;
  acceptingOrders: (profile: P) => boolean;
  notAllowed: {
    title: string;
    text: string;
    registerHref: string;
    registerLabel: string;
  };
  pendingText: string;
}

interface MerchantContextValue {
  profile: unknown;
  setProfile: (p: unknown) => void;
  profileError: boolean;
  reloadProfile: () => void;
  onboarding: OnboardingStatus | null;
  newOrders: number;
  refreshNewOrders: () => Promise<void>;
}

const Ctx = createContext<MerchantContextValue | null>(null);

/** Typed access to the shell state; P is the profile type of the portal (vendor / center). */
export function useMerchant<P>() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useMerchant must be used inside MerchantShell");
  return ctx as Omit<MerchantContextValue, "profile" | "setProfile"> & {
    profile: P | null;
    setProfile: (p: P) => void;
  };
}

/** Open / closed for orders (PATCH .../accepting-orders), shared by the sidebar switch and the closed banner. */
function useAcceptingToggle<P>(config: MerchantConfig<P>) {
  const { profile, setProfile, onboarding } = useMerchant<P>();
  const [busy, setBusy] = useState(false);
  const open = profile ? config.acceptingOrders(profile) : false;
  // Approved accounts only: the backend answers ACCOUNT_NOT_ACTIVE otherwise.
  const blocked = onboarding?.canOperate === false;

  const toggle = async () => {
    setBusy(true);
    try {
      setProfile(
        await api<P>(`${config.apiBase}/accepting-orders`, {
          method: "PATCH",
          body: { acceptingOrders: !open },
        }),
      );
      toast.success(
        open ? "Closed for new orders" : "Open - customers can order now",
      );
    } catch (e) {
      toast.error(
        e instanceof ApiError && e.code === "ACCOUNT_NOT_ACTIVE"
          ? "You must be approved before you can open."
          : errorMessage(e),
      );
    } finally {
      setBusy(false);
    }
  };

  return { profile, open, busy, blocked, toggle };
}

function OpenToggle<P>({ config }: { config: MerchantConfig<P> }) {
  const { profileError, reloadProfile } = useMerchant<P>();
  const { profile, open, busy, blocked, toggle } = useAcceptingToggle(config);

  if (!profile) {
    return profileError ? (
      <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
        <p className="font-semibold">
          Couldn&apos;t load your {config.kicker.toLowerCase()} settings.
        </p>
        <button
          onClick={reloadProfile}
          className="mt-1 font-semibold underline"
        >
          Try again
        </button>
      </div>
    ) : null;
  }

  return (
    <div
      className={`rounded-xl p-3 ${open ? "bg-green-50" : "bg-amber-50 ring-1 ring-amber-200"}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-gray-900">
          {open ? "Accepting orders" : "Closed for orders"}
        </span>
        <button
          role="switch"
          aria-checked={open}
          aria-label="Accepting orders"
          onClick={toggle}
          disabled={busy || (!open && blocked)}
          className={`relative h-7 w-12 rounded-full transition disabled:opacity-50 ${open ? "bg-green-500" : "bg-gray-300"}`}
        >
          <span
            className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${open ? "left-6" : "left-1"}`}
          />
          {busy && (
            <Spinner className="absolute inset-0 m-auto h-3 w-3 text-gray-700" />
          )}
        </button>
      </div>
      <p className="mt-1 text-xs text-gray-500">
        Customers only see you as open within your opening hours.
      </p>
    </div>
  );
}

/** Shown on every portal page while the business is switched off - new accounts start closed. */
function ClosedBanner<P>({ config }: { config: MerchantConfig<P> }) {
  const { profile, open, busy, blocked, toggle } = useAcceptingToggle(config);
  if (!profile || open || blocked) return null;
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
    >
      <div className="min-w-0 flex-1">
        <p className="font-semibold">You&apos;re not accepting orders yet</p>
        <p className="text-sm">
          Customers see you as closed and can&apos;t order. Switch on accepting
          orders when you&apos;re ready to start.
        </p>
      </div>
      <button
        onClick={toggle}
        disabled={busy}
        className="btn-primary h-10 shrink-0 bg-green-600 text-sm hover:bg-green-700"
      >
        {busy && <Spinner className="h-4 w-4" />} Start accepting orders
      </button>
    </div>
  );
}

/** Shared portal frame for merchants (restaurants, fulfilment centers): role guard, open toggle, new-order badge. */
export default function MerchantShell<P>({
  config,
  children,
}: {
  config: MerchantConfig<P>;
  children: React.ReactNode;
}) {
  const { ready, user } = useRequireAuth();
  const logout = useAuth((s) => s.logout);
  const pathname = usePathname();
  const router = useRouter();
  const allowed = ready && user?.role === config.role;

  const [profile, setProfile] = useState<unknown>(null);
  const [profileError, setProfileError] = useState(false);
  const [profileTick, setProfileTick] = useState(0);
  const [onboarding, setOnboarding] = useState<OnboardingStatus | null>(null);
  const [newOrders, setNewOrders] = useState(0);
  const ordersApi = `${config.apiBase}/orders`;

  const refreshNewOrders = useCallback(async () => {
    const res = await api<PageResponse<OrderSummary>>(ordersApi, {
      query: { status: "PLACED", size: 1 },
    }).catch(() => null);
    if (res) setNewOrders(res.totalElements);
  }, [ordersApi]);

  useEffect(() => {
    if (!allowed) return;
    api<P>(config.apiBase)
      .then((p) => {
        setProfile(p);
        setProfileError(false);
      })
      .catch(() => setProfileError(true));
    api<OnboardingStatus>("/v1/me/onboarding-status")
      .then(setOnboarding)
      .catch(() => undefined);
  }, [allowed, config.apiBase, profileTick]);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    const tick = () =>
      api<PageResponse<OrderSummary>>(ordersApi, {
        query: { status: "PLACED", size: 1 },
      })
        .then((res) => {
          if (!cancelled) setNewOrders(res.totalElements);
        })
        .catch(() => undefined);
    void tick();
    const timer = setInterval(() => void tick(), NEW_ORDER_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [allowed, ordersApi, pathname]);

  if (!ready || !user) return <PageLoader label="Checking access..." />;

  if (!allowed) {
    return (
      <div className="card mx-auto mt-10 max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold text-gray-900">
          {config.notAllowed.title}
        </h1>
        <p className="text-gray-600">{config.notAllowed.text}</p>
        <Link href={config.notAllowed.registerHref} className="btn-outline">
          {config.notAllowed.registerLabel}
        </Link>
      </div>
    );
  }

  const signOut = async () => {
    await logout();
    toast.success("Signed out");
    router.push("/");
  };

  const typed = profile as P | null;
  const image = typed ? config.imageUrl(typed) : null;

  return (
    <Ctx.Provider
      value={{
        profile,
        setProfile,
        profileError,
        reloadProfile: () => setProfileTick((t) => t + 1),
        onboarding,
        newOrders,
        refreshNewOrders,
      }}
    >
      <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
        <aside className="h-fit space-y-2 rounded-2xl border border-gray-100 bg-white p-3 shadow-sm lg:sticky lg:top-28">
          <div
            className={`flex items-center gap-3 rounded-xl bg-gradient-to-r px-4 py-3 text-white ${config.gradient}`}
          >
            {image && (
              // eslint-disable-next-line @next/next/no-img-element -- upload CDN URL
              <img
                src={image}
                alt=""
                className="h-10 w-10 rounded-lg bg-white object-cover"
              />
            )}
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide text-white/80">
                {config.kicker}
              </p>
              <p className="truncate font-semibold">
                {typed ? config.displayName(typed) : user.fullName}
              </p>
              {onboarding && (
                <span className="mt-1 inline-block">
                  <StatusPill status={onboarding.status} />
                </span>
              )}
            </div>
          </div>
          <OpenToggle config={config} />
          <nav className="space-y-1" aria-label={`${config.kicker} menu`}>
            {config.menu.map((m) => {
              const active = m.match(pathname);
              return (
                <Link
                  key={m.href}
                  href={m.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${active ? config.activeItem : "text-gray-700 hover:bg-gray-100"}`}
                >
                  <span
                    className={`w-4 ${active ? config.activeIcon : "text-gray-400"}`}
                  >
                    {m.icon}
                  </span>
                  <span className="flex-1">{m.label}</span>
                  {m.ordersBadge && newOrders > 0 ? (
                    <span className="animate-pulse rounded-full bg-red-500 px-2 text-xs font-bold text-white">
                      {newOrders}
                    </span>
                  ) : null}
                </Link>
              );
            })}
            <button
              onClick={signOut}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-100"
            >
              <span className="w-4 text-gray-400">
                <FaRightFromBracket />
              </span>
              Logout
            </button>
          </nav>
        </aside>
        <div className="min-w-0 space-y-5">
          <ClosedBanner config={config} />
          {onboarding && !onboarding.canOperate && (
            <div
              className={`rounded-2xl p-4 text-sm ${
                onboarding.status === "REJECTED" ||
                onboarding.status === "SUSPENDED"
                  ? "bg-red-50 text-red-800"
                  : "bg-amber-50 text-amber-900"
              }`}
            >
              <p className="font-semibold">
                {onboarding.status === "PENDING"
                  ? "Waiting for approval"
                  : onboarding.status === "REJECTED"
                    ? "Your registration was rejected"
                    : "Your account is suspended"}
              </p>
              <p>{onboarding.message ?? config.pendingText}</p>
              {onboarding.verificationNote && (
                <p className="mt-1">
                  Note from our team: {onboarding.verificationNote}
                </p>
              )}
            </div>
          )}
          {children}
        </div>
      </div>
    </Ctx.Provider>
  );
}
