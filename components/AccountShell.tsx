"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { FaBasketShopping, FaBowlFood, FaHeadset, FaLocationDot, FaRightFromBracket, FaUser } from "react-icons/fa6";
import { useAuth } from "@/store/auth";
import { useSupport } from "@/store/support";
import { PageLoader } from "./Spinner";
import { useRequireAuth } from "./useRequireAuth";

const MENU = [
  { href: "/account", label: "Profile info", icon: <FaUser />, match: (p: string) => p === "/account" },
  { href: "/account/addresses", label: "Addresses", icon: <FaLocationDot />, match: (p: string) => p.startsWith("/account/addresses") },
  { href: "/orders", label: "Grocery orders", icon: <FaBasketShopping />, match: (p: string) => p.startsWith("/orders") },
  { href: "/food/orders", label: "Food orders", icon: <FaBowlFood />, match: (p: string) => p.startsWith("/food/orders") },
];

/** Customer "My account" area: sidebar menu + signed-in customer guard. */
export default function AccountShell({ children }: { children: React.ReactNode }) {
  const { ready, user } = useRequireAuth();
  const logout = useAuth((s) => s.logout);
  const pathname = usePathname();
  const router = useRouter();

  if (!ready || !user) return <PageLoader />;

  if (user.role !== "CUSTOMER") {
    return (
      <div className="card mx-auto mt-10 max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold text-gray-900">Customer account only</h1>
        <p className="text-gray-600">This page is for customer accounts.</p>
        {user.role === "ADMIN" && (
          <Link href="/admin" className="btn-primary">
            Go to admin
          </Link>
        )}
      </div>
    );
  }

  const signOut = async () => {
    await logout();
    toast.success("Signed out");
    router.push("/");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
      <aside className="h-fit rounded-2xl border border-gray-100 bg-white p-3 shadow-sm lg:sticky lg:top-28">
        <div className="mb-2 flex items-center gap-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-500 px-4 py-3 text-white">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20 text-lg font-bold">
            {user.fullName.trim()[0]?.toUpperCase() ?? "?"}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-semibold">{user.fullName}</span>
            <span className="block truncate text-xs text-blue-100">{user.email}</span>
          </span>
        </div>
        <nav className="space-y-1" aria-label="My account">
          {MENU.map((m) => {
            const active = m.match(pathname);
            return (
              <Link
                key={m.href}
                href={m.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  active ? "bg-blue-50 text-blue-700" : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                <span className={`w-4 ${active ? "text-blue-600" : "text-gray-400"}`}>{m.icon}</span>
                {m.label}
              </Link>
            );
          })}
          <button
            onClick={() => useSupport.getState().setOpen(true)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-100"
          >
            <span className="w-4 text-gray-400">
              <FaHeadset />
            </span>
            Help &amp; support
          </button>
          <button onClick={signOut} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-100">
            <span className="w-4 text-gray-400">
              <FaRightFromBracket />
            </span>
            Logout
          </button>
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
