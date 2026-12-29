import type { AdminDocument } from "./admin";
import type { User } from "./types";

export const VENDOR_API = "/v1/food-vendors/me";

export interface FoodVendor {
  id: string;
  outletName: string;
  vendorType: string;
  foodPreference: "PURE_VEG" | "NON_VEG" | "VEG_AND_NON_VEG";
  cuisines: string[];
  avgPreparationMinutes: number;
  minOrderAmount?: number | null;
  packagingCharge?: number | null;
  legalName?: string;
  businessType?: string;
  gstin?: string | null;
  pan?: string;
  fssaiLicenceNumber?: string;
  fssaiLicenceExpiresOn?: string;
  address?: { addressLine1?: string; addressLine2?: string; city?: string; state?: string; postalCode?: string };
  latitude?: number;
  longitude?: number;
  openingTime?: unknown;
  closingTime?: unknown;
  bankAccount?: { accountHolderName?: string; accountNumber?: string; ifsc?: string } | null;
  acceptingOrders: boolean;
  verificationStatus: string;
  verificationNote?: string | null;
  verifiedAt?: string | null;
  logoUrl?: string | null;
  coverImageUrl?: string | null;
  documents: AdminDocument[];
  createdAt?: string;
}

export interface FoodVendorProfile {
  user: User;
  vendor: FoodVendor;
}

/** Vendor-side order lifecycle (food orders only). */
export const VENDOR_ORDER_TABS = [
  { status: "PLACED", label: "New" },
  { status: "ACCEPTED", label: "Preparing" },
  { status: "READY", label: "Ready for pickup" },
  { status: "OUT_FOR_DELIVERY", label: "Out for delivery" },
  { status: "DELIVERED", label: "Completed" },
  { status: "CANCELLED", label: "Cancelled" },
  { status: "DELIVERY_FAILED", label: "Failed" },
] as const;
