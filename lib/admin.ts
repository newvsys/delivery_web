import type { Role } from "./types";

export const ROLES: Role[] = [
  "CUSTOMER",
  "DELIVERY_PARTNER",
  "DELIVERY_PERSON",
  "FOOD_VENDOR",
  "FULFILMENT_CENTER",
  "RESTAURANT_OWNER",
  "SUPPORT_AGENT",
  "ADMIN",
];

export type VerificationStatus = "PENDING" | "ACTIVE" | "REJECTED" | "SUSPENDED";
export const VERIFICATION_STATUSES: VerificationStatus[] = ["PENDING", "ACTIVE", "REJECTED", "SUSPENDED"];

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  role: Role;
  status: "ACTIVE" | "DISABLED";
  emailVerified: boolean;
  phoneVerified: boolean;
  lockedUntil?: string | null;
  lastLoginAt?: string | null;
  createdAt: string;
}

export interface AdminDocument {
  id: string;
  documentType: string;
  documentNumber?: string | null;
  fileId?: string;
  fileUrl?: string | null;
  contentType?: string | null;
  expiresOn?: string | null;
  status: "PENDING" | "VERIFIED" | "REJECTED";
  rejectionReason?: string | null;
  verifiedAt?: string | null;
  createdAt?: string;
}

export interface PendingSummary {
  deliveryPartners: number;
  deliveryPersons: number;
  foodVendors: number;
  fulfilmentCenters: number;
  total: number;
}

export interface OrderStats {
  grocery: Record<string, number>;
  food: Record<string, number>;
}

export interface SupportStats {
  conversationsByStatus: Record<string, number>;
  waitingForAgent: number;
  onlineAgents: number;
  awayAgents: number;
  averageRating?: number | null;
  ratedConversations: number;
}

export interface AdminOrderSummary {
  id: string;
  orderType: "GROCERY" | "FOOD";
  orderNumber: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  merchantId?: string;
  merchantName?: string;
  customerName?: string;
  customerPhone?: string;
  city?: string;
  deliveryPersonId?: string | null;
  itemCount: number;
  totalAmount: number;
  cancelledBy?: string | null;
  placedAt?: string | null;
  deliveredAt?: string | null;
  createdAt: string;
}

export type OnboardingKind = "food-vendors" | "fulfilment-centers" | "delivery-partners" | "delivery-persons";

/** The four admin-reviewed account kinds share list / detail / verification / document endpoints. */
export const ONBOARDING: Record<
  OnboardingKind,
  {
    label: string;
    singular: string;
    /** Key of the entity inside the profile response ({ user, <entityKey> }) */
    entityKey: "vendor" | "center" | "partner" | "deliveryPerson";
    pendingKey: keyof Omit<PendingSummary, "total">;
    name: (entity: Record<string, unknown>, user: Record<string, unknown>) => string;
  }
> = {
  "food-vendors": {
    label: "Hotels / food vendors",
    singular: "Food vendor",
    entityKey: "vendor",
    pendingKey: "foodVendors",
    name: (e) => String(e.outletName ?? ""),
  },
  "fulfilment-centers": {
    label: "Fulfilment centers",
    singular: "Fulfilment center",
    entityKey: "center",
    pendingKey: "fulfilmentCenters",
    name: (e) => String(e.centerName ?? ""),
  },
  "delivery-partners": {
    label: "Delivery partners",
    singular: "Delivery partner",
    entityKey: "partner",
    pendingKey: "deliveryPartners",
    name: (e) => String(e.businessName ?? ""),
  },
  "delivery-persons": {
    label: "Riders",
    singular: "Rider",
    entityKey: "deliveryPerson",
    pendingKey: "deliveryPersons",
    name: (_e, u) => String(u.fullName ?? ""),
  },
};

export const ONBOARDING_KINDS = Object.keys(ONBOARDING) as OnboardingKind[];

export const isOnboardingKind = (v: string | null | undefined): v is OnboardingKind => !!v && v in ONBOARDING;

export const GROCERY_ORDER_STATUSES = ["PAYMENT_PENDING", "PLACED", "ACCEPTED", "PACKED", "OUT_FOR_DELIVERY", "DELIVERED", "DELIVERY_FAILED", "CANCELLED"];
export const FOOD_ORDER_STATUSES = ["PAYMENT_PENDING", "PLACED", "ACCEPTED", "READY", "OUT_FOR_DELIVERY", "DELIVERED", "DELIVERY_FAILED", "CANCELLED"];
export const PAYMENT_STATUSES = ["PENDING", "PAID", "VOID", "REFUND_PENDING", "REFUNDED"];

export function verificationClass(status: string): string {
  switch (status) {
    case "ACTIVE":
    case "VERIFIED":
      return "bg-green-100 text-green-700";
    case "REJECTED":
    case "DISABLED":
      return "bg-red-100 text-red-700";
    case "SUSPENDED":
      return "bg-gray-200 text-gray-700";
    default:
      return "bg-amber-100 text-amber-700";
  }
}

/** "2026-12-24" (date input) -> start-of-day ISO instant in the browser's time zone. */
export function dayStartIso(date: string, addDays = 0): string | undefined {
  if (!date) return undefined;
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + addDays);
  return d.toISOString();
}
