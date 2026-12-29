import type { AdminDocument } from "@/lib/admin";
import type { User } from "@/lib/types";

export interface PartnerProfile {
  user: User;
  partner: {
    id: string;
    partnerCode: string;
    businessName: string;
    businessType: string;
    gstin?: string | null;
    pan?: string | null;
    address?: { addressLine1?: string; addressLine2?: string; city?: string; state?: string; postalCode?: string; countryCode?: string };
    bankAccount?: { accountHolderName?: string; accountNumber?: string; ifsc?: string } | null;
    verificationStatus: string;
    verificationNote?: string | null;
    verifiedAt?: string | null;
    documents: AdminDocument[];
    createdAt?: string;
  };
}

export type RiderAssociationStatus = "PENDING" | "ACTIVE" | "REJECTED" | "ENDED";

export interface PartnerRider {
  associationId: string;
  status: RiderAssociationStatus;
  deliveryPersonId: string;
  fullName: string;
  phone?: string | null;
  city?: string | null;
  verificationStatus: string;
  availabilityStatus?: "OFFLINE" | "ONLINE" | "BUSY" | string;
  joinedAt?: string | null;
  requestedAt?: string | null;
}
