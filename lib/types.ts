export type Role =
  | "CUSTOMER"
  | "DELIVERY_PARTNER"
  | "DELIVERY_PERSON"
  | "FOOD_VENDOR"
  | "FULFILMENT_CENTER"
  | "RESTAURANT_OWNER"
  | "SUPPORT_AGENT"
  | "ADMIN";

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  role: Role;
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: User;
}

export type AddressLabel = "HOME" | "WORK" | "OTHER";

export interface Address {
  id: string;
  label: AddressLabel;
  addressLine1: string;
  addressLine2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  postalCode: string;
  countryCode?: string;
  latitude?: number | null;
  longitude?: number | null;
  isDefault: boolean;
  createdAt?: string;
}

export type AddressInput = Omit<Address, "id" | "isDefault" | "createdAt"> & { isDefault?: boolean };

export type Gender = "MALE" | "FEMALE" | "OTHER" | "PREFER_NOT_TO_SAY";

/** GET / PATCH /v1/customers/me */
export interface CustomerProfile {
  user: User;
  customer: {
    id: string;
    dateOfBirth?: string | null;
    gender?: Gender | null;
    preferredLanguage?: string | null;
    marketingOptIn: boolean;
    termsAcceptedAt?: string | null;
    addresses: Address[];
    createdAt?: string;
  };
}

/** GET /v1/customers/me/{grocery|food}-orders/{orderId}/tracking */
export interface OrderTracking {
  orderId: string;
  orderNumber: string;
  orderType: "GROCERY" | "FOOD";
  status: string;
  phase: "WAITING_FOR_RIDER" | "RIDER_TO_PICKUP" | "RIDER_TO_CUSTOMER" | "ARRIVED" | "DELIVERED" | "CLOSED" | string;
  liveTracking: boolean;
  rider?: { id: string; name: string; phone?: string; photoUrl?: string } | null;
  riderLocation?: { latitude: number; longitude: number; updatedAt?: string; stale: boolean } | null;
  pickup?: { name?: string; latitude: number; longitude: number } | null;
  destination?: { address?: string; latitude: number; longitude: number } | null;
  distanceToCustomerKm?: number | null;
  etaMinutes?: number | null;
  assignedAt?: string | null;
  pickedUpAt?: string | null;
  pollAfterSeconds?: number | null;
}

export interface PhoneVerification {
  verificationId: string;
  phone: string;
  status: "PENDING" | "VERIFIED";
  expiresAt: string;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface CatalogStore {
  id: string;
  centerName: string;
  imageUrl?: string | null;
  city?: string | null;
  openingTime?: string | null;
  closingTime?: string | null;
  openNow: boolean;
  distanceKm?: number | null;
  estimatedDeliveryMinutes?: number | null;
}

export interface GroceryCategory {
  id: string;
  parentId?: string | null;
  name: string;
  description?: string | null;
  displayOrder: number;
  active: boolean;
  imageUrl?: string | null;
  productCount: number;
  subcategories: GroceryCategory[];
}

export interface CatalogProduct {
  id: string;
  categoryId: string;
  name: string;
  brand?: string | null;
  description?: string | null;
  quantityValue?: number | null;
  unit?: string | null;
  packSize?: string | null;
  foodType?: string | null;
  price: number;
  mrp?: number | null;
  discountPercent?: number | null;
  inStock: boolean;
  fewLeft: boolean;
  maxOrderQuantity: number;
  tags: string[];
  imageUrl?: string | null;
}

export type OrderKind = "grocery" | "food";

/** Normalised bill (see lib/cart.ts normalizeBill); the API uses totalAmount or grandTotal. */
export interface Bill {
  itemTotal: number;
  mrpTotal?: number;
  savings?: number;
  deliveryFee: number;
  handlingFee?: number;
  packagingCharge?: number;
  platformFee?: number;
  totalAmount: number;
  minOrderValue?: number;
  amountToFreeDelivery?: number;
}

/** Normalised cart line (see lib/cart.ts for the mapping from the API response). */
export interface CartItem {
  /** Id used for PUT / DELETE: productId for grocery, cartItemId for food */
  lineId: string;
  /** Grocery productId or food menuItemId */
  productId: string;
  variantId?: string | null;
  variantName?: string | null;
  name: string;
  brand?: string | null;
  packSize?: string | null;
  foodType?: string | null;
  imageUrl?: string | null;
  unitPrice: number;
  unitMrp?: number | null;
  quantity: number;
  lineTotal: number;
  available: boolean;
  maxOrderQuantity?: number;
  issue?: string | null;
}

export interface Cart {
  /** Dark store (grocery) or restaurant (food) */
  merchant?: { id: string; name: string } | null;
  items: CartItem[];
  itemCount: number;
  bill?: Bill | null;
  canCheckout: boolean;
  issues: string[];
}

export type PaymentMethod = "ONLINE" | "CASH_ON_DELIVERY";

export interface OrderItem {
  key: string;
  name: string;
  detail?: string | null;
  imageUrl?: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

/** Grocery or food order details, normalised by lib/orders.ts. */
export interface Order {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  merchantName: string;
  items: OrderItem[];
  itemCount: number;
  bill: Bill;
  deliveryAddress?: {
    name?: string;
    phone?: string;
    addressLine1?: string;
    addressLine2?: string;
    landmark?: string;
    city?: string;
    state?: string;
    postalCode?: string;
  };
  customerNote?: string;
  paymentExpiresAt?: string;
  placedAt?: string;
  estimatedReadyAt?: string;
  cancelReason?: string;
  deliveryOtp?: string;
  deliveryPartner?: { id: string; name: string; phone?: string; photoUrl?: string };
  deliveryFailureReason?: string;
  createdAt: string;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  storeName?: string;
  restaurantName?: string;
  itemCount: number;
  totalAmount: number;
  createdAt: string;
}

export interface CatalogVendor {
  id: string;
  outletName: string;
  vendorType?: string;
  foodPreference?: "PURE_VEG" | "NON_VEG" | "VEG_AND_NON_VEG" | string;
  cuisines: string[];
  logoUrl?: string | null;
  coverImageUrl?: string | null;
  address?: { addressLine1?: string; addressLine2?: string; city?: string; state?: string; postalCode?: string };
  openingTime?: string | null;
  closingTime?: string | null;
  openNow: boolean;
  avgPreparationMinutes?: number | null;
  minOrderAmount?: number | null;
  packagingCharge?: number | null;
  distanceKm?: number | null;
  estimatedDeliveryMinutes?: number | null;
}

export interface MenuVariant {
  id: string;
  name: string;
  price: number;
  mrp?: number | null;
  discountPercent?: number | null;
  inStock: boolean;
  defaultVariant: boolean;
  displayOrder: number;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description?: string | null;
  foodType?: "VEG" | "NON_VEG" | "EGG" | string | null;
  price: number;
  mrp?: number | null;
  discountPercent?: number | null;
  serves?: number | null;
  preparationMinutes?: number | null;
  tags: string[];
  bestseller: boolean;
  recommended: boolean;
  inStock: boolean;
  available: boolean;
  /** Vendor view only: hidden dishes are not listed to customers */
  active?: boolean;
  displayOrder: number;
  imageUrl?: string | null;
  variants: MenuVariant[];
}

export interface MenuCategory {
  id: string;
  name: string;
  description?: string | null;
  displayOrder: number;
  /** Vendor view only: hidden categories are not listed to customers */
  active?: boolean;
  itemCount: number;
  items: MenuItem[];
}

export interface Menu {
  vendorId: string;
  itemCount: number;
  categories: MenuCategory[];
}

export interface FoodItemSearchResult {
  item: MenuItem;
  vendor: CatalogVendor;
}
export interface RazorpayOptions {
  keyId: string;
  razorpayOrderId: string;
  amount: number;
  currency?: string;
  name?: string;
  description?: string;
  prefill?: { name?: string; email?: string; contact?: string };
}

export interface DeliveryLocation {
  latitude: number;
  longitude: number;
  addressLine1?: string;
  addressLine2?: string;
  landmark?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  accuracyMeters?: number;
}

export interface CheckoutRequest {
  addressId?: string;
  deliveryLocation?: DeliveryLocation;
  paymentMethod: PaymentMethod;
  customerNote?: string;
}
