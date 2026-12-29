import { apiUpload } from "./api";

/** Which public registration endpoint a form submits to. */
export type DeliveryRegistrationType =
  | "delivery-partner"
  | "delivery-person"
  | "direct-delivery-person"
  | "food-vendor"
  | "fulfilment-center";

export const REGISTRATION: Record<
  DeliveryRegistrationType,
  { title: string; short: string; description: string; endpoint: string; icon: string }
> = {
  "delivery-partner": {
    title: "Delivery partner",
    short: "Fleet / logistics company",
    description: "Register your company or fleet. Riders join you with your partner code once you are approved.",
    endpoint: "/v1/delivery-partners/register",
    icon: "🏢",
  },
  "delivery-person": {
    title: "Partner rider",
    short: "Ride with a delivery partner",
    description: "Deliver as part of a delivery partner's fleet. Enter their partner code now or join one later.",
    endpoint: "/v1/delivery-persons/register",
    icon: "🛵",
  },
  "direct-delivery-person": {
    title: "Direct rider",
    short: "Ride directly with us",
    description: "Work directly for the platform without a partner. A vehicle and a bank account for payouts are required.",
    endpoint: "/v1/delivery-persons/register/direct",
    icon: "🏍️",
  },
  "food-vendor": {
    title: "Food vendor (Hotel / Restaurant)",
    short: "Hotel, restaurant, cloud kitchen, café...",
    description:
      "List your hotel or restaurant on Insta Food. You need an FSSAI licence and PAN; your menu is added after approval.",
    endpoint: "/v1/food-vendors/register",
    icon: "🏨",
  },
  "fulfilment-center": {
    title: "Grocery fulfilment center",
    short: "Dark store / grocery warehouse",
    description:
      "Run an Insta Grocery dark store that delivers in minutes. You need GSTIN, PAN and an FSSAI licence; products and stock are added after approval.",
    endpoint: "/v1/fulfilment-centers/register",
    icon: "🏬",
  },
};

/** UI labels for the API's vendorType values; hotels register as RESTAURANT (the API has no separate hotel type). */
export const VENDOR_TYPE_LABEL: Record<string, string> = {
  RESTAURANT: "Hotel / Restaurant",
  CLOUD_KITCHEN: "Cloud kitchen",
  CAFE: "Café",
  BAKERY: "Bakery",
  SWEET_SHOP: "Sweet shop",
  HOME_KITCHEN: "Home kitchen",
  FOOD_TRUCK: "Food truck",
  CATERER: "Caterer",
};

export const VENDOR_TYPES = [
  "RESTAURANT",
  "CLOUD_KITCHEN",
  "CAFE",
  "BAKERY",
  "SWEET_SHOP",
  "HOME_KITCHEN",
  "FOOD_TRUCK",
  "CATERER",
] as const;
export const FOOD_PREFERENCES = ["PURE_VEG", "NON_VEG", "VEG_AND_NON_VEG"] as const;
export const MERCHANT_DOCUMENT_TYPES = [
  "FSSAI_LICENCE",
  "GST_CERTIFICATE",
  "PAN_CARD",
  "SHOP_ESTABLISHMENT_LICENCE",
  "TRADE_LICENCE",
  "FIRE_NOC",
  "LEASE_AGREEMENT",
  "CANCELLED_CHEQUE",
  "MENU",
  "STOREFRONT_PHOTO",
  "OTHER",
] as const;
export const CUISINE_SUGGESTIONS = [
  "North Indian",
  "South Indian",
  "Chinese",
  "Biryani",
  "Pizza",
  "Burgers",
  "Desserts",
  "Bakery",
  "Beverages",
  "Street Food",
  "Healthy",
  "Continental",
];

export const BUSINESS_TYPES = ["INDIVIDUAL", "PROPRIETORSHIP", "PARTNERSHIP", "LLP", "PRIVATE_LIMITED", "PUBLIC_LIMITED"] as const;
export const GENDERS = ["MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY"] as const;
export const VEHICLE_TYPES = ["BICYCLE", "ELECTRIC_BICYCLE", "SCOOTER", "ELECTRIC_SCOOTER", "MOTORCYCLE", "CAR"] as const;
/** Bicycles do not need a registration number. */
export const NON_MOTORIZED = new Set(["BICYCLE", "ELECTRIC_BICYCLE"]);
export const PARTNER_DOCUMENT_TYPES = ["GST_CERTIFICATE", "PAN_CARD", "BUSINESS_REGISTRATION", "CANCELLED_CHEQUE", "OTHER"] as const;
export const PERSON_DOCUMENT_TYPES = [
  "AADHAAR",
  "PAN_CARD",
  "DRIVING_LICENCE",
  "VEHICLE_RC",
  "VEHICLE_INSURANCE",
  "POLICE_VERIFICATION",
  "OTHER",
] as const;

export const humanize = (value: string) =>
  value
    .toLowerCase()
    .split("_")
    .map((w) => (["llp", "gst", "pan", "rc", "fssai", "noc"].includes(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(" ");

/** Validation patterns copied from the API's request schemas. */
export const PATTERNS = {
  password: /^(?=.*[A-Za-z])(?=.*\d)\S.*\S$/,
  postalCode: /^[A-Za-z0-9][A-Za-z0-9 -]{2,9}$/,
  pan: /^[A-Za-z]{5}[0-9]{4}[A-Za-z]$/,
  gstin: /^[0-9]{2}[A-Za-z]{5}[0-9]{4}[A-Za-z][1-9A-Za-z][Zz][0-9A-Za-z]$/,
  accountNumber: /^\d{9,18}$/,
  ifsc: /^[A-Za-z]{4}0[A-Za-z0-9]{6}$/,
  vehicleNumber: /^[A-Za-z0-9 -]{4,20}$/,
  partnerCode: /^[A-Za-z0-9]{4,12}$/,
  fssai: /^\d{14}$/,
  email: /^\S+@\S+\.\S+$/,
};

export function isAdult(dateOfBirth: string): boolean {
  const dob = new Date(`${dateOfBirth}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return false;
  const now = new Date();
  const eighteen = new Date(dob.getFullYear() + 18, dob.getMonth(), dob.getDate());
  return eighteen <= now;
}

export type UploadPurpose = "REGISTRATION_DOCUMENT" | "PROFILE_PHOTO" | "BUSINESS_LOGO" | "BUSINESS_IMAGE";

const IMAGE = { maxBytes: 5 * 1024 * 1024, accept: "image/jpeg,image/png,image/webp" };
export const UPLOAD_LIMITS: Record<UploadPurpose, { maxBytes: number; accept: string }> = {
  REGISTRATION_DOCUMENT: { maxBytes: 10 * 1024 * 1024, accept: "application/pdf,image/jpeg,image/png,image/webp" },
  PROFILE_PHOTO: IMAGE,
  BUSINESS_LOGO: IMAGE,
  BUSINESS_IMAGE: IMAGE,
};

export interface StoredFile {
  fileId: string;
  purpose: UploadPurpose;
  contentType: string;
  sizeBytes: number;
  originalFilename: string;
  url?: string;
}

/** Uploads a KYC file before the account exists (needs the verified phone's verificationId). */
export function uploadRegistrationFile(file: File, purpose: UploadPurpose, phoneVerificationId: string) {
  const { maxBytes, accept } = UPLOAD_LIMITS[purpose];
  if (file.size > maxBytes) throw new Error(`${file.name} is larger than ${maxBytes / 1024 / 1024} MB.`);
  if (!accept.split(",").includes(file.type)) throw new Error(`${file.name}: unsupported file type.`);
  const form = new FormData();
  form.append("file", file);
  return apiUpload<StoredFile>("/v1/uploads/registration", form, { purpose, phoneVerificationId });
}

export interface OnboardingStatus {
  accountType: string;
  accountId: string;
  displayName?: string;
  status: "PENDING" | "ACTIVE" | "REJECTED" | "SUSPENDED" | string;
  canOperate: boolean;
  verificationNote?: string;
  message?: string;
}
