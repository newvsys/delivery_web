import type { Role } from "./types";

/** Roles that can use this web app after sign-in, and where each one lands. */
export const ROLE_HOME: Partial<Record<Role, { href: string; label: string }>> = {
  CUSTOMER: { href: "/", label: "Home" },
  ADMIN: { href: "/admin", label: "Admin" },
  DELIVERY_PARTNER: { href: "/partner", label: "Partner" },
  DELIVERY_PERSON: { href: "/rider", label: "Rider" },
  FOOD_VENDOR: { href: "/vendor", label: "Restaurant" },
  FULFILMENT_CENTER: { href: "/store", label: "Store" },
  SUPPORT_AGENT: { href: "/agent", label: "Support desk" },
};

export const canUseWebApp = (role?: Role | string) => !!role && role in ROLE_HOME;

/** Where to go after sign-in: role areas win unless `next` already points inside that area. */
export function homeFor(role: Role | string | undefined, next: string): string {
  const home = role ? ROLE_HOME[role as Role]?.href : undefined;
  if (!home || home === "/") return next;
  return next.startsWith(home) ? next : home;
}
