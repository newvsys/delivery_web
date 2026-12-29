# Delivery API Documentation

Base URL: `http://localhost:8080/api` (Docker Compose maps it to `http://localhost:8081/api`).
All paths below are relative to the `/api` context path.

Interactive docs while the app is running:

| Resource | URL |
|----------|-----|
| Swagger UI | `/api/swagger-ui.html` |
| OpenAPI JSON | `/api/v3/api-docs` |
| Live support chat (WebSocket / STOMP) | `/api/ws` (native), `/api/ws-sockjs` (SockJS) - see [SUPPORT_CHAT.md](SUPPORT_CHAT.md) |

The same API serves the **web app, Android app and iOS app**. Mobile apps send `X-Client-Type: ANDROID` / `IOS`.

---

## 1. Conventions

### 1.1 Required headers

| Header | Required on | Values | Purpose |
|--------|-------------|--------|---------|
| `X-Client-Type` | `/v1/auth/*`, `/v1/customers/register` | `WEB`, `IOS`, `ANDROID` | Decides how the refresh token is delivered. Missing or invalid gives `400 INVALID_CLIENT_TYPE`. |
| `X-Device-Name` | optional | free text, max 255 | Label stored with the session. Falls back to `User-Agent`. |
| `Authorization` | protected endpoints | `Bearer <accessToken>` | Access token. |
| `Content-Type` | requests with a body | `application/json` | |

### 1.2 Token delivery by client type

| | WEB | IOS / ANDROID |
|--|-----|---------------|
| Access token | JSON body (`accessToken`) | JSON body (`accessToken`) |
| Refresh token | `HttpOnly` cookie `refresh_token` (`Path=/api/v1/auth`, `SameSite=Strict`, `Secure`) | JSON body (`refreshToken`, `refreshExpiresIn`) |
| Sending it back to `/refresh` and `/logout` | Browser sends the cookie automatically (use `credentials: 'include'`). No body. | `{"refreshToken": "..."}` in the body |

Token responses include `Cache-Control: no-store`.

### 1.3 Tokens

| Token | Format | Default lifetime | Notes |
|-------|--------|------------------|-------|
| Access token | JWT (HS256) with claims `sub` (user id), `roles`, `iss`, `aud`, `iat`, `exp`, `jti` | 15 minutes | Stateless |
| Refresh token | Opaque random string (stored as a SHA-256 hash) | 30 days | Rotated on every use. Reusing an old token revokes the whole session. |

### 1.4 Roles

`CUSTOMER`, `DELIVERY_PARTNER`, `DELIVERY_PERSON`, `FOOD_VENDOR`, `FULFILMENT_CENTER`, `RESTAURANT_OWNER`, `SUPPORT_AGENT`, `ADMIN`.
Each public registration endpoint creates its own role (`/v1/customers/register` → `CUSTOMER`, `/v1/delivery-partners/register` → `DELIVERY_PARTNER`, `/v1/delivery-persons/register` and `/register/direct` → `DELIVERY_PERSON`, `/v1/food-vendors/register` → `FOOD_VENDOR`, `/v1/fulfilment-centers/register` → `FULFILMENT_CENTER`). Other roles (`SUPPORT_AGENT`, `ADMIN`, ...) are assigned by an admin with `PATCH /v1/admin/users/{userId}/role`.

Delivery partners, delivery persons, food vendors and fulfilment centers start `PENDING` after registration. They can sign in and check `GET /v1/me/onboarding-status`, but get `403 ACCOUNT_NOT_ACTIVE` on operational endpoints until an admin makes them `ACTIVE`.

### 1.5 Error format

All errors are RFC 7807 `application/problem+json` with a stable `code`:

```json
{
  "type": "about:blank",
  "title": "Conflict",
  "status": 409,
  "detail": "An account with this email already exists.",
  "instance": "/api/v1/customers/register",
  "code": "EMAIL_ALREADY_REGISTERED",
  "timestamp": "2026-12-22T08:00:00Z"
}
```

Validation errors (`400 VALIDATION_FAILED`) add an `errors` array:

```json
{
  "status": 400,
  "code": "VALIDATION_FAILED",
  "errors": [
    { "field": "email", "message": "must be a well-formed email address" },
    { "field": "acceptTerms", "message": "terms and conditions must be accepted" }
  ]
}
```

#### Error codes

| Code | HTTP | Meaning |
|------|------|---------|
| `VALIDATION_FAILED` | 400 | Request body failed validation |
| `MALFORMED_REQUEST` | 400 | Missing or malformed body, unsupported media type, etc. |
| `INVALID_CLIENT_TYPE` | 400 | `X-Client-Type` missing or invalid |
| `INVALID_PASSWORD` | 400 | Password longer than 72 bytes (BCrypt limit) |
| `OPERATION_NOT_ALLOWED` | 400 | e.g. an admin changing their own role or status |
| `PHONE_VERIFICATION_REQUIRED` / `PHONE_VERIFICATION_EXPIRED` / `INVALID_OTP` | 400 | Phone must be verified (again) with a valid OTP |
| `ADDRESS_LIMIT_REACHED` / `LIMIT_REACHED` | 400 | Maximum number of addresses / items reached |
| `INVALID_PARTNER_CODE` | 400 | No active delivery partner with this code |
| `DIRECT_RIDER_CANNOT_JOIN_PARTNER` | 400 | A direct delivery person tried to join a delivery partner |
| `INVALID_STATUS_TRANSITION` | 400 | Status change not allowed |
| `DOCUMENTS_PENDING_REVIEW` | 400 | Activation needs all documents reviewed and at least one verified |
| `INVALID_FILE` / `INVALID_FILE_REFERENCE` | 400 | Empty / unsupported file, or a `fileId` that is unknown, not yours, already used or of another purpose |
| `STORAGE_NOT_SUPPORTED` | 400 | Fulfilment center has no chilled / frozen storage |
| `CART_EMPTY` / `MIN_ORDER_VALUE_NOT_MET` | 400 | Checkout not possible |
| `ADDRESS_NOT_SERVICEABLE` | 400 | Store / restaurant does not deliver to this location |
| `INVALID_PAYMENT_SIGNATURE` | 400 | Razorpay signature could not be verified |
| `INVALID_DELIVERY_OTP` | 400 | Wrong 4-digit delivery code |
| `LOCATION_REQUIRED` | 400 | Rider must share the current location first |
| `UNAUTHORIZED` | 401 | Missing, invalid or expired access token |
| `INVALID_CREDENTIALS` | 401 | Wrong email/phone or password |
| `INVALID_REFRESH_TOKEN` | 401 | Refresh token invalid, expired, revoked or reused |
| `ACCESS_DENIED` | 403 | Authenticated but not permitted |
| `ACCOUNT_DISABLED` | 403 | Account status is not `ACTIVE` |
| `ACCOUNT_NOT_ACTIVE` | 403 | Partner / rider / vendor / center not yet approved by an admin |
| `ACCOUNT_NOT_REGISTERED` | 404 | OTP login / forgot password: no account with this e-mail or mobile |
| `ACCOUNT_HAS_NO_PHONE` | 400 | Forgot password: the account has no mobile number to send the OTP to |
| `USER_NOT_FOUND`, `PHONE_VERIFICATION_NOT_FOUND`, `ADDRESS_NOT_FOUND`, `DELIVERY_PARTNER_NOT_FOUND`, `DELIVERY_PERSON_NOT_FOUND`, `DOCUMENT_NOT_FOUND`, `PARTNER_ASSOCIATION_NOT_FOUND`, `FOOD_VENDOR_NOT_FOUND`, `FULFILMENT_CENTER_NOT_FOUND`, `MENU_CATEGORY_NOT_FOUND`, `MENU_ITEM_NOT_FOUND`, `MENU_ITEM_VARIANT_NOT_FOUND`, `GROCERY_CATEGORY_NOT_FOUND`, `GROCERY_PRODUCT_NOT_FOUND`, `CART_ITEM_NOT_FOUND`, `ORDER_NOT_FOUND`, `PAYMENT_NOT_FOUND`, `SUPPORT_CONVERSATION_NOT_FOUND`, `SUPPORT_AGENT_NOT_FOUND` | 404 | Resource not found (or not visible to the caller) |
| `GROCERY_NOT_SERVICEABLE` | 404 | No dark store serves this location |
| `EMAIL_ALREADY_REGISTERED` / `PHONE_ALREADY_REGISTERED` | 409 | |
| `ACCOUNT_ALREADY_EXISTS` | 409 | Concurrent registration or other unique-constraint conflict |
| `GSTIN_ALREADY_REGISTERED` / `VEHICLE_ALREADY_REGISTERED` / `FSSAI_LICENCE_ALREADY_REGISTERED` / `SKU_ALREADY_EXISTS` | 409 | Duplicate business identifier |
| `ALREADY_WITH_PARTNER` | 409 | Rider already has an active / pending partner |
| `MENU_CATEGORY_ALREADY_EXISTS` / `MENU_CATEGORY_NOT_EMPTY` / `GROCERY_CATEGORY_ALREADY_EXISTS` / `GROCERY_CATEGORY_NOT_EMPTY` | 409 | Category name taken / category still has items |
| `INSUFFICIENT_STOCK` / `CART_ITEMS_UNAVAILABLE` | 409 | Not enough stock / cart needs review |
| `CART_STORE_MISMATCH` / `CART_VENDOR_MISMATCH` | 409 | Cart belongs to another store / restaurant; resend with `replaceCart=true` |
| `STORE_CLOSED` / `RESTAURANT_CLOSED` | 409 | Not accepting orders now |
| `ORDER_NOT_CANCELLABLE` / `PAYMENT_NOT_PENDING` / `ORDER_STATUS_CONFLICT` | 409 | Order state does not allow the action |
| `ORDER_ALREADY_ASSIGNED` / `RIDER_OFFLINE` / `ACTIVE_DELIVERY_LIMIT_REACHED` / `ORDER_TYPE_MISMATCH` / `HAS_ACTIVE_DELIVERIES` | 409 | Rider assignment conflicts |

> **Cart issues:** `GET /v1/customers/me/grocery-cart` and `/food-cart` return `canCheckout`, `issues` (codes: `EMPTY`, `STORE_CLOSED` / `RESTAURANT_CLOSED`, `ITEMS_UNAVAILABLE`, `MIN_ORDER_VALUE_NOT_MET`) **and** `issueMessages` (`[{ "code", "message" }]`). Clients should display `issueMessages[].message` (e.g. *"Add items worth ₹26 more to place the order (minimum order ₹99)."*) instead of the raw code. The grocery minimum is `GROCERY_MIN_ORDER_VALUE` (default ₹99); the food minimum is the restaurant's `minOrderAmount`.
| `CONCURRENT_MODIFICATION` | 409 | Optimistic lock failure, retry |
| `EMAIL_NOT_CONFIGURED` | 409 | MSG91 e-mail disabled / missing auth key, domain, sender or template |
| `PUSH_NOT_CONFIGURED` | 409 | Firebase push disabled or not configured |
| `SUPPORT_CONVERSATION_CLOSED` | 409 | Support chat is closed; start a new one |
| `SUPPORT_CONVERSATION_ALREADY_ASSIGNED` | 409 | Another agent is handling the chat |
| `SUPPORT_CONVERSATION_STATE_CONFLICT` | 409 | Chat status does not allow the action (e.g. rating an open chat, too many open chats) |
| `SUPPORT_AGENT_UNAVAILABLE` | 409 | Transfer target is not online or has no free slot |
| `ACCOUNT_LOCKED` | 423 | Too many failed logins. Locked for 15 minutes after 5 failures. |
| `FILE_TOO_LARGE` | 413 | Upload exceeds the purpose's size limit |
| `OTP_LIMIT_EXCEEDED` | 429 | Too many OTP requests / attempts |
| `OTP_PROVIDER_ERROR` | 502 | MSG91 OTP unavailable or rejected the request |
| `STORAGE_UNAVAILABLE` | 502 | Cloudinary unavailable |
| `PAYMENT_GATEWAY_ERROR` | 502 | Razorpay unavailable |
| `EMAIL_PROVIDER_ERROR` | 502 | MSG91 rejected the e-mail request or could not be reached |
| `INTERNAL_ERROR` | 500 | |

---

## 2. Endpoint summary

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/v1/customers/phone-verification/send` | Public | Send an OTP (MSG91) to the mobile number |
| POST | `/v1/customers/phone-verification/resend` | Public | Resend the OTP |
| POST | `/v1/customers/phone-verification/verify` | Public | Verify the OTP |
| POST | `/v1/customers/register` | Public | Register a customer (verified phone, account, profile, optional address) and sign in |
| GET | `/v1/customers/me` | `CUSTOMER` | Customer profile with addresses |
| PATCH | `/v1/customers/me` | `CUSTOMER` | Update customer details (partial) |
| GET | `/v1/customers/me/addresses` | `CUSTOMER` | List addresses (primary first) |
| GET | `/v1/customers/me/addresses/{addressId}` | `CUSTOMER` | Get one address |
| POST | `/v1/customers/me/addresses` | `CUSTOMER` | Add an address |
| PUT | `/v1/customers/me/addresses/{addressId}` | `CUSTOMER` | Edit / update an address |
| PATCH | `/v1/customers/me/addresses/{addressId}/default` | `CUSTOMER` | Make an address primary |
| DELETE | `/v1/customers/me/addresses/{addressId}` | `CUSTOMER` | Delete an address |
| POST | `/v1/auth/register` | Public | Minimal registration (name, email, phone, password) and sign in |
| POST | `/v1/auth/login` | Public | Sign in with email or phone |
| POST | `/v1/auth/login/otp/send` | Public | Login with OTP: send an OTP to the registered mobile |
| POST | `/v1/auth/login/otp/verify` | Public | Login with OTP: verify and sign in |
| POST | `/v1/auth/password/forgot` | Public | Forgot password: send an OTP to the account's mobile (identifier: e-mail or phone) |
| POST | `/v1/auth/password/reset` | Public | Forgot password: verify the OTP and set a new password (signs out all sessions) |
| POST | `/v1/auth/refresh` | Public (refresh token) | Rotate refresh token, get a new access token |
| POST | `/v1/auth/logout` | Public (refresh token) | Revoke the current session |
| POST | `/v1/auth/logout-all` | Bearer | Revoke all sessions of the user |
| GET | `/v1/users/me` | Bearer | Current user's basic profile |
| GET | `/v1/admin/users` | `ADMIN` | List users (paginated) |
| PATCH | `/v1/admin/users/{userId}/role` | `ADMIN` | Change a user's role |
| PATCH | `/v1/admin/users/{userId}/status` | `ADMIN` | Enable or disable a user |
| GET | `/v1/admin/orders/stats` | `ADMIN` | Order counts per status (grocery and food) |
| GET | `/v1/admin/grocery-orders?status=&paymentMethod=&paymentStatus=&centerId=&deliveryPersonId=&orderNumber=&phone=&from=&to=` | `ADMIN` | Search all grocery orders (newest first), paginated |
| GET | `/v1/admin/grocery-orders/{orderId}` | `ADMIN` | Grocery order details |
| POST | `/v1/admin/grocery-orders/{orderId}/cancel` | `ADMIN` | Cancel before pickup (`reason`); stock released, payment voided / refunded, rider freed, `cancelledBy=ADMIN` |
| POST | `/v1/admin/grocery-orders/{orderId}/fail-delivery` | `ADMIN` | `OUT_FOR_DELIVERY` -> `DELIVERY_FAILED` (`reason`); online payment refunded, rider freed |
| POST | `/v1/admin/grocery-orders/{orderId}/unassign-rider` | `ADMIN` | Remove the assigned rider before pickup (another rider can accept) |
| POST | `/v1/admin/grocery-orders/{orderId}/notifications/resend` | `ADMIN` | 202; re-send the status / delivery e-mail to the customer and admins |
| GET | `/v1/admin/food-orders?status=&paymentMethod=&paymentStatus=&vendorId=&deliveryPersonId=&orderNumber=&phone=&from=&to=` | `ADMIN` | Search all food orders (newest first), paginated |
| GET | `/v1/admin/food-orders/{orderId}` | `ADMIN` | Food order details |
| POST | `/v1/admin/food-orders/{orderId}/cancel` | `ADMIN` | Cancel before pickup (`reason`); payment voided / refunded, rider freed |
| POST | `/v1/admin/food-orders/{orderId}/fail-delivery` | `ADMIN` | `OUT_FOR_DELIVERY` -> `DELIVERY_FAILED` (`reason`) |
| POST | `/v1/admin/food-orders/{orderId}/unassign-rider` | `ADMIN` | Remove the assigned rider before pickup |
| POST | `/v1/admin/food-orders/{orderId}/notifications/resend` | `ADMIN` | 202; re-send the status / delivery e-mail |
| GET | `/v1/admin/notifications/email/settings` | `ADMIN` | MSG91 e-mail settings (domain, sender, templates, admin recipients; no secrets) |
| POST | `/v1/admin/notifications/email/test` | `ADMIN` | Send a sample order e-mail (`email`, optional `templateId`, `delivered`); 409 `EMAIL_NOT_CONFIGURED`, 502 `EMAIL_PROVIDER_ERROR` |
| GET | `/v1/admin/notifications/push/settings` | `ADMIN` | Firebase push settings (`enabled`, `ready`, rider request radius) |
| POST | `/v1/admin/notifications/push/send` | `ADMIN` | Custom push (`title`, `body`, optional `data`) to `userIds` **or** every user of a `role` (e.g. `CUSTOMER`, `DELIVERY_PERSON`); returns `devices`; 409 `PUSH_NOT_CONFIGURED` |
| POST | `/v1/admin/notifications/push/orders/{orderType}/{orderId}` | `ADMIN` | Information about an order (`title`, `body`) to its `audiences`: `CUSTOMER`, `DELIVERY_PERSON`, `MERCHANT` |
| POST | `/v1/notifications/device-tokens` | Bearer (any role) | Register / refresh this device's FCM token (`token`, `platform` `WEB` / `ANDROID` / `IOS`) |
| POST | `/v1/notifications/device-tokens/unregister` | Bearer (any role) | Deactivate an FCM token (logout) |
| GET | `/v1/notifications/device-tokens` | Bearer (any role) | Active devices of the signed-in user |
| GET | `/actuator/health` | Public | Health check |
| POST | `/v1/delivery-persons/register` | Public | Register a partner rider (`engagementType=PARTNER`, optional `partnerCode`) and sign in |
| POST | `/v1/delivery-persons/register/direct` | Public | Register a direct rider (`engagementType=DIRECT`, works for the platform without a partner; `vehicle` and `bankAccount` required) and sign in |
| GET | `/v1/admin/delivery-persons?status=&engagementType=` | `ADMIN` | List riders, filter by verification status and `DIRECT` / `PARTNER` |
| POST | `/v1/food-vendors/register` | Public | Register a food vendor outlet (restaurant, cloud kitchen, ...) and sign in |
| GET | `/v1/food-vendors/me` | `FOOD_VENDOR` | Food vendor profile with documents |
| POST | `/v1/food-vendors/me/documents` | `FOOD_VENDOR` | Add a licence / business document |
| PATCH | `/v1/food-vendors/me/accepting-orders` | `FOOD_VENDOR` | Open / close the outlet for orders (opening requires approval) |
| PUT | `/v1/food-vendors/me/outlet` | `FOOD_VENDOR` | Update outlet settings (name, food preference, cuisines, prep time, min order, packaging charge, hours) |
| GET | `/v1/food-vendors/me/menu` | `FOOD_VENDOR` | Full menu incl. hidden / out-of-stock items |
| POST | `/v1/food-vendors/me/menu/categories` | `FOOD_VENDOR` | Add a menu category (max 50, unique name) |
| GET / PUT / DELETE | `/v1/food-vendors/me/menu/categories/{categoryId}` | `FOOD_VENDOR` | Get (with items) / update / delete an empty category |
| PUT | `/v1/food-vendors/me/menu/categories/order` | `FOOD_VENDOR` | Reorder all categories |
| POST | `/v1/food-vendors/me/menu/items` | `FOOD_VENDOR` | Add a dish (VEG / NON_VEG / EGG, price + optional MRP, variants, tags, photo; max 500) |
| GET / PUT / DELETE | `/v1/food-vendors/me/menu/items/{itemId}` | `FOOD_VENDOR` | Get / replace / delete a dish |
| PATCH | `/v1/food-vendors/me/menu/items/{itemId}/stock` | `FOOD_VENDOR` | Mark a dish in stock / out of stock |
| PATCH | `/v1/food-vendors/me/menu/items/{itemId}/variants/{variantId}/stock` | `FOOD_VENDOR` | Mark a variant in stock / out of stock |
| PUT / DELETE | `/v1/food-vendors/me/menu/items/{itemId}/image` | `FOOD_VENDOR` | Set (upload purpose `MENU_ITEM_IMAGE`) / remove the dish photo |
| GET | `/v1/catalog/food-vendors?latitude=&longitude=&radiusKm=&cuisine=&q=&vegOnly=&openNow=&sort=` | Public | Nearby approved outlets (open first; by `DISTANCE` or `DELIVERY_TIME`), paginated |
| GET | `/v1/catalog/food-vendors/{vendorId}?latitude=&longitude=` | Public | Outlet storefront (distance / ETA when location given) |
| GET | `/v1/catalog/food-vendors/{vendorId}/menu?vegOnly=` | Public | Listed menu; out-of-stock items last with `available=false` |
| GET | `/v1/catalog/food-vendors/{vendorId}/menu/search?q=` | Public | Search dishes within an outlet |
| GET | `/v1/catalog/food-items/search?q=&latitude=&longitude=&radiusKm=&vegOnly=` | Public | Search dishes across nearby outlets, paginated |
| POST | `/v1/fulfilment-centers/register` | Public | Register a grocery fulfilment center / dark store and sign in |
| GET | `/v1/fulfilment-centers/me` | `FULFILMENT_CENTER` | Fulfilment center profile with documents |
| POST | `/v1/fulfilment-centers/me/documents` | `FULFILMENT_CENTER` | Add a licence / business document |
| PATCH | `/v1/fulfilment-centers/me/accepting-orders` | `FULFILMENT_CENTER` | Open / close the center for orders (opening requires approval) |
| GET | `/v1/fulfilment-centers/me/catalog/categories` | `FULFILMENT_CENTER` | Category tree (incl. hidden) with product counts |
| POST | `/v1/fulfilment-centers/me/catalog/categories` | `FULFILMENT_CENTER` | Add a category / subcategory (`parentId`) |
| PUT / DELETE | `/v1/fulfilment-centers/me/catalog/categories/{categoryId}` | `FULFILMENT_CENTER` | Update / delete (empty only) a category |
| GET | `/v1/fulfilment-centers/me/catalog/products?categoryId=&q=&stockStatus=` | `FULFILMENT_CENTER` | Products with inventory, paginated (`IN_STOCK` / `LOW_STOCK` / `OUT_OF_STOCK`) |
| POST | `/v1/fulfilment-centers/me/catalog/products` | `FULFILMENT_CENTER` | Add a product (SKU) |
| GET / PUT / DELETE | `/v1/fulfilment-centers/me/catalog/products/{productId}` | `FULFILMENT_CENTER` | Get / replace / delete a product |
| PUT / DELETE | `/v1/fulfilment-centers/me/catalog/products/{productId}/image` | `FULFILMENT_CENTER` | Set / remove the product image (`GROCERY_IMAGE` upload) |
| PATCH | `/v1/fulfilment-centers/me/catalog/products/{productId}/stock` | `FULFILMENT_CENTER` | Set stock (`quantity`) or adjust it (`adjustBy`) |
| PUT | `/v1/fulfilment-centers/me/catalog/stock` | `FULFILMENT_CENTER` | Bulk set stock of many products (all or nothing) |
| GET | `/v1/catalog/grocery/store?latitude=&longitude=` | Public | Dark store serving a location (404 `GROCERY_NOT_SERVICEABLE`) |
| GET | `/v1/catalog/grocery/stores/{centerId}?latitude=&longitude=` | Public | Store details (distance / ETA when location given) |
| GET | `/v1/catalog/grocery/stores/{centerId}/categories` | Public | Listed category tree with products |
| GET | `/v1/catalog/grocery/stores/{centerId}/products?categoryId=&q=&vegOnly=&inStockOnly=&sort=` | Public | Browse / search products (in stock first), paginated |
| GET | `/v1/catalog/grocery/stores/{centerId}/products/{productId}` | Public | Product details |
| GET | `/v1/catalog/grocery/search?latitude=&longitude=&q=&vegOnly=&inStockOnly=&sort=` | Public | Search products at the store serving the location (store + paged products) |
| GET | `/v1/customers/me/grocery-cart` | `CUSTOMER` | Cart with live prices, availability, bill (item total, delivery / handling fee, savings) and `canCheckout` / `issues` |
| POST | `/v1/customers/me/grocery-cart/items` | `CUSTOMER` | Add a product (`productId`, `quantity`, `replaceCart`); 409 `CART_STORE_MISMATCH` / `INSUFFICIENT_STOCK` |
| PUT / DELETE | `/v1/customers/me/grocery-cart/items/{productId}` | `CUSTOMER` | Set quantity (0 removes) / remove a product |
| DELETE | `/v1/customers/me/grocery-cart` | `CUSTOMER` | Empty the cart |
| POST | `/v1/customers/me/grocery-orders` | `CUSTOMER` | Checkout (`addressId` **or** `deliveryLocation` = current GPS location, `paymentMethod` `ONLINE` / `CASH_ON_DELIVERY`); reserves stock; ONLINE returns Razorpay checkout options |
| GET | `/v1/customers/me/grocery-orders?status=` | `CUSTOMER` | Order history, newest first, paginated |
| GET | `/v1/customers/me/grocery-orders/{orderId}` | `CUSTOMER` | Order details |
| GET | `/v1/customers/me/grocery-orders/{orderId}/tracking` | `CUSTOMER` | Live tracking: phase, rider location (while on duty for this order), store, destination, distance, ETA, `pollAfterSeconds` |
| POST | `/v1/customers/me/grocery-orders/{orderId}/cancel` | `CUSTOMER` | Cancel until the store accepts; stock released, paid amount refunded via Razorpay |
| POST | `/v1/customers/me/grocery-orders/{orderId}/payment` | `CUSTOMER` | Razorpay checkout options to pay / retry an unpaid online order |
| POST | `/v1/customers/me/grocery-orders/{orderId}/payment/verify` | `CUSTOMER` | Verify `razorpay_order_id` / `razorpay_payment_id` / `razorpay_signature`; order becomes `PLACED` |
| POST | `/v1/customers/me/grocery-orders/{orderId}/payment/failure` | `CUSTOMER` | Report a failed checkout attempt (order stays payable until it expires) |
| POST | `/v1/payments/razorpay/webhook` | Public (HMAC `X-Razorpay-Signature`) | Razorpay events `payment.captured`, `order.paid`, `payment.failed` |
| GET | `/v1/fulfilment-centers/me/orders?status=` | `FULFILMENT_CENTER` | Store order queue (newest first, paid / COD orders only), paginated |
| GET | `/v1/fulfilment-centers/me/orders/{orderId}` | `FULFILMENT_CENTER` | Order details (items to pick, customer, assigned rider) |
| POST | `/v1/fulfilment-centers/me/orders/{orderId}/accept` | `FULFILMENT_CENTER` | `PLACED` -> `ACCEPTED`; riders can now take the delivery |
| POST | `/v1/fulfilment-centers/me/orders/{orderId}/packed` | `FULFILMENT_CENTER` | `ACCEPTED` -> `PACKED` (ready for pickup) |
| POST | `/v1/fulfilment-centers/me/orders/{orderId}/cancel` | `FULFILMENT_CENTER` | Cancel before pickup (`reason`); stock released, payment refunded, rider freed |
| GET / PUT | `/v1/delivery-persons/me/duty` | `DELIVERY_PERSON` | Duty status; go `ONLINE` (needs ACTIVE account + location) / `OFFLINE` (no active deliveries). `BUSY` is automatic |
| PUT | `/v1/delivery-persons/me/location` | `DELIVERY_PERSON` | GPS ping (nearby requests + customer live tracking) |
| GET | `/v1/delivery-persons/me/delivery-requests` | `DELIVERY_PERSON` | Unassigned ACCEPTED / PACKED orders at stores near the rider, with payout and cash to collect |
| POST | `/v1/delivery-persons/me/delivery-requests/{orderId}/accept` | `DELIVERY_PERSON` | Take the delivery; 409 `ORDER_ALREADY_ASSIGNED` / `ACTIVE_DELIVERY_LIMIT_REACHED` |
| GET | `/v1/delivery-persons/me/deliveries?active=` | `DELIVERY_PERSON` | Active deliveries (default) or history, paginated |
| GET | `/v1/delivery-persons/me/deliveries/{orderId}` | `DELIVERY_PERSON` | Pickup store, customer address / phone, items, cash to collect |
| POST | `/v1/delivery-persons/me/deliveries/{orderId}/release` | `DELIVERY_PERSON` | Give the delivery back before pickup (`reason`) |
| POST | `/v1/delivery-persons/me/deliveries/{orderId}/pickup` | `DELIVERY_PERSON` | `PACKED` -> `OUT_FOR_DELIVERY` |
| POST | `/v1/delivery-persons/me/deliveries/{orderId}/arrived` | `DELIVERY_PERSON` | Reached the customer's address |
| POST | `/v1/delivery-persons/me/deliveries/{orderId}/deliver` | `DELIVERY_PERSON` | `OUT_FOR_DELIVERY` -> `DELIVERED` with the customer's 4-digit `otp` (`cashCollected=true` for COD) |
| POST | `/v1/delivery-persons/me/deliveries/{orderId}/fail` | `DELIVERY_PERSON` | `DELIVERY_FAILED` (`reason`); online payment refunded |
| GET | `/v1/delivery-persons/me/earnings?from=&to=` | `DELIVERY_PERSON` | Delivered orders (grocery + food), rider fees and COD cash collected (dates inclusive, IST; default today) |
| GET | `/v1/customers/me/food-cart` | `CUSTOMER` | Food cart (one restaurant, separate from the grocery cart) with live prices, bill and `canCheckout` / `issues` |
| POST | `/v1/customers/me/food-cart/items` | `CUSTOMER` | Add a dish (`menuItemId`, optional `variantId` - default portion when omitted, `quantity`, `replaceCart`); 409 `CART_VENDOR_MISMATCH` |
| PUT / DELETE | `/v1/customers/me/food-cart/items/{cartItemId}` | `CUSTOMER` | Set quantity (0 removes) / remove a cart line |
| DELETE | `/v1/customers/me/food-cart` | `CUSTOMER` | Empty the food cart |
| POST | `/v1/customers/me/food-orders` | `CUSTOMER` | Food checkout (`addressId` **or** `deliveryLocation`, `paymentMethod`, `customerNote`): creates a food order only (number `F...`); the grocery cart is untouched |
| GET | `/v1/customers/me/food-orders?status=` / `/{orderId}` | `CUSTOMER` | Food order history / details (incl. `deliveryOtp`, `deliveryPartner`) |
| GET | `/v1/customers/me/food-orders/{orderId}/tracking` | `CUSTOMER` | Live tracking of the food order (same response as grocery tracking) |
| POST | `/v1/customers/me/food-orders/{orderId}/cancel` | `CUSTOMER` | Cancel until the restaurant accepts; payment refunded |
| POST | `/v1/customers/me/food-orders/{orderId}/payment` / `/payment/verify` / `/payment/failure` | `CUSTOMER` | Razorpay payment of a food order (same as grocery) |
| GET | `/v1/food-vendors/me/orders?status=` / `/{orderId}` | `FOOD_VENDOR` | Restaurant order queue (food orders only) |
| POST | `/v1/food-vendors/me/orders/{orderId}/accept` | `FOOD_VENDOR` | `PLACED` -> `ACCEPTED` (preparing; optional `preparationMinutes`); riders can now take it |
| POST | `/v1/food-vendors/me/orders/{orderId}/ready` | `FOOD_VENDOR` | `ACCEPTED` -> `READY` (ready for pickup) |
| POST | `/v1/food-vendors/me/orders/{orderId}/cancel` | `FOOD_VENDOR` | Cancel before pickup (`reason`); payment refunded, rider freed |
| GET | `/v1/delivery-persons/me/food-delivery-requests` | `DELIVERY_PERSON` | Unassigned ACCEPTED / READY food orders near the rider (empty while carrying grocery orders) |
| POST | `/v1/delivery-persons/me/food-delivery-requests/{orderId}/accept` | `DELIVERY_PERSON` | Take the food delivery; 409 `ORDER_TYPE_MISMATCH` while carrying grocery orders |
| GET | `/v1/delivery-persons/me/food-deliveries?active=` / `/{orderId}` | `DELIVERY_PERSON` | Active food deliveries / history / details |
| POST | `/v1/delivery-persons/me/food-deliveries/{orderId}/release` / `pickup` / `arrived` / `deliver` / `fail` | `DELIVERY_PERSON` | Same steps as grocery; pickup needs `READY` |
| POST | `/v1/uploads` (multipart `file`, `?purpose=`) | Bearer (any role) | Upload to Cloudinary; returns `fileId` to reference in other requests (see 7 "File uploads") |
| POST | `/v1/uploads/registration` (multipart `file`, `?purpose=&phoneVerificationId=`) | Public (verified phone) | Upload KYC documents / images before the account exists |
| GET | `/v1/me/onboarding-status` | `DELIVERY_PARTNER`, `DELIVERY_PERSON`, `FOOD_VENDOR`, `FULFILMENT_CENTER` | Approval status `PENDING` / `ACTIVE` / `REJECTED` / `SUSPENDED` with admin note |
| GET | `/v1/admin/onboarding/pending-summary` | `ADMIN` | Number of registrations waiting for review |
| POST | `/v1/delivery-partners/register` | Public | Register a delivery partner (company / fleet owner) and sign in |
| GET | `/v1/delivery-partners/me` | `DELIVERY_PARTNER` | Partner profile with documents |
| POST | `/v1/delivery-partners/me/documents` | `DELIVERY_PARTNER` | Add a business document |
| GET | `/v1/delivery-partners/me/riders?status=` | `DELIVERY_PARTNER` | Riders associated with / requesting to join, paginated |
| PATCH | `/v1/delivery-partners/me/riders/{associationId}` | `DELIVERY_PARTNER` | `ACTIVE` (approve) / `REJECTED` / `ENDED` (remove) a rider |
| GET | `/v1/delivery-persons/me` | `DELIVERY_PERSON` | Rider profile (vehicles, documents, partners) |
| POST | `/v1/delivery-persons/me/documents` | `DELIVERY_PERSON` | Add an identity / licence document |
| PUT | `/v1/delivery-persons/me/profile-photo` | `DELIVERY_PERSON` | Set the profile photo (`fileId`, upload purpose `PROFILE_PHOTO`) |
| POST | `/v1/delivery-persons/me/vehicles` | `DELIVERY_PERSON` | Add a vehicle |
| POST / DELETE | `/v1/delivery-persons/me/partner` | `DELIVERY_PERSON` | Request to join a partner (`partnerCode`) / leave or withdraw |
| PUT | `/v1/food-vendors/me/images` | `FOOD_VENDOR` | Set logo / cover image (`BUSINESS_LOGO` / `BUSINESS_IMAGE` uploads) |
| PUT | `/v1/fulfilment-centers/me/image` | `FULFILMENT_CENTER` | Set the center photo (`BUSINESS_IMAGE` upload) |
| PUT | `/v1/fulfilment-centers/me/settings` | `FULFILMENT_CENTER` | Update name, delivery radius, storage, dispatch time, capacity, hours |
| GET | `/v1/admin/delivery-partners?status=` / `/{partnerId}` | `ADMIN` | List / get delivery partners |
| PATCH | `/v1/admin/delivery-partners/{partnerId}/verification` | `ADMIN` | Approve (`ACTIVE`) / reject / suspend (needs all documents reviewed) |
| PATCH | `/v1/admin/delivery-partners/{partnerId}/documents/{documentId}` | `ADMIN` | Verify / reject a partner document |
| GET | `/v1/admin/delivery-persons/{personId}` | `ADMIN` | Get a delivery person |
| PATCH | `/v1/admin/delivery-persons/{personId}/verification` | `ADMIN` | Approve / reject / suspend a rider (also activates pending vehicles) |
| PATCH | `/v1/admin/delivery-persons/{personId}/documents/{documentId}` | `ADMIN` | Verify / reject a rider document |
| GET | `/v1/admin/food-vendors?status=` / `/v1/admin/fulfilment-centers?status=` | `ADMIN` | List vendors / centers |
| GET | `/v1/admin/food-vendors/{id}` / `/v1/admin/fulfilment-centers/{id}` | `ADMIN` | Get one |
| PATCH | `/v1/admin/food-vendors/{id}/verification` / `/v1/admin/fulfilment-centers/{id}/verification` | `ADMIN` | Approve / reject / suspend (non-approved closes the store) |
| PATCH | `/v1/admin/food-vendors/{id}/documents/{documentId}` / `/v1/admin/fulfilment-centers/{id}/documents/{documentId}` | `ADMIN` | Verify / reject a document |
| GET | `/v1/support/config` | Bearer (any role) | Live chat settings: WebSocket paths, STOMP destinations, bot name, categories |
| POST | `/v1/support/conversations` | Bearer (any role) | Start a support chat (`channel` `WEB` / `ANDROID` / `IOS`, `category`, optional order, first `message`, `requestAgent`) |
| GET | `/v1/support/conversations?activeOnly=` | Bearer (any role) | My chats, newest activity first, paginated |
| GET | `/v1/support/conversations/{id}?limit=` | Bearer (any role) | Chat with newest messages |
| GET | `/v1/support/conversations/{id}/messages?afterId=&beforeId=&limit=` | Bearer (any role) | History / catch-up after reconnect / polling |
| POST | `/v1/support/conversations/{id}/messages` | Bearer (any role) | Send (`body`, `attachmentFileId`, `quickReplyPayload`, `clientMessageId` for idempotency); returns own message + bot reply |
| POST | `/v1/support/conversations/{id}/escalate` | Bearer (any role) | Talk to a human agent |
| POST | `/v1/support/conversations/{id}/read` / `close` / `rating` | Bearer (any role) | Read receipt / close / rate 1-5 after resolve |
| GET / PUT | `/v1/support/agent/me` / `/v1/support/agent/me/status` | `SUPPORT_AGENT`, `ADMIN` | Agent profile / availability `ONLINE` / `AWAY` / `OFFLINE`, `maxConcurrentChats` |
| GET | `/v1/support/agent/agents` | `SUPPORT_AGENT`, `ADMIN` | All agents with load (transfer targets) |
| GET | `/v1/support/agent/conversations?scope=MINE\|QUEUE\|ALL&status=&category=&requesterId=` | `SUPPORT_AGENT`, `ADMIN` | Agent desk lists |
| GET | `/v1/support/agent/conversations/{id}` / `/messages` | `SUPPORT_AGENT`, `ADMIN` | Chat details / history |
| POST | `/v1/support/agent/conversations/{id}/claim` / `messages` / `read` / `transfer` / `release` / `resolve` / `close` | `SUPPORT_AGENT`, `ADMIN` | Take, reply (auto-claims), read, transfer (`agentUserId`, `note`), back to queue, resolve, close |
| GET | `/v1/admin/support/stats` | `ADMIN` | Chats by status, queue length, online / away agents, average rating |

Phone verification is also available at `/v1/phone-verification/*` (same as `/v1/customers/phone-verification/*`) for partner, rider, vendor and center registration.

Live chat real-time traffic uses STOMP over WebSocket at `/api/ws` (SockJS: `/api/ws-sockjs`) with the same Bearer token in the CONNECT frame - see [SUPPORT_CHAT.md](SUPPORT_CHAT.md).

**Food and grocery are never mixed:** food and grocery have separate carts, separate checkouts (`F...` / `G...` order numbers), separate merchant queues (restaurant / dark store) and separate rider flows. A rider carrying grocery orders does not see food delivery requests and gets 409 `ORDER_TYPE_MISMATCH` when accepting one (and vice versa). A rider carries at most `app.food.delivery.max-active-deliveries` food orders at once (default 1, so each food order is picked up and delivered on its own). Food bill = item total + restaurant packaging charge + delivery fee (`app.food.checkout.delivery-fee`, free from `free-delivery-above`) + `platform-fee`; the minimum order amount is the restaurant's `minOrderAmount`. Restaurants deliver within `app.food.checkout.delivery-radius-km`.

**Food delivery flow:** customer places the food order (`PLACED`) -> restaurant accepts (`ACCEPTED`, with `estimatedReadyAt`) -> an online rider near the restaurant accepts the food delivery request -> restaurant marks it `READY` -> rider picks up (`OUT_FOR_DELIVERY`) -> rider delivers with the customer's 4-digit OTP (`DELIVERED`).

**Grocery delivery flow:** customer places the order (`PLACED`) -> store accepts (`ACCEPTED`) -> an online rider near the store accepts the delivery request -> store packs (`PACKED`) -> rider picks up (`OUT_FOR_DELIVERY`) -> rider delivers with the 4-digit OTP shown only in the customer's app (`DELIVERED`). The customer's order response includes `deliveryOtp` and `deliveryPartner` (name, phone, live location). Rider fee = `app.grocery.delivery.rider-base-fee` + `rider-fee-per-km` x started km (store -> customer).

**Grocery payment flow (Razorpay):** `POST /grocery-orders` (ONLINE) → open Razorpay Checkout with the returned `payment` options (`key`=`keyId`, `order_id`=`razorpayOrderId`, `amount` in paise) → send the success handler response to `/payment/verify`. The webhook confirms payments even if the app never calls back. Unpaid orders are cancelled after `app.grocery.checkout.payment-timeout` (default 15 min) and their stock released; a capture arriving after cancellation is refunded automatically. Configure `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` via the environment.

---

## 3. Customers

### 3.0 Phone verification (OTP via MSG91) - required before registration

The registration form must verify the mobile number before it is submitted:

1. `POST /v1/customers/phone-verification/send` `{"phone": "+919876543210"}` sends an SMS OTP and returns `201`:
   ```json
   { "verificationId": "3f1c2a9e-5b7d-4c11-9a0e-2d6f8b4e7c10", "phone": "+919876543210", "status": "PENDING", "expiresAt": "2026-12-22T09:30:00Z" }
   ```
2. Optional: `POST /v1/customers/phone-verification/resend` `{"verificationId": "..."}` resends the OTP (max 3 times).
3. `POST /v1/customers/phone-verification/verify` `{"verificationId": "...", "otp": "1234"}` returns `200` with `"status": "VERIFIED"`.
4. Submit `POST /v1/customers/register` with the same `phone` and `phoneVerificationId` = `verificationId`. The account is created with `phoneVerified: true`.

All three endpoints are public (no bearer token, no `X-Client-Type`). A verification is valid for 15 minutes and can be used for one successful registration; if registration fails (e.g. email already registered) it stays usable.

| Code | HTTP | When |
|------|------|------|
| `PHONE_ALREADY_REGISTERED` | 409 | `send`: an account with this phone already exists |
| `INVALID_OTP` | 400 | `verify`: wrong OTP |
| `OTP_LIMIT_EXCEEDED` | 429 | more than 5 `send` per phone per hour, more than 3 resends, or 5 wrong OTPs - request a new OTP |
| `PHONE_VERIFICATION_EXPIRED` | 400 | `resend`/`verify` on an expired or already verified verification; `register` with an expired one |
| `PHONE_VERIFICATION_NOT_FOUND` | 404 | unknown `verificationId` on `resend`/`verify` |
| `PHONE_VERIFICATION_REQUIRED` | 400 | `register`: verification missing, not verified, for another phone, or already used |
| `OTP_PROVIDER_ERROR` | 502 | MSG91 is unavailable or rejected the request |

### 3.1 `POST /v1/customers/register`

Creates the user account (`users`), the customer profile (`customers`) and, if provided, the first delivery address (`customer_addresses`, marked as default) in a single transaction, then signs the customer in. Use this endpoint for customer sign-up in the apps.

**Headers:** `X-Client-Type` (required), `X-Device-Name` (optional), `Content-Type: application/json`

**Request body**

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| `fullName` | string | yes | not blank, max 100 |
| `email` | string | yes | valid email, max 254. Stored trimmed and lower-cased. |
| `phone` | string | yes | Mobile number. `9876543210`, `09876543210`, `919876543210` and `+91 98765 43210` are accepted and stored as `+919876543210` (+91 is assumed when no country code is given). Other countries: E.164 with `+`. Must be verified via OTP first (see 3.0). |
| `phoneVerificationId` | uuid | yes | `verificationId` of a successful `/v1/customers/phone-verification/verify` for the same `phone`. Single use. |
| `password` | string | yes | 8 to 64 chars, at least one letter and one digit, no leading or trailing whitespace, max 72 bytes in UTF-8 |
| `dateOfBirth` | date `YYYY-MM-DD` | no | must be in the past |
| `gender` | enum | no | `MALE`, `FEMALE`, `OTHER`, `PREFER_NOT_TO_SAY` |
| `preferredLanguage` | string | no | `en` or `hi-IN` style. Default `en`. |
| `marketingOptIn` | boolean | no | default `false` |
| `acceptTerms` | boolean | yes | must be `true` |
| `address` | object | no | see below |

`address` object

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| `label` | enum | no | `HOME`, `WORK`, `OTHER`. Default `HOME`. |
| `addressLine1` | string | yes | max 200 |
| `addressLine2` | string | no | max 200 |
| `landmark` | string | no | max 100 |
| `city` | string | yes | max 100 |
| `state` | string | yes | max 100 |
| `postalCode` | string | yes | 3 to 10 alphanumeric chars (spaces and hyphens allowed) |
| `countryCode` | string | no | ISO 3166-1 alpha-2, default `IN` |
| `latitude` | number | no | -90 to 90. Must be sent together with `longitude`. |
| `longitude` | number | no | -180 to 180. Must be sent together with `latitude`. |

**Example request**

```bash
curl -X POST http://localhost:8080/api/v1/customers/register \
  -H "Content-Type: application/json" \
  -H "X-Client-Type: ANDROID" \
  -H "X-Device-Name: Pixel 8" \
  -d '{
    "fullName": "Priya Sharma",
    "email": "priya@example.com",
    "phone": "+919876543210",
    "phoneVerificationId": "3f1c2a9e-5b7d-4c11-9a0e-2d6f8b4e7c10",
    "password": "S3cure-Passw0rd",
    "dateOfBirth": "1995-04-21",
    "gender": "FEMALE",
    "preferredLanguage": "en",
    "marketingOptIn": true,
    "acceptTerms": true,
    "address": {
      "label": "HOME",
      "addressLine1": "Flat 402, Green Residency",
      "addressLine2": "12th Main Road, Indiranagar",
      "landmark": "Near Metro Station",
      "city": "Bengaluru",
      "state": "Karnataka",
      "postalCode": "560038",
      "latitude": 12.971599,
      "longitude": 77.594566
    }
  }'
```

**Response `201 Created`** (mobile client; for `WEB` the refresh token is in the `Set-Cookie` header and `refreshToken` / `refreshExpiresIn` are omitted)

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "refreshToken": "q7Jf3...",
  "refreshExpiresIn": 2592000,
  "user": {
    "id": "7c1b6f0e-5f0a-4c2e-9d57-1a2b3c4d5e6f",
    "fullName": "Priya Sharma",
    "email": "priya@example.com",
    "phone": "+919876543210",
    "role": "CUSTOMER",
    "emailVerified": false,
    "phoneVerified": false,
    "createdAt": "2026-12-22T08:00:00Z"
  },
  "customer": {
    "id": "0b8e5a52-91c4-4b0e-8a3c-6f1d2e3a4b5c",
    "dateOfBirth": "1995-04-21",
    "gender": "FEMALE",
    "preferredLanguage": "en",
    "marketingOptIn": true,
    "termsAcceptedAt": "2026-12-22T08:00:00Z",
    "addresses": [
      {
        "id": "5d2f7c1a-3b4e-4f60-8a9b-0c1d2e3f4a5b",
        "label": "HOME",
        "addressLine1": "Flat 402, Green Residency",
        "addressLine2": "12th Main Road, Indiranagar",
        "landmark": "Near Metro Station",
        "city": "Bengaluru",
        "state": "Karnataka",
        "postalCode": "560038",
        "countryCode": "IN",
        "latitude": 12.971599,
        "longitude": 77.594566,
        "isDefault": true,
        "createdAt": "2026-12-22T08:00:00Z"
      }
    ],
    "createdAt": "2026-12-22T08:00:00Z"
  }
}
```

**Errors:** `400 VALIDATION_FAILED`, `400 INVALID_CLIENT_TYPE`, `400 INVALID_PASSWORD`, `409 EMAIL_ALREADY_REGISTERED`, `409 PHONE_ALREADY_REGISTERED`, `409 ACCOUNT_ALREADY_EXISTS`

If any step fails, nothing is saved (no account without a profile).

### 3.2 `GET /v1/customers/me`

Returns the signed-in customer's identity and profile. Requires role `CUSTOMER`. If the user registered through `/v1/auth/register` (no profile yet), an empty profile is created on first call.

**Headers:** `Authorization: Bearer <accessToken>`

**Response `200 OK`**

```json
{
  "user": {
    "id": "7c1b6f0e-5f0a-4c2e-9d57-1a2b3c4d5e6f",
    "fullName": "Priya Sharma",
    "email": "priya@example.com",
    "phone": "+919876543210",
    "role": "CUSTOMER",
    "emailVerified": false,
    "phoneVerified": false,
    "createdAt": "2026-12-22T08:00:00Z"
  },
  "customer": {
    "id": "0b8e5a52-91c4-4b0e-8a3c-6f1d2e3a4b5c",
    "dateOfBirth": "1995-04-21",
    "gender": "FEMALE",
    "preferredLanguage": "en",
    "marketingOptIn": true,
    "termsAcceptedAt": "2026-12-22T08:00:00Z",
    "addresses": [],
    "createdAt": "2026-12-22T08:00:00Z"
  }
}
```

**Errors:** `401 UNAUTHORIZED`, `403 ACCESS_DENIED` (user is not a `CUSTOMER`)

### 3.3 `PATCH /v1/customers/me` - update customer details

Bearer token, role `CUSTOMER`. Partial update: only fields present in the body are changed (`null`/missing = unchanged). Email and phone cannot be changed here. Returns the full profile (same body as 3.2).

| Field | Type | Rules |
|-------|------|-------|
| `fullName` | string | not blank, max 100 (stored trimmed) |
| `dateOfBirth` | date `YYYY-MM-DD` | must be in the past |
| `gender` | enum | `MALE`, `FEMALE`, `OTHER`, `PREFER_NOT_TO_SAY` |
| `preferredLanguage` | string | `en` or `hi-IN` style |
| `marketingOptIn` | boolean | |

```json
{ "fullName": "Priya S", "gender": "FEMALE", "preferredLanguage": "hi-IN", "marketingOptIn": true }
```

**Errors:** `400 VALIDATION_FAILED`, `401`, `403`

### 3.4 Addresses - `/v1/customers/me/addresses`

Bearer token, role `CUSTOMER`. A customer can save up to 20 addresses; exactly one is the **primary** address (`isDefault: true`):
- the first address always becomes primary,
- making an address primary unsets the previous one,
- deleting the primary address makes the oldest remaining address primary.

| Method | Path | Body | Response |
|--------|------|------|----------|
| GET | `/v1/customers/me/addresses` | - | `200` list, primary first, then oldest first |
| GET | `/v1/customers/me/addresses/{addressId}` | - | `200` address |
| POST | `/v1/customers/me/addresses` | address | `201` created address |
| PUT | `/v1/customers/me/addresses/{addressId}` | address (all fields replaced) | `200` updated address |
| PATCH | `/v1/customers/me/addresses/{addressId}/default` | - | `200` address, now primary |
| DELETE | `/v1/customers/me/addresses/{addressId}` | - | `204` |

Address body: same fields as the `address` object in 3.1, plus optional `isDefault`:
- `POST`: `isDefault: true` makes the new address primary.
- `PUT`: `isDefault: true` makes it primary; `false`/missing keeps its current primary status (to change the primary, mark another address as primary).

```json
{
  "label": "WORK",
  "addressLine1": "5th Floor, Tech Park",
  "city": "Bengaluru",
  "state": "Karnataka",
  "postalCode": "560103",
  "latitude": 12.926,
  "longitude": 77.676,
  "isDefault": true
}
```

**Errors:** `400 VALIDATION_FAILED`, `400 ADDRESS_LIMIT_REACHED`, `404 ADDRESS_NOT_FOUND` (unknown id or another customer's address), `401`, `403`

---

## 4. Authentication

### 4.1 `POST /v1/auth/register`

Minimal registration. Always creates a `CUSTOMER` user together with its customer profile (`customers` row with defaults: language `en`, no marketing opt-in, no terms acceptance, no address) in one transaction. Prefer `/v1/customers/register` for customer sign-up.

**Headers:** `X-Client-Type` (required), `X-Device-Name` (optional)

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| `fullName` | string | yes | max 100 |
| `email` | string | yes | valid email, max 254 |
| `phone` | string | no | E.164 |
| `password` | string | yes | same rules as customer registration |

**Response `201 Created`:** `AuthResponse` (see 4.6)
**Errors:** same as 3.1 except the profile-specific fields.

### 4.2 `POST /v1/auth/login`

**Headers:** `X-Client-Type` (required), `X-Device-Name` (optional)

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| `identifier` | string | yes | email address or E.164 phone number, max 254 |
| `password` | string | yes | max 128 |

```bash
curl -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" -H "X-Client-Type: IOS" \
  -d '{"identifier":"priya@example.com","password":"S3cure-Passw0rd"}'
```

**Response `200 OK`:** `AuthResponse` (see 4.6)
**Errors:** `401 INVALID_CREDENTIALS` (identical for unknown user and wrong password), `423 ACCOUNT_LOCKED`, `403 ACCOUNT_DISABLED`

### 4.2a Login with OTP (any role)

Two steps. The OTP is sent by SMS through MSG91, is valid for 15 minutes, and can be used once. To resend it, call `POST /v1/phone-verification/resend` with `{"verificationId"}`.

1. `POST /v1/auth/login/otp/send` with `{"phone": "9876543210"}` (the number must be registered).
   **Response `201`:** `{"verificationId", "maskedPhone": "+91******3210", "expiresAt"}`.
   **Errors:** `404 ACCOUNT_NOT_REGISTERED`, `403 ACCOUNT_DISABLED`, `429 OTP_LIMIT_EXCEEDED` (5 OTPs per hour per number), `502 OTP_PROVIDER_ERROR`.
2. `POST /v1/auth/login/otp/verify` with `{"verificationId", "otp": "1234"}` (send `X-Client-Type` as for `/login`).
   **Response `200`:** `AuthResponse` (see 4.6), the same as a password login. A password lockout is cleared.
   **Errors:**
   - `400 INVALID_OTP` (at most 5 attempts per OTP).
   - `400 PHONE_VERIFICATION_EXPIRED`: expired or already used.
   - `404 PHONE_VERIFICATION_NOT_FOUND`: the id is unknown, or the OTP was requested for another purpose.
   - `429 OTP_LIMIT_EXCEEDED`.
   - `403 ACCOUNT_DISABLED`.

### 4.2b Forgot password with OTP

1. `POST /v1/auth/password/forgot` with `{"identifier": "priya@example.com"}`. The identifier is the account's e-mail or mobile number, and the OTP always goes to the account's registered mobile.
   **Response `201`:** `{"verificationId", "maskedPhone", "expiresAt"}`. Show `maskedPhone` to the user.
   **Errors:** `404 ACCOUNT_NOT_REGISTERED`, `400 ACCOUNT_HAS_NO_PHONE`, `403 ACCOUNT_DISABLED`, `429 OTP_LIMIT_EXCEEDED`, `502 OTP_PROVIDER_ERROR`.
2. `POST /v1/auth/password/reset` with `{"verificationId", "otp", "newPassword"}`. `newPassword` follows the same rules as registration: 8 to 64 characters, at least one letter and one digit, and no leading or trailing space.
   **Response `204`:** the password is changed, the account is unlocked, and **all sessions on all devices are signed out**. The user then signs in with the new password.
   **Errors:** `400 INVALID_OTP`, `400 PHONE_VERIFICATION_EXPIRED`, `404 PHONE_VERIFICATION_NOT_FOUND`, `400 VALIDATION_FAILED`, `429 OTP_LIMIT_EXCEEDED`.

Each OTP is tied to its purpose (`REGISTRATION`, `LOGIN` or `PASSWORD_RESET`), so an OTP requested for one flow is rejected by the others.

### 4.3 `POST /v1/auth/refresh`

Exchanges a refresh token for a new access token and a new refresh token. The old refresh token is invalidated. Replaying an already-used token revokes the entire session. A refresh token only works for the `X-Client-Type` it was issued to.

- **WEB:** no body, the `refresh_token` cookie is used.
- **IOS / ANDROID:** body `{"refreshToken": "..."}`.

```bash
curl -X POST http://localhost:8080/api/v1/auth/refresh \
  -H "Content-Type: application/json" -H "X-Client-Type: ANDROID" \
  -d '{"refreshToken":"q7Jf3..."}'
```

**Response `200 OK`:** `AuthResponse` (see 4.6)
**Errors:** `401 INVALID_REFRESH_TOKEN`

An expired or stale `Authorization` header is ignored on this endpoint.

### 4.4 `POST /v1/auth/logout`

Revokes the session the refresh token belongs to. Idempotent: unknown tokens are ignored. Same refresh-token input as 4.3.

**Response `204 No Content`.** For `WEB` the cookie is cleared (`Max-Age=0`).

### 4.5 `POST /v1/auth/logout-all`

Revokes every session of the signed-in user on all devices.

**Headers:** `Authorization: Bearer <accessToken>`, `X-Client-Type`
**Response `204 No Content`**
**Errors:** `401 UNAUTHORIZED`

### 4.6 `AuthResponse`

| Field | Type | Notes |
|-------|------|-------|
| `accessToken` | string | JWT |
| `tokenType` | string | always `Bearer` |
| `expiresIn` | number | access token lifetime in seconds |
| `refreshToken` | string | mobile clients only |
| `refreshExpiresIn` | number | mobile clients only, seconds |
| `user` | `UserResponse` | see 5.1 |

---

## 5. Users

### 5.1 `GET /v1/users/me`

**Headers:** `Authorization: Bearer <accessToken>`

**Response `200 OK`** (`UserResponse`)

```json
{
  "id": "7c1b6f0e-5f0a-4c2e-9d57-1a2b3c4d5e6f",
  "fullName": "Priya Sharma",
  "email": "priya@example.com",
  "phone": "+919876543210",
  "role": "CUSTOMER",
  "emailVerified": false,
  "phoneVerified": false,
  "createdAt": "2026-12-22T08:00:00Z"
}
```

**Errors:** `401 UNAUTHORIZED`, `404 USER_NOT_FOUND`

---

## 6. Admin (role `ADMIN`)

All endpoints require `Authorization: Bearer <accessToken>` of an admin. Others get `403 ACCESS_DENIED`.

### 6.1 `GET /v1/admin/users`

Paginated user list.

| Query param | Default | Notes |
|-------------|---------|-------|
| `page` | `0` | zero-based |
| `size` | `20` | max 100 |
| `sort` | `createdAt,desc` | e.g. `email,asc` |

**Response `200 OK`**

```json
{
  "content": [
    {
      "id": "7c1b6f0e-5f0a-4c2e-9d57-1a2b3c4d5e6f",
      "fullName": "Priya Sharma",
      "email": "priya@example.com",
      "phone": "+919876543210",
      "role": "CUSTOMER",
      "status": "ACTIVE",
      "emailVerified": false,
      "phoneVerified": false,
      "lockedUntil": null,
      "lastLoginAt": "2026-12-22T08:05:00Z",
      "createdAt": "2026-12-22T08:00:00Z"
    }
  ],
  "page": 0,
  "size": 20,
  "totalElements": 1,
  "totalPages": 1
}
```

### 6.2 `PATCH /v1/admin/users/{userId}/role`

Changes the role and signs the user out of all sessions, so the new role applies from the next login. An admin cannot change their own role (`400 OPERATION_NOT_ALLOWED`).

Body: `{ "role": "SUPPORT_AGENT" }` where `role` is any role from 1.4 (`CUSTOMER`, `DELIVERY_PARTNER`, `DELIVERY_PERSON`, `FOOD_VENDOR`, `FULFILMENT_CENTER`, `RESTAURANT_OWNER`, `SUPPORT_AGENT`, `ADMIN`). Use `SUPPORT_AGENT` for live chat agents.

**Response `200 OK`:** `AdminUserResponse` (see 6.1 item)
**Errors:** `400 VALIDATION_FAILED`, `400 OPERATION_NOT_ALLOWED`, `404 USER_NOT_FOUND`

### 6.3 `PATCH /v1/admin/users/{userId}/status`

Enables or disables an account. Disabling revokes all sessions. Re-enabling clears the login lock. An admin cannot change their own status.

Body: `{ "status": "DISABLED" }` where `status` is `ACTIVE` or `DISABLED`.

**Response `200 OK`:** `AdminUserResponse`
**Errors:** `400 VALIDATION_FAILED`, `400 OPERATION_NOT_ALLOWED`, `404 USER_NOT_FOUND`

---

## 7. Operations

### `GET /actuator/health`

Public health check, also at `/actuator/health/liveness` and `/actuator/health/readiness`. Used by the Docker `HEALTHCHECK`.

### Checkout to the current location

Send `deliveryLocation` instead of `addressId` (exactly one of them, otherwise 400 `VALIDATION_FAILED`). Only
`latitude` / `longitude` are required; send the reverse-geocoded address and flat / landmark when available. The
location is checked against the store / restaurant delivery radius (400 `ADDRESS_NOT_SERVICEABLE`) and snapshotted
on the order; it is not saved to the address book.

```json
POST /v1/customers/me/grocery-orders
{
  "deliveryLocation": {
    "latitude": 12.971599, "longitude": 77.594566,
    "addressLine1": "12, MG Road", "addressLine2": "Flat 4B", "landmark": "Opp. City Mall",
    "city": "Bengaluru", "state": "Karnataka", "postalCode": "560001", "accuracyMeters": 15
  },
  "paymentMethod": "CASH_ON_DELIVERY",
  "customerNote": "Call on arrival"
}
```

### Live rider tracking

`GET /v1/customers/me/{grocery|food}-orders/{orderId}/tracking` - poll every `pollAfterSeconds` (10 s while the rider
is on the way, 30 s while waiting for a rider, `null` once finished). The rider app keeps sending
`PUT /v1/delivery-persons/me/location`; the rider's position is only shared while `liveTracking=true`
(rider assigned and the order not yet delivered / failed / cancelled). `stale=true` when the rider has not reported a
position for 2 minutes.

```json
{
  "orderId": "...", "orderNumber": "G261223-K7M2QX", "orderType": "GROCERY", "status": "OUT_FOR_DELIVERY",
  "phase": "RIDER_TO_CUSTOMER", "liveTracking": true,
  "rider": { "id": "...", "name": "Ravi", "phone": "+919876543210", "photoUrl": "https://..." },
  "riderLocation": { "latitude": 12.9701, "longitude": 77.5911, "updatedAt": "2026-12-23T10:15:02Z", "stale": false },
  "pickup": { "name": "FreshMart Indiranagar", "latitude": 12.9784, "longitude": 77.6408 },
  "destination": { "address": "Flat 4B, 12, MG Road, Opp. City Mall, Bengaluru", "latitude": 12.9716, "longitude": 77.5946 },
  "distanceToCustomerKm": 0.41, "etaMinutes": 2,
  "assignedAt": "...", "pickedUpAt": "...", "pollAfterSeconds": 10
}
```

Phases: `WAITING_FOR_RIDER` -> `RIDER_TO_PICKUP` -> `RIDER_TO_CUSTOMER` -> `ARRIVED` -> `DELIVERED` (or `CLOSED` when
cancelled / failed / unpaid). The ETA is a rough estimate (straight-line distance x 1.3 at 20 km/h, plus remaining
food preparation time).

### Order notifications

**E-mail (MSG91)** - customer + `ADMIN_NOTIFICATION_EMAILS` on every status change; delivery confirmation template on `DELIVERED`.

**Push (Firebase Cloud Messaging)** - every app registers its FCM token via `POST /v1/notifications/device-tokens`
after sign-in. Enable with `FIREBASE_ENABLED=true` and `FIREBASE_SERVICE_ACCOUNT_FILE=file:/path/to/service-account.json`.

| Event | Customer | Delivery person | Store / restaurant | Admins |
|-------|----------|-----------------|--------------------|--------|
| `PLACED` | Order placed | - | New order, please accept | yes |
| `ACCEPTED` | Packing / preparing | New delivery request (free riders near the store, if no rider yet) | - | yes |
| Rider accepted | Delivery partner assigned | - | Rider will pick up | yes |
| `PACKED` / `READY` | Ready, waiting for rider | **Ready to pick up** (assigned rider, else nearby riders) | - | yes |
| `OUT_FOR_DELIVERY` | On the way, keep code ready | - | Picked up | yes |
| Rider arrived | **Ready to receive** - share delivery code | - | - | yes |
| `DELIVERED` | Delivered | Delivery completed | Delivered | yes |
| `DELIVERY_FAILED` | Delivery failed (+ reason) | - | Delivery failed | yes |
| `CANCELLED` | Cancelled (+ reason / refund) | Do not pick up (if assigned) | Cancelled (unless it cancelled itself) | yes |

Push data (for deep links): `type` (`ORDER_STATUS`, `RIDER_ASSIGNED`, `RIDER_ARRIVED`, `DELIVERY_REQUEST`,
`ORDER_MESSAGE`, `ADMIN_MESSAGE`, `SUPPORT_CHAT`), `audience`, `orderId`, `orderNumber`, `orderType`, `status`
(`SUPPORT_CHAT` pushes carry `conversationId` and are sent only when the user / agent has no open WebSocket session).
Admins can push any information with `POST /v1/admin/notifications/push/send` or
`POST /v1/admin/notifications/push/orders/{orderType}/{orderId}`. Tokens FCM reports as invalid are deactivated
automatically.

### File uploads (Cloudinary)

Upload first with `POST /v1/uploads` (multipart field `file`, query `purpose`), then send the returned `fileId` in
the request that uses it. Unused uploads are deleted after `app.cloudinary.pending-file-ttl` (24 h). Private files
are only reachable through signed URLs valid for 15 minutes.

| Purpose | Types | Max | Visibility | Used by |
|---------|-------|-----|------------|---------|
| `REGISTRATION_DOCUMENT` | PDF, JPEG, PNG, WEBP | 10 MB | Private | KYC documents (registration, `/me/documents`) |
| `PROFILE_PHOTO` | JPEG, PNG, WEBP | 5 MB | Public | `PUT /v1/delivery-persons/me/profile-photo` |
| `BUSINESS_LOGO` / `BUSINESS_IMAGE` | JPEG, PNG, WEBP | 5 MB | Public | Food vendor logo / cover, fulfilment center photo |
| `MENU_ITEM_IMAGE` | JPEG, PNG, WEBP | 5 MB | Public | Dish photo |
| `GROCERY_IMAGE` | JPEG, PNG, WEBP | 5 MB | Public | Grocery product / category image |
| `CHAT_ATTACHMENT` | PDF, JPEG, PNG, WEBP | 10 MB | Private | Support chat `attachmentFileId` |

Before an account exists use `POST /v1/uploads/registration?purpose=&phoneVerificationId=` with the verified phone's
`verificationId`. Errors: `400 INVALID_FILE`, `413 FILE_TOO_LARGE`, `502 STORAGE_UNAVAILABLE`.

### Live chat, chatbot and human support

Every signed-in user (customer, rider, vendor, center, partner) can chat with support from the web, Android or iOS
app. A rule-based chatbot answers first (order status, cancellation, refund, delay, account), then hands over to a
`SUPPORT_AGENT` on request, for missing / damaged items or after repeated misunderstandings. Status flow:
`BOT` -> `WAITING_FOR_AGENT` -> `ASSIGNED` -> `RESOLVED` -> `CLOSED` (a message to a resolved chat reopens it).
REST endpoints are listed in section 2; WebSocket / STOMP destinations, events and deployment notes are in
[SUPPORT_CHAT.md](SUPPORT_CHAT.md).

---

## 8. Database schema

Managed by Flyway (`src/main/resources/db/migration`).

| Migration | Tables |
|-----------|--------|
| `V1__create_users_and_refresh_tokens.sql` | `users`, `refresh_tokens` |
| `V2__create_customers_and_addresses.sql` | `customers`, `customer_addresses` |
| `V3__create_phone_verifications.sql` | `phone_verifications` |
| `V4__create_delivery_partners_and_persons.sql` | `delivery_partners`, `delivery_partner_documents`, `delivery_persons`, `delivery_person_documents`, `delivery_vehicles`, `delivery_partner_person_mapping`, `delivery_assignments`, `delivery_partner_settlements`, `delivery_person_earnings` |
| `V5__add_delivery_person_engagement_type.sql` | `delivery_persons.engagement_type` (`DIRECT` / `PARTNER`) |
| `V6__create_food_vendors_and_fulfilment_centers.sql` | `food_vendors`, `food_vendor_documents`, `fulfilment_centers`, `fulfilment_center_documents` |
| `V7__create_stored_files.sql` | `stored_files` (Cloudinary uploads); document tables reference files |
| `V8__add_image_urls.sql` | Image columns on `delivery_persons`, `food_vendors`, `fulfilment_centers` |
| `V9__onboarding_status_pending_active.sql` | Onboarding statuses `PENDING` / `ACTIVE` (data update) |
| `V10__create_food_vendor_menu.sql` | `menu_categories`, `menu_items`, `menu_item_variants` |
| `V11__create_grocery_catalog.sql` | `grocery_categories`, `grocery_products` (with stock) |
| `V12__create_grocery_cart_orders_payments.sql` | `grocery_carts`, `grocery_cart_items`, `grocery_orders`, `grocery_order_items`, `payments` |
| `V13__grocery_order_delivery.sql` | Rider delivery fields on `grocery_orders` |
| `V14__create_food_cart_orders.sql` | `food_carts`, `food_cart_items`, `food_orders`, `food_order_items`; food payments |
| `V15__create_device_tokens.sql` | `device_tokens` (FCM) |
| `V16__create_support_chat.sql` | `support_agents`, `support_conversations`, `support_messages` (live chat) |
| `V17__phone_verification_purpose.sql` | `phone_verifications.purpose` (`REGISTRATION` / `LOGIN` / `PASSWORD_RESET`) |

```
users 1 ──── * refresh_tokens
users 1 ──── 0..1 customers 1 ──── * customer_addresses

users 1 ──── 0..1 delivery_partners 1 ──── * delivery_partner_documents
users 1 ──── 0..1 delivery_persons  1 ──── * delivery_person_documents
                  delivery_persons  1 ──── * delivery_vehicles
delivery_partners * ──── * delivery_persons     (via delivery_partner_person_mapping, unique per pair)
delivery_persons  1 ──── * delivery_assignments * ──── 0..1 delivery_partners / delivery_vehicles
delivery_partners 1 ──── * delivery_partner_settlements 1 ──── * delivery_person_earnings
delivery_persons  1 ──── * delivery_person_earnings  ──── 0..1 delivery_assignments
```

| Table | Purpose |
|-------|---------|
| `users` | Common authentication (role `DELIVERY_PARTNER` / `DELIVERY_PERSON`) |
| `delivery_partners` | Partner / company information, `partner_code`, KYC `verification_status`, payout bank account |
| `delivery_partner_documents` | Partner business documents (GST, PAN, registration, cancelled cheque) |
| `delivery_persons` | Individual rider information, KYC status, availability, rating |
| `delivery_person_documents` | Rider identity and licence (Aadhaar stored masked: last 4 digits only) |
| `delivery_vehicles` | Vehicle information (unique `registration_number`) |
| `delivery_partner_person_mapping` | Partner-to-person relationship (`PENDING`/`ACTIVE`/`REJECTED`/`ENDED`) |
| `delivery_assignments` | Order delivery assignments (API comes with the order module; `order_id` FK added once `orders` exists) |
| `delivery_partner_settlements` | Partner payments per period (API comes later) |
| `delivery_person_earnings` | Rider earnings per delivery / incentive / tip (API comes later) |

`customers`: `id`, `user_id` (unique FK), `date_of_birth`, `gender`, `preferred_language`, `marketing_opt_in`, `terms_accepted_at`, timestamps, `version`.

`customer_addresses`: `id`, `customer_id` (FK), `label`, `address_line1`, `address_line2`, `landmark`, `city`, `state`, `postal_code`, `country_code`, `latitude`, `longitude`, `is_default`, timestamps. A check constraint requires `latitude` and `longitude` to be both set or both null.

### 8.1 Bootstrap / demo data (dev & test only)

`scripts/db/seed_bootstrap_data.sql` creates one ready-to-use, ACTIVE account per role with its profile (pre-approved onboarding, verified e-mail/phone, all located in Chennai T. Nagar). It is idempotent and is **not** a Flyway migration, so it never runs automatically.

```powershell
.\scripts\db\seed-bootstrap-data.ps1                          # default password Seed@Delivery2026
.\scripts\db\seed-bootstrap-data.ps1 -Password 'MyStr0ng@Pass'
```

| Role | Login (e-mail / phone) | Profile data |
|------|------------------------|--------------|
| `ADMIN` | `admin.seed@example.com` / `+919000000001` | support agent profile |
| `SUPPORT_AGENT` | `support.agent@example.com` / `+919000000002` | support agent profile (max 5 chats) |
| `CUSTOMER` | `customer.seed@example.com` / `+919000000003` | customer + default HOME address |
| `DELIVERY_PARTNER` | `delivery.partner@example.com` / `+919000000004` | fleet company, partner code `DPSEED23` |
| `DELIVERY_PERSON` | `rider.partner@example.com` / `+919000000005` | rider under `DPSEED23`, motorcycle `TN09SD2301` |
| `DELIVERY_PERSON` | `rider.direct@example.com` / `+919000000006` | direct rider, scooter `TN09SD2302` |
| `RESTAURANT_OWNER` | `restaurant.owner@example.com` / `+919000000007` | legacy role, user only |
| `FOOD_VENDOR` | `food.vendor@example.com` / `+919000000008` | restaurant "Seed Spice Kitchen", accepting orders |
| `FULFILMENT_CENTER` | `fulfilment.center@example.com` / `+919000000009` | dark store `FCSEED23`, accepting orders |

---

## 9. Configuration

| Env var | Default | Purpose |
|---------|---------|---------|
| `JWT_SECRET` | none (required) | HMAC signing key, at least 32 bytes |
| `JWT_ISSUER` / `JWT_AUDIENCE` | `delivery-api` / `delivery-clients` | Token issuer and audience |
| `JWT_ACCESS_TOKEN_TTL` | `15m` | Access token lifetime |
| `REFRESH_TOKEN_TTL` | `30d` | Refresh token lifetime |
| `REFRESH_COOKIE_SECURE` | `true` | `Secure` flag of the web refresh cookie |
| `REFRESH_COOKIE_SAME_SITE` | `Strict` | `SameSite` of the web refresh cookie |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000` | Allowed browser origins |
| `BOOTSTRAP_ADMIN_EMAIL` / `_PASSWORD` / `_NAME` | empty | Creates the first admin on startup |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | local Postgres | Database connection |
| `MSG91_AUTH_KEY`, `MSG91_TOKEN_AUTH`, `MSG91_WIDGET_ID` | none (required) | MSG91 OTP widget (SMS phone verification) |
| `MSG91_RETRY_CHANNEL` | `11` | Resend OTP channel: 11 SMS, 4 voice, 3 e-mail, 12 WhatsApp |
| `MSG91_EMAIL_ENABLED` | `true` | Order e-mails on / off |
| `MSG91_EMAIL_URL` | `https://control.msg91.com/api/v5/email/send` | MSG91 Email API |
| `MSG91_EMAIL_AUTH_KEY` | `MSG91_AUTH_KEY` | MSG91 Email auth key |
| `MSG91_EMAIL_DOMAIN`, `MSG91_EMAIL_FROM`, `MSG91_EMAIL_FROM_NAME` | empty / empty / `Delivery Customer Care` | Verified sending domain and sender |
| `MSG91_EMAIL_TEMPLATE_ORDER_STATUS` / `_ORDER_DELIVERED` / `_ADMIN_ORDER_STATUS` / `_ADMIN_ORDER_DELIVERED` | `order_status_update` / `order_delivered` / empty / empty | MSG91 template ids |
| `ADMIN_NOTIFICATION_EMAILS` | `BOOTSTRAP_ADMIN_EMAIL` | Comma separated admin mailboxes for order e-mails |
| `FIREBASE_ENABLED` | `false` | Push notifications (FCM) |
| `FIREBASE_SERVICE_ACCOUNT_FILE` | `file:./secrets/firebase-service-account.json` (Docker: `file:/run/secrets/firebase-service-account.json`) | Service-account JSON |
| `FIREBASE_RIDER_REQUEST_RADIUS_KM` / `FIREBASE_MAX_RIDERS_PER_REQUEST` | `5` / `20` | Who gets "new delivery request" pushes |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | none (required) | File storage |
| `CLOUDINARY_FOLDER` | `delivery` | Root folder of this API's uploads |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | none (required) | Online payments (`rzp_test_...` outside production) |
| `RAZORPAY_WEBHOOK_SECRET` | empty (webhook disabled) | Razorpay webhook HMAC secret |
| `RAZORPAY_MERCHANT_NAME` | `Delivery` | Name shown in Razorpay Checkout |
| `GROCERY_MIN_ORDER_VALUE` / `GROCERY_DELIVERY_FEE` / `GROCERY_FREE_DELIVERY_ABOVE` / `GROCERY_HANDLING_FEE` | `99` / `30` / `199` / `5` | Grocery bill |
| `RIDER_BASE_FEE` / `RIDER_FEE_PER_KM` | `25` / `6` | Grocery rider payout |
| `FOOD_DELIVERY_RADIUS_KM` / `FOOD_DELIVERY_FEE` / `FOOD_FREE_DELIVERY_ABOVE` / `FOOD_PLATFORM_FEE` | `7` / `35` / `299` / `5` | Food bill and radius |
| `FOOD_RIDER_BASE_FEE` / `FOOD_RIDER_FEE_PER_KM` | `25` / `6` | Food rider payout |
| `SUPPORT_BOT_ENABLED` / `SUPPORT_BOT_NAME` | `true` / `Support Assistant` | Live chat chatbot |
| `SUPPORT_AUTO_HANDOFF` | `false` | Hand over to an agent automatically after repeated bot misunderstandings |
| `SUPPORT_MAX_CONCURRENT_CHATS` | `5` | Default chats per agent |
| `SUPPORT_INACTIVITY_AUTO_CLOSE` | `24h` | Idle bot / resolved chats are closed |
| `SUPPORT_PHONE` | empty | Helpline the bot mentions for urgent issues |
| `SERVER_PORT` | `8080` | HTTP port |

Secrets are provided through the git-ignored `.env` file (read by `docker compose`); the Firebase key is mounted
from `./secrets` (also git-ignored). Never commit real keys.


