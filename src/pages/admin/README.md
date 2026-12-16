# Lumora Admin Panel Architecture

The Lumora admin workspace lives under `/admin` within the same React + Vite application, sharing design tokens (`#214B40` forest green, `#F7F1EA` warm cream, `#EBC3C3` blush pink, Cormorant Garamond headings) while isolating layout, permissions, and productivity workflows from the public storefront.

---

## 1. Route Map & Access Sections

Every `/admin/*` route is wrapped in `AdminRouteGuard` (`src/components/admin/AdminLayout.tsx`), which validates both an active `AdminUser` session and role access to the route's `AdminPermissionSection`.

| Route | Component | Section Guard |
| --- | --- | --- |
| `/admin/login` | `AdminLoginPage` | Public (unauthenticated) |
| `/admin` | `AdminDashboardPage` | `overview` |
| `/admin/reports` | `AdminReportsPage` | `overview` |
| `/admin/products` | `AdminProductsPage` | `catalog` |
| `/admin/products/:productId` | `AdminProductEditorPage` | `catalog` |
| `/admin/categories` | `AdminCategoriesPage` | `catalog` |
| `/admin/inventory` | `AdminInventoryPage` | `catalog` |
| `/admin/orders` | `AdminOrdersPage` | `sales` |
| `/admin/orders/:orderId` | `AdminOrderDetailPage` | `sales` |
| `/admin/draft-orders` | `AdminDraftOrdersPage` | `sales` |
| `/admin/abandoned-checkouts` | `AdminAbandonedCheckoutsPage` | `sales` |
| `/admin/returns` | `AdminReturnsPage` | `sales` |
| `/admin/customers` | `AdminCustomersPage` | `customers` |
| `/admin/customers/:customerId` | `AdminCustomerDetailPage` | `customers` |
| `/admin/support` | `AdminSupportPage` | `customers` |
| `/admin/marketing` | `AdminMarketingPage` | `marketing` |
| `/admin/reviews` | `AdminReviewsPage` | `content` |
| `/admin/content` | `AdminContentPage` | `content` |
| `/admin/finance` | `AdminFinancePage` | `finance` |
| `/admin/settings` | `AdminSettingsPage` | `settings` |

---

## 2. RBAC Roles & Default Permissions

Defined in `src/context/AdminAuthContext.tsx` and configurable per module (`view`, `create`, `edit`, `delete`) inside **Settings → Staff & Roles**.

- **Super Admin**: Full access to all 8 modules including Staff, Permissions Matrix, API Keys, Backups, and Marketplace payouts.
- **Manager**: Access to `overview`, `catalog`, `sales`, `customers`, `marketing`, `content`, and `finance`; blocked from `settings`.
- **Support**: Access to `overview`, `sales` (orders/returns), `customers` (inbox/profiles), and `content` (review replies).
- **Content Editor**: Access to `overview`, `catalog` (products/categories), and `content` (CMS pages, blog, FAQs, media).

Demo credentials (on `/admin/login`):
- `elena@lumora.store` — Super Admin
- `marcus@lumora.store` — Manager
- `nadia@lumora.store` — Support
- `julian@lumora.store` — Content Editor

---

## 3. Domain Models & Service Layer

- **Typed Models**: `src/types/admin.ts` (`AdminProduct`, `AdminOrder`, `AdminCustomer`, `AdminReturnRecord`, `FullStoreSettingsConfig`, `ShippingSettingsConfig`, `DetailedReportData`, `ActivityAuditLogItem`, etc.).
- **Client API Adapters** (`src/api/admin/`):
  - `authApi.ts` — staff login, role sessions, team invites, 2FA toggle.
  - `productsApi.ts` — product CRUD, variants, drag-and-drop categories, automated/manual collections, stock adjustments, low-stock alerts.
  - `ordersApi.ts` — order management, packing slips, timeline updates, refunds, returns triage, draft orders, abandoned checkouts.
  - `operationsApi.ts` — customers, segmentation, loyalty config, reviews/Q&A moderation, support inbox, discounts, flash sales.
  - `contentFinanceApi.ts` — homepage builder, CMS pages + version history, FAQs, blog posts, navigation menus, media assets, transactions, payment gateways, gift cards, tax rules.
  - `analyticsApi.ts` — dashboard KPIs, sparklines, admin notifications, global search.
  - `settingsReportsApi.ts` — store settings, shipping zones/carriers/pickup, email templates, RBAC permission matrix, login history, audit log, API keys, marketplace sellers/applications/payouts, backup/restore, and `getDetailedReports()`.

---

## 4. Storefront ↔ Admin Real-Time Sync

Both storefront and admin run on a unified `localStorage` + custom event bus in `src/api/sharedStore.ts` (`SHARED_STORAGE_KEYS`, `emitStoreUpdated(domain)`, and React hook `useStoreSync(domains)`):

1. Any admin write (catalog products/categories, orders/returns, homepage content, CMS pages/FAQs/menus, shipping thresholds, tax rates, COD/gift-wrap flags, or maintenance mode) writes to `SHARED_STORAGE_KEYS` and calls `emitStoreUpdated(domain)`.
2. Storefront pages (`HomePage`, `CatalogPage`, `ProductDetailPage`, `CheckoutPage`, `Navbar`, `Footer`, `AnnouncementBar`, `OrderTrackingPage`, `ReturnDisputePage`, `AccountPage`, `StaticPages`, `CartContext`) listen via `useStoreSync` + browser `storage` events to re-render immediately in the current or sibling browser tabs.
3. Customer actions (placing an order, adjusting stock on checkout, creating a return, submitting a product review) update shared storage so `/admin` reflects storefront activity right away.
4. Every significant admin change also records a before/after diff entry in `lumora_admin_audit_log_v1` via `recordAuditLog()`.

---

## 5. Swapping Mock Adapters for a Backend API

All components call async functions in `src/api/admin/*.ts` and `src/api/*Api.ts` rather than touching `localStorage` directly. To migrate to REST or GraphQL:

- Replace `readAdminStorage` / `writeSharedJson` calls inside `src/api/admin/*.ts` with authenticated `fetch('/api/admin/...')` calls.
- Keep interfaces in `src/types/admin.ts` intact so zero React components require signature changes.
- Suggested endpoints:
  - `GET/POST/PATCH/DELETE /api/admin/products` & `/api/admin/categories` & `/api/admin/collections`
  - `GET/PATCH /api/admin/orders`, `POST /api/admin/orders/:id/refund`, `GET/PATCH /api/admin/returns`
  - `GET/PATCH /api/admin/settings`, `GET/PATCH /api/admin/shipping`, `GET/PUT /api/admin/cms/:slug`
  - `GET /api/admin/reports?preset=...&start=...&end=...`
  - `GET /api/admin/audit-log`
