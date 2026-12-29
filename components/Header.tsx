"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { FaAngleDown, FaBagShopping, FaBasketShopping, FaBowlFood, FaCartShopping, FaLocationDot, FaMagnifyingGlass, FaHandshake, FaHeadset, FaInbox, FaMotorcycle, FaRightFromBracket, FaRegUser, FaTruckFast, FaUserShield, FaUsers, FaUtensils, FaWarehouse } from "react-icons/fa6";
import { ROLE_HOME } from "@/lib/roles";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";
import { KIND, kindFromPath } from "@/lib/orders";
import type { OrderKind } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { cartStore } from "@/store/cart";
import { useLocation } from "@/store/location";
import LocationPicker from "./LocationPicker";
import { useHydrated } from "./useHydrated";

function SearchInput() {
  const params = useSearchParams();
  const kind = kindFromPath(usePathname());
  const current = params.get("q") ?? "";
  // Remount when the URL query or section changes so the box shows the active search.
  return <SearchForm key={`${kind}:${current}`} initial={current} kind={kind} />;
}

function SearchForm({ initial, kind }: { initial: string; kind: OrderKind }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = value.trim();
    if (q && q.length < 2) {
      toast("Type at least 2 characters to search.");
      return;
    }
    // The URL changes before a section switch finishes rendering, so it is the most up-to-date source.
    const home = KIND[kindFromPath(window.location.pathname)].home;
    router.push(q ? `${home}?q=${encodeURIComponent(q)}` : home);
  };

  return (
    <form onSubmit={submit} role="search" className="relative w-full">
      <FaMagnifyingGlass className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={kind === "food" ? 'Search for "biryani", "pizza", restaurants...' : 'Search for "milk", "bread", "atta"...'}
        aria-label={kind === "food" ? "Search dishes and restaurants" : "Search products"}
        className="h-11 w-full rounded-full border border-gray-200 bg-gray-50 pl-11 pr-24 text-sm outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
      />
      <button className="absolute right-1 top-1 h-9 rounded-full bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700">
        Search
      </button>
    </form>
  );
}

function SectionMenu() {
  const pathname = usePathname();
  const kind = kindFromPath(pathname);
  const role = useAuth((s) => s.user?.role);
  // Role-specific area (admin console / partner portal), shown as its own tab.
  const area = role && role !== "CUSTOMER" ? ROLE_HOME[role] : undefined;
  const inArea = !!area && !!pathname?.startsWith(area.href);
  const item = (k: OrderKind, icon: React.ReactNode) => {
    const active = k === kind && !pathname?.startsWith("/join") && !inArea;
    return (
      <Link
        href={KIND[k].home}
        aria-current={active ? "page" : undefined}
        className={`flex items-center gap-2 border-b-2 px-1 pb-2 pt-1 text-sm font-semibold transition ${
          active
            ? k === "food"
              ? "border-orange-500 text-orange-600"
              : "border-blue-600 text-blue-700"
            : "border-transparent text-gray-500 hover:text-gray-800"
        }`}
      >
        {icon} {KIND[k].label}
      </Link>
    );
  };
  return (
    <nav className="mx-auto flex max-w-screen-2xl gap-6 px-4 sm:px-6 lg:px-10" aria-label="Sections">
      {item("grocery", <FaBasketShopping />)}
      {item("food", <FaBowlFood />)}
      {area && (
        <Link
          href={area.href}
          aria-current={inArea ? "page" : undefined}
          className={`flex items-center gap-2 border-b-2 px-1 pb-2 pt-1 text-sm font-semibold transition ${
            inArea ? "border-gray-900 text-gray-900" : "border-transparent text-gray-500 hover:text-gray-800"
          }`}
        >
          {role === "ADMIN" ? (
            <FaUserShield />
          ) : role === "DELIVERY_PERSON" ? (
            <FaMotorcycle />
          ) : role === "FOOD_VENDOR" ? (
            <FaUtensils />
          ) : role === "FULFILMENT_CENTER" ? (
            <FaWarehouse />
          ) : role === "SUPPORT_AGENT" ? (
            <FaHeadset />
          ) : (
            <FaTruckFast />
          )}{" "}
          {area.label}
        </Link>
      )}
      <Link
        href="/join"
        className={`ml-auto flex items-center gap-2 border-b-2 px-1 pb-2 pt-1 text-sm font-semibold transition ${
          pathname?.startsWith("/join") ? "border-indigo-600 text-indigo-700" : "border-transparent text-gray-500 hover:text-gray-800"
        }`}
      >
        <FaHandshake /> Partner with us
      </Link>
    </nav>
  );
}

function AccountMenu() {
  const { status, user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  if (status === "loading") return <div className="h-9 w-24 animate-pulse rounded-full bg-gray-100" />;

  if (status !== "authenticated" || !user) {
    const next = pathname && pathname !== "/login" && pathname !== "/register" ? `?next=${encodeURIComponent(pathname)}` : "";
    return (
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Link href={`/login${next}`} className="flex items-center gap-2 rounded-full px-3 py-2 text-gray-700 hover:bg-gray-100">
          <FaRegUser /> Login
        </Link>
        <Link href="/register" className="hidden rounded-full border border-blue-600 px-3 py-2 text-blue-600 hover:bg-blue-50 sm:block">
          Register
        </Link>
      </div>
    );
  }

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    toast.success("Signed out");
    router.push("/");
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        aria-expanded={open}
      >
        <FaRegUser />
        <span className="hidden max-w-28 truncate sm:inline">{user.fullName.split(" ")[0]}</span>
        <FaAngleDown className={`h-3 w-3 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-2 w-64 overflow-hidden rounded-2xl border border-gray-100 bg-white text-sm text-gray-700 shadow-2xl">
            <div className="bg-gradient-to-r from-blue-600 to-indigo-500 px-4 py-3 text-white">
              <p className="truncate font-semibold">{user.fullName}</p>
              <p className="truncate text-xs text-blue-100">{user.email}</p>
            </div>
            {user.role === "ADMIN" ? (
              <>
                <Link href="/admin" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaUserShield /> Admin dashboard
                </Link>
                <Link href="/agent" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaHeadset /> Support desk
                </Link>
              </>
            ) : user.role === "SUPPORT_AGENT" ? (
              <>
                <Link href="/agent" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaHeadset /> Chats
                </Link>
                <Link href="/agent?scope=QUEUE" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaInbox /> Waiting queue
                </Link>
                <Link href="/agent/team" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaUsers /> Team
                </Link>
              </>
            ) : user.role === "DELIVERY_PARTNER" ? (
              <>
                <Link href="/partner" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaTruckFast /> Partner dashboard
                </Link>
                <Link href="/partner/riders" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaRegUser /> My riders
                </Link>
              </>
            ) : user.role === "FULFILMENT_CENTER" ? (
              <>
                <Link href="/store" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaWarehouse /> Orders
                </Link>
                <Link href="/store/products" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaBasketShopping /> Products &amp; stock
                </Link>
                <Link href="/store/settings" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaRegUser /> Store settings
                </Link>
              </>
            ) : user.role === "FOOD_VENDOR" ? (
              <>
                <Link href="/vendor" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaUtensils /> Orders
                </Link>
                <Link href="/vendor/menu" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaBowlFood /> Menu
                </Link>
                <Link href="/vendor/outlet" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaRegUser /> Outlet settings
                </Link>
              </>
            ) : user.role === "DELIVERY_PERSON" ? (
              <>
                <Link href="/rider" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaMotorcycle /> Rider dashboard
                </Link>
                <Link href="/rider/deliveries" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaBagShopping /> My deliveries
                </Link>
                <Link href="/rider/earnings" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaRegUser /> Earnings
                </Link>
              </>
            ) : (
              <>
                <Link href="/account" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaRegUser /> My profile
                </Link>
                <Link href="/account/addresses" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaLocationDot /> Addresses
                </Link>
                <Link href={KIND.grocery.ordersPage} onClick={() => setOpen(false)} className="flex items-center gap-3 border-t border-gray-100 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaBagShopping /> Grocery orders
                </Link>
                <Link href={KIND.food.ordersPage} onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 hover:text-blue-600">
                  <FaBowlFood /> Food orders
                </Link>
              </>
            )}
            <button onClick={handleLogout} className="flex w-full items-center gap-3 border-t border-gray-100 px-4 py-2.5 text-left hover:bg-blue-50 hover:text-blue-600">
              <FaRightFromBracket /> Logout
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function CartLink() {
  const kind = kindFromPath(usePathname());
  const count = cartStore(kind)((s) => s.cart.itemCount);
  return (
    <Link
      href={KIND[kind].cartPage}
      aria-label={`${KIND[kind].label} cart`}
      className="relative flex items-center gap-2 rounded-full bg-green-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-green-700"
    >
      <FaCartShopping />
      <span className="hidden sm:inline">{kind === "food" ? "Food cart" : "Cart"}</span>
      {count > 0 && (
        <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-yellow-400 px-1 text-xs font-bold text-gray-900">
          {count}
        </span>
      )}
    </Link>
  );
}

function LocationButton() {
  const location = useLocation((s) => s.location);
  const [open, setOpen] = useState(false);
  // Persisted location is only known in the browser; avoid a hydration mismatch.
  const mounted = useHydrated();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative min-w-0">
      <button onClick={() => setOpen((o) => !o)} className="flex min-w-0 max-w-56 items-center gap-2 text-left" aria-label="Change delivery location" aria-expanded={open}>
        <FaLocationDot className="shrink-0 text-orange-500" />
        <span className="min-w-0">
          <span className="block text-xs font-bold text-gray-900">Deliver to</span>
          <span className="block truncate text-xs text-gray-500">
            {mounted && location ? location.label : "Select location"}
          </span>
        </span>
        <FaAngleDown className={`h-3 w-3 shrink-0 text-gray-500 transition ${open ? "rotate-180" : ""}`} />
      </button>
      <LocationPicker anchored open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

export default function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-orange-100 bg-gradient-to-r from-orange-50 via-rose-50 to-indigo-50 backdrop-blur">
      <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center gap-x-6 gap-y-3 px-4 pb-1 pt-3 sm:px-6 lg:px-10">
        <Link href="/" className="order-1 flex shrink-0 flex-col leading-none">
          <span className="text-2xl font-extrabold tracking-tight">
            <span className="text-orange-400">{APP_NAME.slice(0, Math.ceil(APP_NAME.length / 2))}</span>
            <span className="text-indigo-500">{APP_NAME.slice(Math.ceil(APP_NAME.length / 2))}</span>
          </span>
          <span className="mt-1 hidden text-[10px] font-medium uppercase tracking-[0.2em] text-gray-500 md:block">{APP_TAGLINE}</span>
        </Link>

        <div className="order-2 hidden md:block">
          <LocationButton />
        </div>

        <div className="order-4 w-full lg:order-3 lg:w-auto lg:flex-1">
          <Suspense fallback={<div className="h-11 w-full rounded-full bg-gray-50" />}>
            <SearchInput />
          </Suspense>
        </div>

        <div className="order-3 ml-auto flex items-center gap-3 lg:order-4 lg:ml-0">
          <Suspense fallback={<div className="h-9 w-24 animate-pulse rounded-full bg-gray-100" />}>
            <AccountMenu />
          </Suspense>
          <Suspense fallback={<div className="h-9 w-20 rounded-full bg-green-600" />}>
            <CartLink />
          </Suspense>
        </div>

        <div className="order-5 w-full md:hidden">
          <LocationButton />
        </div>
      </div>
      <Suspense fallback={<div className="h-9" />}>
        <SectionMenu />
      </Suspense>
    </header>
  );
}
