"use client";

import { FaBookOpen, FaFileLines, FaReceipt, FaStore } from "react-icons/fa6";
import { VENDOR_API, type FoodVendorProfile } from "@/lib/vendor";
import MerchantShell, { useMerchant, type MerchantConfig } from "../MerchantShell";

const CONFIG: MerchantConfig<FoodVendorProfile> = {
  role: "FOOD_VENDOR",
  apiBase: VENDOR_API,
  kicker: "Restaurant",
  gradient: "from-orange-500 to-rose-500",
  activeItem: "bg-orange-50 text-orange-700",
  activeIcon: "text-orange-600",
  menu: [
    { href: "/vendor", label: "Orders", icon: <FaReceipt />, match: (p) => p === "/vendor" || p.startsWith("/vendor/orders"), ordersBadge: true },
    { href: "/vendor/menu", label: "Menu", icon: <FaBookOpen />, match: (p) => p.startsWith("/vendor/menu") },
    { href: "/vendor/outlet", label: "Outlet settings", icon: <FaStore />, match: (p) => p.startsWith("/vendor/outlet") },
    { href: "/vendor/documents", label: "Documents", icon: <FaFileLines />, match: (p) => p.startsWith("/vendor/documents") },
  ],
  displayName: (p) => p.vendor.outletName,
  imageUrl: (p) => p.vendor.logoUrl,
  acceptingOrders: (p) => p.vendor.acceptingOrders,
  notAllowed: {
    title: "Restaurants only",
    text: "Sign in with a food vendor account to manage your outlet.",
    registerHref: "/join/food-vendor",
    registerLabel: "Register your hotel / restaurant",
  },
  pendingText: "Set up your menu now - you can open for orders once an admin approves your outlet.",
};

export const useVendor = () => useMerchant<FoodVendorProfile>();

/** Restaurant / food vendor portal: requires role FOOD_VENDOR. */
export default function VendorShell({ children }: { children: React.ReactNode }) {
  return <MerchantShell config={CONFIG}>{children}</MerchantShell>;
}
