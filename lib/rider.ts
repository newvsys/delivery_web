import type { AdminDocument } from "./admin";
import type { User } from "./types";

export type Availability = "OFFLINE" | "ONLINE" | "BUSY";
export type DeliveryKind = "grocery" | "food";

export interface RiderStatus {
  availabilityStatus: Availability;
  latitude?: number | null;
  longitude?: number | null;
  lastLocationAt?: string | null;
  activeDeliveries: number;
  totalDeliveries: number;
}

export interface Pickup {
  restaurantId?: string;
  restaurantName?: string;
  /** Grocery pickups may name the store differently; read with pickupName(). */
  storeName?: string;
  centerName?: string;
  name?: string;
  address?: string;
  latitude: number;
  longitude: number;
}

export const pickupName = (p?: Pickup | null) => p?.restaurantName ?? p?.storeName ?? p?.centerName ?? p?.name ?? "Pickup";

export interface Drop {
  customerName?: string;
  phone?: string;
  addressLine1?: string;
  addressLine2?: string;
  landmark?: string;
  city?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
  note?: string;
}

export interface DeliveryRequest {
  orderId: string;
  orderNumber: string;
  orderType: "GROCERY" | "FOOD";
  status: string;
  readyForPickup: boolean;
  estimatedReadyAt?: string | null;
  pickup?: Pickup | null;
  dropArea?: string | null;
  distanceToStoreKm?: number | null;
  distanceToRestaurantKm?: number | null;
  deliveryDistanceKm?: number | null;
  itemCount: number;
  paymentMethod: "ONLINE" | "CASH_ON_DELIVERY";
  amountToCollect?: number | null;
  payout?: number | null;
  placedAt?: string | null;
}

export interface RiderDelivery {
  orderId: string;
  orderNumber: string;
  orderType: "GROCERY" | "FOOD";
  status: string;
  pickup?: Pickup | null;
  storePhone?: string | null;
  restaurantPhone?: string | null;
  drop?: Drop | null;
  items?: Record<string, unknown>[];
  itemCount: number;
  paymentMethod: "ONLINE" | "CASH_ON_DELIVERY";
  paymentStatus?: string;
  amountToCollect?: number | null;
  deliveryDistanceKm?: number | null;
  payout?: number | null;
  estimatedReadyAt?: string | null;
  assignedAt?: string | null;
  packedAt?: string | null;
  readyAt?: string | null;
  pickedUpAt?: string | null;
  arrivedAt?: string | null;
  deliveredAt?: string | null;
  deliveryFailureReason?: string | null;
  cancelReason?: string | null;
}

export interface Earnings {
  from: string;
  to: string;
  deliveries: number;
  totalPayout: number;
  cashCollected: number;
}

export interface RiderVehicle {
  id: string;
  vehicleType: string;
  registrationNumber?: string | null;
  make?: string | null;
  model?: string | null;
  color?: string | null;
  insuranceExpiresOn?: string | null;
  active: boolean;
  verificationStatus: string;
}

export interface PartnerAssociation {
  id: string;
  partnerId: string;
  partnerCode: string;
  businessName: string;
  status: "PENDING" | "ACTIVE" | "REJECTED" | "ENDED";
  joinedAt?: string | null;
  endedAt?: string | null;
  createdAt?: string;
}

export interface RiderProfile {
  user: User;
  deliveryPerson: {
    id: string;
    engagementType: "DIRECT" | "PARTNER";
    dateOfBirth?: string;
    gender?: string;
    address?: { addressLine1?: string; addressLine2?: string; city?: string; state?: string; postalCode?: string };
    emergencyContactName?: string | null;
    emergencyContactPhone?: string | null;
    bankAccount?: { accountHolderName?: string; accountNumber?: string; ifsc?: string } | null;
    profilePhotoUrl?: string | null;
    verificationStatus: string;
    verificationNote?: string | null;
    availabilityStatus: Availability;
    rating?: number | null;
    totalDeliveries?: number;
    vehicles: RiderVehicle[];
    documents: AdminDocument[];
    partners: PartnerAssociation[];
    createdAt?: string;
  };
}

/** API base for a delivery of either kind (grocery and food use parallel endpoints). */
export const deliveriesApi = (kind: DeliveryKind) => `/v1/delivery-persons/me/${kind === "food" ? "food-deliveries" : "deliveries"}`;
export const requestsApi = (kind: DeliveryKind) =>
  `/v1/delivery-persons/me/${kind === "food" ? "food-delivery-requests" : "delivery-requests"}`;

export const kindOf = (orderType: string): DeliveryKind => (orderType === "FOOD" ? "food" : "grocery");

export const directionsLink = (lat?: number | null, lng?: number | null) =>
  lat != null && lng != null ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}` : undefined;

export type { PageResponse as PageResponseRider } from "./types";

/** Line items are loosely typed in the API spec; read common field names. */
export function itemLabel(item: Record<string, unknown>): { name: string; detail?: string; quantity: number } {
  const name = String(item.name ?? item.productName ?? item.itemName ?? "Item");
  const detail = [item.variantName, item.packSize, item.brand].filter(Boolean).join(" · ") || undefined;
  return { name, detail, quantity: Number(item.quantity ?? 1) };
}
