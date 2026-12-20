# Lumora — Production Storefront Frontend

Curated clothing, leather handbags, clean botanical care, and stoneware home goods storefront built with React, TypeScript, Tailwind CSS, shadcn/ui, and React Router. All data layers live under `/src/api/*` with centralized configuration in `/src/config/store.ts` so endpoints can be switched to a live REST API (such as an Express + MongoDB MERN backend) without rewriting UI components.

---

## Routes

### Catalog & Merchandising
- `/` — Editorial storefront (`Hero`, category carousel, countdown sale banner, new arrivals, newsletter circle)
- `/shop` — Full filterable catalog with multi-facet sidebar, grid toggles, sort controls, and comparison drawer
- `/category/:categorySlug` & `/category/:categorySlug/:subSlug` — Category & sub-category shelves
- `/collections/:collectionSlug` — Curated drops (`spring-edit`, `new-arrivals`, `best-sellers`, `deals`)
- `/search` — Typo-tolerant search results page (`Did you mean` suggestions & scoped facets)
- `/product/:slug` — Product detail page (gallery lightbox/zoom/swipe, variant SKUs, stock & price-drop alerts, size guide, delivery estimator, reviews with photo lightbox, Q&A, complete the look, recently viewed)
- `/seller/:slug` — Partner studio profile and verified atelier catalog

### Cart, Checkout & Orders
- `/cart` — Bag summary, gift wrap toggle, promo code entry, shipping estimator
- `/checkout` — 3-step checkout (contact/address -> shipping method -> card/PayPal/Apple Pay/COD)
- `/order-success/:orderId` — Order confirmation summary
- `/track-order` — Guest parcel tracking by Order ID + checkout email
- `/returns/new` — Self-service multi-item return & instant prepaid return label generator

### Account, Loyalty & Referrals
- `/auth` — Sign in, registration with password strength meter, Google/Apple social login UI, 5-attempt rate lockout, and email verification flow
- `/forgot-password` — 3-step password reset flow
- `/account` & `/account/orders/:orderId` — 8-tab account portal: Dashboard, Orders (printable invoice, cancel, buy again, contact support), Returns, Wishlist (grouped, shareable link, restock/price alerts), Addresses (default selector), Payment Methods (masked cards + default selector), Profile & Notifications (birthday, language/currency, preferences, password change, account deletion)
- `/loyalty` — Lumora Circle membership tiers (Bronze / Silver / Gold), earn rules, 1-click point redemption (`SAVE10`), points ledger
- `/referrals` — Give $10, get $10 invite link & email sender

### Help, Policies & Information
- `/help` — Searchable Help Center + Support Chat Widget
- `/contact` — Customer Care ticket form (supports `?orderId=` prefill)
- `/faq`, `/shipping`, `/return-policy`, `/shipping-returns`, `/size-guide`, `/about`, `/sustainability`, `/gift-cards`, `/stores`, `/careers`, `/privacy`, `/terms`, `/cookies`

---

## State & Persistence Architecture

| Layer | File | Persisted Key(s) |
| --- | --- | --- |
| Brand & store rules | `/src/config/store.ts` | Static config (`STORE_CONFIG`) |
| Shopping bag & promo codes | `/src/context/CartContext.tsx` | `lumora_cart_v1`, `lumora_coupon_v1` |
| Auth & profile | `/src/context/AuthContext.tsx` + `/src/api/authApi.ts` | `lumora_user_v1` (Remember me) / `sessionStorage` + `lumora_login_attempts_v1` |
| Orders & returns | `/src/api/ordersApi.ts` | `lumora_orders_v1`, `lumora_returns_v1` |
| Currency & locale | `/src/context/LocaleContext.tsx` | `lumora_locale_v1` |
| Wishlist & alerts | `/src/context/WishlistContext.tsx` | `lumora_wishlist_v1`, `lumora_wishlist_alerts_v1` |
| Compare & recently viewed | `/src/context/UIContext.tsx`, `RecentlyViewedContext.tsx` | `lumora_recent_v1` |
| Support tickets & subscriptions | `/src/api/supportApi.ts`, `/src/api/productsApi.ts` | `lumora_support_tickets_v1`, `lumora_restock_alerts_v1`, `lumora_pricedrop_alerts_v1`, `lumora_newsletter_subs_v1`, `lumora_referrals_sent_v1` |

---

## Centralized Store Config (`/src/config/store.ts`)

Change brand name, shipping thresholds, gift wrap fee, tax rate, contact SLA/hours, social URLs, referral bonuses, or loyalty tier thresholds from a single object:
- `brandName`, `brandSpaced`, `tagline`, `subTagline`
- `freeShippingThreshold`, `standardShippingFee`, `expressShippingFee`, `giftWrapFee`, `taxRate`
- `contact` (`email`, `phone`, `hours`, `replySla`, `hqAddress`)
- `loyalty` (`pointsPerDollar`, `reviewBonus`, `signupBonus`, `redeemUnitPoints`, `redeemUnitCredit`, `tiers`)
- `referral` (`giveAmount`, `getAmount`, `welcomeCouponCode`)

---

## Core Data Models (`/src/types/index.ts`)

- `Product` & `Variant` (images, color swatches, sizes, dynamic variant stock & SKU, material, care, sustainabilityNote, reviews, Q&A)
- `CartItem` & `Coupon` (`percent`, `flat`, `freeship`, `minSpend`, expiry metadata)
- `Order` & `Address` (status timeline `placed -> confirmed -> packed -> shipped -> out_for_delivery -> delivered | cancelled`, carrier tracking, gift wrap, payment summary)
- `ReturnRequest` (multi-item selection, reason, uploaded photo preview, refund method `original | store_credit`, printable `returnLabelCode`)
- `User` / `UserProfile` (addresses, masked cards, birthday, loyalty points/tier/history, referral code, `emailVerified`, notification preferences)
- `SupportArticle` (`Orders & Shipping`, `Returns & Refunds`, `Sizing & Care`, `Gift Cards & Loyalty`)

---

## Unit-Testable Pure Helpers

- `evaluatePasswordStrength(password)` in `/src/pages/AuthPage.tsx` — scores password entropy & returns rule checklist
- `getVariantDetails(product, colorName, size)` & `findDidYouMean(query)` in `/src/api/productsApi.ts` — variant SKU/stock lookup and Levenshtein spell correction
- `isOrderCancelable(order)` in `/src/api/ordersApi.ts` — eligibility guard for order cancellation
- `getDiscountPercentage(price, originalPrice)` & `formatPrice(amount, symbol)` in `/src/lib/utils.ts`

---

## Backend API Configuration

The storefront catalog uses the existing Express API, mounted at `/api`.

- For local development, set `VITE_API_BASE_URL=http://localhost:5000/api` in the frontend environment.
- In deployment, set `VITE_API_BASE_URL` to the backend origin and `/api` prefix for that environment. Do not commit deployment URLs or credentials.
- `src/api/client.ts` includes credentials for cookie-based requests and normalizes endpoint paths.

The following catalog endpoints are connected:

- `GET /api/products` — listing, search, filters, sorting, and pagination.
- `GET /api/products/suggest?q=...` — product suggestions.
- `GET /api/products/:slug` — product details and related products.
- `GET /api/categories` — category data used by search suggestions and product mapping.

Catalog responses are adapted to the existing storefront types in `src/api/productsApi.ts`. Unsupported catalog filters fail with an explicit error rather than returning misleading unfiltered results. Authentication, checkout, orders, reviews, and admin services remain separate integration work; their existing mock/local-storage behavior has not been replaced by this catalog integration.
