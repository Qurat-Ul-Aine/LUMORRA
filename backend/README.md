# Lumora Backend (Node, Express, MongoDB)

## Run it
1. Install Node 18+ and MongoDB (local) or create a free MongoDB Atlas cluster.
2. `cp .env.example .env` and fill `MONGO_URI` and `JWT_SECRET`.
3. `npm install`
4. `npm run seed` (development-only, non-destructive upsert of starter admin, categories, products, and coupons)
5. `npm run dev` -> http://localhost:5000/api/health

Admin login after seeding: `admin@lumora.com` / `Admin@12345` (change it).

## API (all under /api)

Auth: POST /auth/signup, /auth/login, /auth/logout, GET/PATCH /auth/me, POST /auth/change-password,
POST /auth/addresses, DELETE /auth/addresses/:id, GET /auth/wishlist, POST /auth/wishlist/:productId (toggle)

Catalog (public): GET /categories, GET /products (q, category, minPrice, maxPrice, color, size, sort, inStock, sale, isNew, featured, flash, minRating, page, limit),
GET /products/suggest?q=, GET /products/:slug (returns product + related), GET /products/:productId/reviews

Orders: POST /orders/quote (totals + coupon check), POST /orders (guest or logged in), GET /orders/mine, GET /orders/mine/:id,
POST /orders/mine/:id/cancel, POST /orders/track {orderNumber, email}

Reviews: POST /products/:productId/reviews (login required, goes to moderation), POST /reviews/:id/helpful

Other: POST /newsletter, POST /upload (multipart field "images", needs Cloudinary keys)

Admin (roles: admin, manager, support, editor):
- Products: GET/POST /admin/products, GET/PATCH/DELETE /admin/products/:id, POST /admin/products/bulk
- Categories: POST/PATCH/DELETE /categories
- Orders: GET /orders/admin/all, GET /orders/admin/:id, PATCH /orders/admin/:id/status, POST /orders/admin/:id/refund, PATCH /orders/admin/:id/notes
- Coupons: /admin/coupons (CRUD)
- Reviews: GET /admin/reviews, PATCH /admin/reviews/:id (approve, reject, reply)
- Dashboard: GET /admin/stats?days=30
- Customers: GET /admin/customers, PATCH /admin/customers/:id/block
- Staff: POST /admin/staff (admin only)

## Security already included
Passwords hashed (bcrypt), JWT in header or httpOnly cookie, roles checked on the server, role can never be set at signup,
login lockout after 5 failures, rate limiting, helmet, CORS limited to your front end URLs, zod validation,
prices and totals always recalculated on the server, stock reserved atomically so you can't oversell.

## Still to connect (not done yet)
- Payments: orders are created with paymentStatus "unpaid". Add Stripe (or a local gateway) in POST /orders, and mark "paid" from a webhook.
- Emails (order confirmation, shipped, password reset): add Nodemailer or Resend. Forgot-password flow is not built yet.
- Real refunds through the payment provider (the refund route only records the amount now).
- Newsletter subscribers collection, returns/disputes model, support tickets, homepage content (banners) endpoints.

## Connecting the Lovable front end
Create `src/lib/api.ts` with a fetch wrapper using `import.meta.env.VITE_API_URL` and `credentials: "include"`,
then replace each function in `/src/api/*.ts` (the mock layer) with a call to the matching endpoint above.
