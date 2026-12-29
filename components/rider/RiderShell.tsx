"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { FaBoxOpen, FaFileLines, FaIndianRupeeSign, FaMotorcycle, FaRightFromBracket, FaUser } from "react-icons/fa6";
import { ApiError, api, errorMessage } from "@/lib/api";
import type { OnboardingStatus } from "@/lib/registration";
import type { Availability, RiderStatus } from "@/lib/rider";
import { useAuth } from "@/store/auth";
import { StatusPill } from "../admin/ui";
import { PageLoader, Spinner } from "../Spinner";
import { useRequireAuth } from "../useRequireAuth";

const MENU = [
  { href: "/rider", label: "Today", icon: <FaMotorcycle />, exact: true },
  { href: "/rider/deliveries", label: "My deliveries", icon: <FaBoxOpen /> },
  { href: "/rider/earnings", label: "Earnings", icon: <FaIndianRupeeSign /> },
  { href: "/rider/profile", label: "Profile & vehicles", icon: <FaUser /> },
  { href: "/rider/documents", label: "Documents", icon: <FaFileLines /> },
];

/** Minimum gap between location pings sent to the API. */
const LOCATION_INTERVAL_MS = 15000;

interface RiderContext {
  onboarding: OnboardingStatus | null;
  duty: RiderStatus | null;
  position: GeolocationPosition | null;
  locationError: string | null;
  changingDuty: boolean;
  setDuty: (status: Exclude<Availability, "BUSY">) => Promise<void>;
  refreshDuty: () => Promise<void>;
}

const Ctx = createContext<RiderContext | null>(null);

export const useRider = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useRider must be used inside RiderShell");
  return ctx;
};

function currentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("Location is not supported by this browser."));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, (e) => reject(new Error(e.code === e.PERMISSION_DENIED ? "Allow location access to go online." : "Could not get your location.")), {
      enableHighAccuracy: true,
      timeout: 15000,
    });
  });
}

function DutyToggle() {
  const { duty, setDuty, changingDuty, onboarding } = useRider();
  if (!duty) return null;
  const onDuty = duty.availabilityStatus !== "OFFLINE";
  return (
    <div className={`rounded-xl p-3 ${onDuty ? "bg-green-50" : "bg-gray-50"}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-gray-900">
          {duty.availabilityStatus === "BUSY" ? "On a delivery" : onDuty ? "On duty" : "Off duty"}
        </span>
        <button
          role="switch"
          aria-checked={onDuty}
          aria-label="On duty"
          onClick={() => setDuty(onDuty ? "OFFLINE" : "ONLINE")}
          disabled={changingDuty || (!onDuty && onboarding?.canOperate === false)}
          className={`relative h-7 w-12 rounded-full transition disabled:opacity-50 ${onDuty ? "bg-green-500" : "bg-gray-300"}`}
        >
          <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${onDuty ? "left-6" : "left-1"}`} />
          {changingDuty && <Spinner className="absolute inset-0 m-auto h-3 w-3 text-gray-700" />}
        </button>
      </div>
      {duty.activeDeliveries > 0 && <p className="mt-1 text-xs text-gray-600">{duty.activeDeliveries} active delivery(ies)</p>}
    </div>
  );
}

/** Rider portal: requires role DELIVERY_PERSON; owns duty status and live location sharing. */
export default function RiderShell({ children }: { children: React.ReactNode }) {
  const { ready, user } = useRequireAuth();
  const logout = useAuth((s) => s.logout);
  const pathname = usePathname();
  const router = useRouter();
  const isRider = ready && user?.role === "DELIVERY_PERSON";

  const [onboarding, setOnboarding] = useState<OnboardingStatus | null>(null);
  const [duty, setDutyState] = useState<RiderStatus | null>(null);
  const [position, setPosition] = useState<GeolocationPosition | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [changingDuty, setChangingDuty] = useState(false);
  const lastSent = useRef(0);

  const refreshDuty = useCallback(async () => {
    setDutyState(await api<RiderStatus>("/v1/delivery-persons/me/duty").catch(() => null));
  }, []);

  useEffect(() => {
    if (!isRider) return;
    api<OnboardingStatus>("/v1/me/onboarding-status")
      .then(setOnboarding)
      .catch(() => undefined);
    api<RiderStatus>("/v1/delivery-persons/me/duty")
      .then(setDutyState)
      .catch(() => undefined);
  }, [isRider, pathname]);

  // Share the GPS position while on duty: used for nearby requests and the customer's live tracking.
  const onDuty = duty != null && duty.availabilityStatus !== "OFFLINE";
  useEffect(() => {
    if (!onDuty || !("geolocation" in navigator)) return;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setPosition(pos);
        setLocationError(null);
        const now = Date.now();
        if (now - lastSent.current < LOCATION_INTERVAL_MS) return;
        lastSent.current = now;
        api("/v1/delivery-persons/me/location", {
          method: "PUT",
          body: { latitude: Number(pos.coords.latitude.toFixed(6)), longitude: Number(pos.coords.longitude.toFixed(6)) },
        }).catch(() => undefined);
      },
      (e) => setLocationError(e.code === e.PERMISSION_DENIED ? "Location permission denied - customers cannot track you." : "Waiting for GPS..."),
      { enableHighAccuracy: true, maximumAge: 10000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [onDuty]);

  const setDuty = async (status: Exclude<Availability, "BUSY">) => {
    setChangingDuty(true);
    try {
      let body: Record<string, unknown> = { status };
      if (status === "ONLINE") {
        // Going online needs a location: send it with the request.
        const pos = await currentPosition();
        setPosition(pos);
        body = { ...body, latitude: Number(pos.coords.latitude.toFixed(6)), longitude: Number(pos.coords.longitude.toFixed(6)) };
        lastSent.current = Date.now();
      }
      setDutyState(await api<RiderStatus>("/v1/delivery-persons/me/duty", { method: "PUT", body }));
      toast.success(status === "ONLINE" ? "You're on duty" : "You're off duty");
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "";
      toast.error(
        code === "HAS_ACTIVE_DELIVERIES"
          ? "Finish or release your active deliveries before going off duty."
          : code === "ACCOUNT_NOT_ACTIVE"
            ? "Your account must be approved before you can go on duty."
            : errorMessage(e),
      );
    } finally {
      setChangingDuty(false);
    }
  };

  if (!ready || !user) return <PageLoader label="Checking access..." />;

  if (!isRider) {
    return (
      <div className="card mx-auto mt-10 max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold text-gray-900">Riders only</h1>
        <p className="text-gray-600">Sign in with a delivery rider account to see delivery requests.</p>
        <Link href="/join/direct-delivery-person" className="btn-outline">
          Register as a rider
        </Link>
      </div>
    );
  }

  const signOut = async () => {
    if (onDuty && !window.confirm("You are on duty. Sign out anyway? You will stay online until you go off duty.")) return;
    await logout();
    toast.success("Signed out");
    router.push("/");
  };

  return (
    <Ctx.Provider value={{ onboarding, duty, position, locationError, changingDuty, setDuty, refreshDuty }}>
      <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
        <aside className="h-fit space-y-2 rounded-2xl border border-gray-100 bg-white p-3 shadow-sm lg:sticky lg:top-28">
          <div className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 px-4 py-3 text-white">
            <p className="text-xs uppercase tracking-wide text-emerald-100">Rider</p>
            <p className="truncate font-semibold">{user.fullName}</p>
            {onboarding && (
              <span className="mt-1 inline-block">
                <StatusPill status={onboarding.status} />
              </span>
            )}
          </div>
          <DutyToggle />
          <nav className="space-y-1" aria-label="Rider menu">
            {MENU.map((m) => {
              const active = m.exact ? pathname === m.href : pathname.startsWith(m.href);
              return (
                <Link
                  key={m.href}
                  href={m.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    active ? "bg-emerald-50 text-emerald-700" : "text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  <span className={`w-4 ${active ? "text-emerald-600" : "text-gray-400"}`}>{m.icon}</span>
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
              <p>{onboarding.message ?? "You can go on duty and take deliveries once an admin approves your account."}</p>
              {onboarding.verificationNote && <p className="mt-1">Note from our team: {onboarding.verificationNote}</p>}
            </div>
          )}
          {onDuty && locationError && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{locationError}</p>}
          {children}
        </div>
      </div>
    </Ctx.Provider>
  );
}
