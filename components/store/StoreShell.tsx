"use client";

import { FaBoxesStacked, FaFileLines, FaGear, FaReceipt, FaSitemap } from "react-icons/fa6";
import { STORE_API, type FulfilmentCenterProfile } from "@/lib/store";
import MerchantShell, { useMerchant, type MerchantConfig } from "../MerchantShell";

const CONFIG: MerchantConfig<FulfilmentCenterProfile> = {
  role: "FULFILMENT_CENTER",
  apiBase: STORE_API,
  kicker: "Fulfilment center",
  gradient: "from-blue-600 to-cyan-500",
  activeItem: "bg-blue-50 text-blue-700",
  activeIcon: "text-blue-600",
  menu: [
    { href: "/store", label: "Orders", icon: <FaReceipt />, match: (p) => p === "/store" || p.startsWith("/store/orders"), ordersBadge: true },
    { href: "/store/products", label: "Products & stock", icon: <FaBoxesStacked />, match: (p) => p.startsWith("/store/products") },
    { href: "/store/categories", label: "Categories", icon: <FaSitemap />, match: (p) => p.startsWith("/store/categories") },
    { href: "/store/settings", label: "Store settings", icon: <FaGear />, match: (p) => p.startsWith("/store/settings") },
    { href: "/store/documents", label: "Documents", icon: <FaFileLines />, match: (p) => p.startsWith("/store/documents") },
  ],
  displayName: (p) => p.center.centerName,
  imageUrl: (p) => p.center.imageUrl,
  acceptingOrders: (p) => p.center.acceptingOrders,
  notAllowed: {
    title: "Fulfilment centers only",
    text: "Sign in with a fulfilment center account to manage your dark store.",
    registerHref: "/join/fulfilment-center",
    registerLabel: "Register a fulfilment center",
  },
  pendingText: "Add your categories and products now - you can open for orders once an admin approves your center.",
};

export const useStoreCenter = () => useMerchant<FulfilmentCenterProfile>();

/** Grocery fulfilment center (dark store) portal: requires role FULFILMENT_CENTER. */
export default function StoreShell({ children }: { children: React.ReactNode }) {
  return <MerchantShell config={CONFIG}>{children}</MerchantShell>;
}
