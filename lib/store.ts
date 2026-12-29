import type { AdminDocument } from "./admin";
import type { GroceryCategory, User } from "./types";

export const STORE_API = "/v1/fulfilment-centers/me";
export const CATALOG_API = `${STORE_API}/catalog`;

export interface FulfilmentCenter {
  id: string;
  centerCode?: string;
  centerName: string;
  serviceRadiusKm: number;
  storageAreaSqFt: number;
  hasChilledStorage: boolean;
  hasFrozenStorage: boolean;
  avgDispatchMinutes: number;
  maxOrdersPerHour?: number | null;
  legalName?: string;
  businessType?: string;
  gstin?: string;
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
  imageUrl?: string | null;
  documents: AdminDocument[];
  createdAt?: string;
}

export interface FulfilmentCenterProfile {
  user: User;
  center: FulfilmentCenter;
}

export type StorageType = "AMBIENT" | "CHILLED" | "FROZEN";
export type Unit = "G" | "KG" | "ML" | "L" | "PIECE" | "PACK";
export type StockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

export const UNITS: Unit[] = ["G", "KG", "ML", "L", "PIECE", "PACK"];
export const STORAGE_TYPES: StorageType[] = ["AMBIENT", "CHILLED", "FROZEN"];

/** Inventory view of a product (the store sees stock on hand). */
export interface StoreProduct {
  id: string;
  categoryId: string;
  name: string;
  brand?: string | null;
  description?: string | null;
  sku: string;
  barcode?: string | null;
  quantityValue: number;
  unit: Unit;
  packSize?: string;
  storageType: StorageType;
  foodType?: "VEG" | "NON_VEG" | "EGG" | null;
  price: number;
  mrp?: number | null;
  discountPercent?: number | null;
  stockQuantity: number;
  lowStockThreshold: number;
  inStock: boolean;
  lowStock: boolean;
  maxPerOrder?: number | null;
  tags: string[];
  active: boolean;
  displayOrder?: number;
  imageUrl?: string | null;
  updatedAt?: string;
}

/** Store-side grocery order lifecycle. */
export const STORE_ORDER_TABS = [
  { status: "PLACED", label: "New" },
  { status: "ACCEPTED", label: "Packing" },
  { status: "PACKED", label: "Ready for pickup" },
  { status: "OUT_FOR_DELIVERY", label: "Out for delivery" },
  { status: "DELIVERED", label: "Delivered" },
  { status: "CANCELLED", label: "Cancelled" },
  { status: "DELIVERY_FAILED", label: "Failed" },
] as const;

/** Flattens the two-level category tree into select options ("Dairy › Milk"). */
export function categoryOptions(tree: GroceryCategory[]): { id: string; label: string; parent: boolean }[] {
  return [...tree]
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .flatMap((c) => [
      { id: c.id, label: c.name, parent: true },
      ...[...(c.subcategories ?? [])].sort((a, b) => a.displayOrder - b.displayOrder).map((s) => ({ id: s.id, label: `${c.name} › ${s.name}`, parent: false })),
    ]);
}
