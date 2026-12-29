# Delivery - Customer Web App

Customer storefront for the Delivery grocery API (`APIdoc/API.md`), built with **Next.js 16 (App Router, Cache Components)**, **React 19**, **TypeScript**, **Tailwind CSS 4** and **Zustand**.

## Features

- **Login** with email or mobile number (`POST /v1/auth/login`, `X-Client-Type: WEB`) and **registration** with mobile OTP verification (`/v1/customers/phone-verification/*` + `/v1/customers/register`).
- **Session handling**: access token kept in memory only; the `HttpOnly` `refresh_token` cookie restores the session on reload, refreshes before expiry and once on a `401`. Refresh calls are de-duplicated because the API revokes a session when a rotated token is replayed.
- **Two sections** in the header menu: **Insta Grocery** (`/`) and **Insta Food** (`/food`). Search, cart and orders follow the active section; grocery and food carts / orders are separate, as in the API.
- **Insta Food**: nearby restaurants (veg only, open now, sort by distance / delivery time, cuisine chips), dish + restaurant search, restaurant menu with categories, in-menu search and portion (variant) picker, food cart (`CART_VENDOR_MISMATCH` offers a new cart), checkout and orders (`/food/...`).
- **Partner with us** (`/join`): registration for a **food vendor** (`/v1/food-vendors/register`: outlet, cuisines, hours or 24h, FSSAI licence, PAN/GSTIN, map location, logo / cover image), a **grocery fulfilment center / dark store** (`/v1/fulfilment-centers/register`: GSTIN required, service radius, storage area, chilled / frozen storage, dispatch time, capacity, hours, map location, center photo), a **delivery partner** (`/v1/delivery-partners/register`), a **partner rider** with optional partner code (`/v1/delivery-persons/register`) and a **direct rider** (`/v1/delivery-persons/register/direct`, vehicle + bank account required). Mobile OTP via `/v1/phone-verification/*`, KYC documents / profile photo via `/v1/uploads/registration`, client validation with the API's patterns, server field errors shown inline. After submitting, the onboarding status (and the partner code) is shown and the new non-customer session is signed out.
- **Admin area** (`/admin`, role `ADMIN` only; admins are sent there after sign-in and get an **Admin** menu tab): dashboard (order counts per status, registrations waiting for review, live-support stats), **approvals** for hotels / food vendors, fulfilment centers, delivery partners and riders (filter by status, review and verify / reject documents, approve / reject / suspend with a note), **grocery and food orders** (filters by status, payment, dates, order number, phone; details with cancel, fail delivery, unassign rider, resend e-mail and order push), **users & roles** (change role, enable / disable) and **notifications** (MSG91 e-mail settings + test e-mail, Firebase push settings + push to a role or user ids).
- **Delivery partner portal** (`/partner`, role `DELIVERY_PARTNER`; partners land there after sign-in or registration and get a **Partner** menu tab): dashboard (approval status from `/v1/me/onboarding-status`, partner code to share, join requests / active / on-duty riders, documents verified), **riders** (`/v1/delivery-partners/me/riders`: approve or reject join requests, remove riders; available once the partner is approved), **business profile** (company, tax, contact, masked bank account; sign out of all devices) and **documents** (upload via `/v1/uploads` + `POST /me/documents`, review status and rejection reasons).
- **Rider portal** (`/rider`, role `DELIVERY_PERSON`; riders land there after sign-in or registration and get a **Rider** menu tab): **duty switch** (`PUT /me/duty`, going online sends the GPS position) with live location sharing while on duty (`PUT /me/location`, at most every 15 s), **Today** (active deliveries + nearby grocery and food delivery requests with payout / COD / distances, refreshed every 15 s, accept), **My deliveries** (active, grocery and food history; detail with navigation + call links, picked up, arrived, deliver with the customer's 4-digit code and COD confirmation, release, failed delivery), **earnings** (today / yesterday / 7 days / month / custom), **profile & vehicles** (photo upload, add vehicle, join / leave a delivery partner by code) and **documents**.
- **Restaurant portal** (`/vendor`, role `FOOD_VENDOR`; vendors land there after sign-in or registration and get a **Restaurant** menu tab): **open / closed** switch for new orders (`PATCH /me/accepting-orders`) and a new-order badge (polled every 30 s), **orders** queue (New / Preparing / Ready / Out for delivery / Completed / Cancelled / Failed, auto-refresh; accept with preparation minutes, mark ready, cancel with reason; detail with items, customer note, rider and bill), **menu** (categories: add, rename, hide / show, reorder, delete empty; dishes: add / edit with veg type, price / MRP, portions (variants), tags, flags, photo; in-stock switches per dish and per portion; delete), **outlet settings** (logo and cover image, name, food type, cuisines, preparation time, minimum order, packaging charge, hours / 24 h; business and licence details read-only) and **documents**.
- **Store portal** (`/store`, role `FULFILMENT_CENTER`; centers land there after sign-in or registration and get a **Store** menu tab): **open / closed** switch and new-order badge, **orders** (New / Packing / Ready for pickup / Out for delivery / Delivered / Cancelled / Failed; accept, tick-off **pick list** with SKUs, mark packed, cancel with reason), **products & stock** (search, category and stock filters; add / edit with SKU, barcode, pack size, storage type, food type, price / MRP, low-stock alert, max per order, tags, image; quick +/- and exact stock; **bulk stock edit** via `PUT /catalog/stock`; delete), **categories** (two-level tree with images, hide / show, order, delete empty), **store settings** (photo, name, delivery radius, storage area, chilled / frozen storage, dispatch time, capacity, hours) and **documents**. Restaurant and store portals share `components/MerchantShell.tsx`.
- **PIN code autofill**: typing a 6-digit PIN in any address form (checkout / account addresses and the partner registrations) fills city and state from the public India Post API (`api.postalpincode.in`, proxied by `app/pincode/[pin]/route.ts`); both stay editable.
- **Sign in with mobile OTP / forgot password** (`/login` tab *Mobile OTP*, `/forgot-password`): SMS code (MSG91) to the registered mobile with a resend countdown, then sign-in or a new password (API.md 4.2a / 4.2b: `/v1/auth/login/otp/send|verify`, `/v1/auth/password/forgot|reset`, resend via `/v1/phone-verification/resend`). Forgot password accepts e-mail or mobile; the code always goes to the masked registered mobile. A reset signs out every device.
- **Segmented registration forms** (all `/join/*` forms): one page split into numbered segments (Mobile verification, Business / Personal details, Owner & sign-in, Hotel / outlet or Fulfilment center, Address & location, Vehicle, Bank account, Images & documents, Review & submit) with a sticky progress navigator (side panel on desktop, strip on mobile), live Complete / To complete / Needs attention status per segment, and a review checklist before submitting.
- **Locate on map** (hotel / restaurant and fulfilment-center registration): next to *Use my current location*, an OpenStreetMap map (Leaflet, no API key) to search a place (Nominatim via `/maps/search`), click or drag the pin, or paste a Google Maps link / `lat, lng` (short `maps.app.goo.gl` links are expanded by `/maps/resolve`); latitude and longitude fill in automatically.
- **Live help chat** (floating button on every page; hidden for admins / support agents): chat list with unread badges, new chat with topic chips and an optional link to one of the customer's recent orders ("talk to a person" skips the bot), chatbot **quick replies**, attachments (`CHAT_ATTACHMENT` upload), **Talk to a human** escalation, queue / agent status, "Seen" read receipts, close, and 1-5 star rating once resolved (`/v1/support/conversations`). Messages are idempotent (`clientMessageId`) and refreshed by polling (every 4 s while a chat is open, unread count every 30 s); the API's STOMP WebSocket (`/api/ws`) is not used. Order pages have a **Get help with this order** button.
- **Support desk** (`/agent`, role `SUPPORT_AGENT`; agents land there after sign-in and get a **Support desk** menu tab. Admins can also open it from the account menu or the dashboard's live-support cards): **availability** switch (Online / Away / Offline; going online auto-assigns waiting chats; signing out sets you offline) with an adjustable max number of concurrent chats and a load bar. The two-pane inbox has **My chats / Queue (longest waiting first) / All** tabs, status and topic filters, unread and waiting-time badges, and 10 s refresh. The conversation pane shows the requester's name, role, phone and email, the linked order, and the rating. Agents can **claim** (or take over from the bot), reply (which also claims the chat), use **canned replies** with the customer's name and order filled in, send attachments, see "Seen" receipts (read receipts are sent automatically), **transfer** to an online agent with free slots (with a note), **release** to the queue, **resolve** or **close**. The **Team** page shows each agent's availability and load, free slots and customers waiting (`/v1/support/agent/*`).
- **Home page**: choose a delivery location (GPS, saved address, or coordinates), see the dark store that serves it, browse categories, **search products**, filter veg / in-stock, load more.
- **Cart**: add / change quantity / remove / empty (server cart, live prices, bill, `canCheckout` and issues). Handles `CART_STORE_MISMATCH` by offering to start a new cart.
- **Checkout**: saved address, new address, or current GPS location; **Cash on delivery** or **Online (Razorpay Checkout)** with payment verification.
- **My account** (account menu after sign-in, sidebar like the reference webapp): **profile info** (`GET/PATCH /v1/customers/me`: name, date of birth, gender, language, offers opt-in; e-mail / phone shown with verification state) and **sign out of all devices** (`/v1/auth/logout-all`); **addresses** (`/v1/customers/me/addresses`: add, edit, pin location, make primary, delete, "deliver here", 20 max).
- **Orders**: grocery and food order history with status filters, details with status progress, **live tracking** (`/tracking`, polled every `pollAfterSeconds`: phase, rider, ETA, distance, map links), delivery OTP, retry payment and cancellation.

## Getting started

```bash
npm install
cp .env.example .env.local   # set BACKEND_URL (e.g. http://localhost:8081 for Docker Compose)
npm run dev                   # http://localhost:3000
```

The browser calls `/api/*` on the web origin; `next.config.ts` rewrites it to `${BACKEND_URL}/api/*`. This keeps the refresh cookie (`Path=/api/v1/auth`, `SameSite=Strict`) first-party and avoids CORS.

| Variable | Default | Purpose |
|----------|---------|---------|
| `BACKEND_URL` | `http://localhost:8080` | Delivery API base URL (without `/api`) |
| `NEXT_PUBLIC_APP_NAME` | `Delivery` | Brand name in the header |
| `GOOGLE_MAPS_API_KEY` | _(unset)_ | Optional, **server-only** (never `NEXT_PUBLIC_`). Enables Google Geocoding for the "Detect current location" place name (e.g. "Mantri Commercio, Bellandur, Bengaluru"); enable the *Geocoding API* for the key. Without it, OpenStreetMap is used. |
| `NEXT_PUBLIC_APP_TAGLINE` | `Groceries in minutes` | Tagline |

## Docker (Rancher Desktop)

The container joins the backend's `delivery-api-network` and calls the API at `http://delivery-app:8080`. Start the backend stack first.

```bash
cd ../delivery && docker compose up -d      # backend (creates delivery-api-network)
cd ../web && docker compose up -d --build   # dev/debug web app on http://localhost:3000
docker compose logs -f delivery-web
docker compose down
```

`docker-compose.yml` runs **development mode** (`next dev`): the source folder is bind-mounted, so code edits hot-reload with no rebuild or restart (file changes are polled, ~1 s). Re-run with `--build` only after `package.json` / `package-lock.json` change. The Node.js inspector is exposed on port `9229`: in VS Code use **Run and Debug → Docker: attach to Next.js** (`.vscode/launch.json`), or open `chrome://inspect` and add `localhost:9229`.

For a production-style build (standalone server, no hot reload): `docker compose -f docker-compose.prod.yml up -d --build`. Its `BACKEND_URL` / `NEXT_PUBLIC_*` values are **build args** (Next.js bakes the rewrite target into the build output), so re-run with `--build` after changing them.

Overrides (shell env or a `.env` file next to the compose files): `WEB_HOST_PORT` (default `3000`), `DEBUG_HOST_PORT` (default `9229`, dev only), `BACKEND_URL`, `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_TAGLINE`. In dev mode these are plain environment variables, so `docker compose up -d` picks up changes.

Keep the backend's `REFRESH_COOKIE_SECURE=false` (its compose default) unless the site is served over HTTPS or `localhost`, otherwise the browser drops the refresh cookie.

## Scripts

`npm run dev`, `npm run build`, `npm start`, `npm run lint`

## Structure

```
app/            routes: / (grocery home), /login (?method=otp), /forgot-password, /register, /account, /account/addresses, /cart, /checkout, /orders, /orders/[orderId], /product/[centerId]/[productId],
                /food, /food/restaurant/[vendorId], /food/cart, /food/checkout, /food/orders, /food/orders/[orderId],
                /admin, /admin/onboarding, /admin/onboarding/[kind]/[id], /admin/orders, /admin/orders/[type]/[orderId], /admin/users, /admin/notifications,
                /partner, /partner/riders, /partner/profile, /partner/documents,
                /rider, /rider/deliveries, /rider/deliveries/[kind]/[orderId], /rider/earnings, /rider/profile, /rider/documents,
                /vendor, /vendor/orders/[orderId], /vendor/menu, /vendor/outlet, /vendor/documents,
                /store, /store/orders/[orderId], /store/products, /store/categories, /store/settings, /store/documents,
                /agent (?scope=MINE|QUEUE|ALL&c=<conversationId>), /agent/team,
                /maps/search?q=, /maps/resolve?url= (route handlers for the location picker),
                /pincode/[pin] (route handler: India Post PIN lookup -> { city, state, areas }, cached for days),
                /join, /join/food-vendor, /join/fulfilment-center, /join/delivery-partner, /join/delivery-person, /join/direct-delivery-person
components/     UI (admin/* for the admin area, partner/* for the delivery-partner portal, rider/* for the rider portal, vendor/* for the restaurant portal, store/* for the fulfilment-center portal, support/* for the help chat, agent/* for the support desk, Header, Home, FoodHome, RestaurantView, MenuItemCard, ProductCard, AddToCartButton, CartView, CheckoutView, ...)
lib/            api client (errors, token refresh), types, cart / order normalizers, section config (lib/orders.ts), Razorpay helpers
store/          Zustand stores: auth, grocery + food carts, delivery location (persisted)
APIdoc/         backend API documentation
```

> The API doc does not describe the cart / checkout response bodies in detail, so `lib/cart.ts` and the checkout code map them defensively.
