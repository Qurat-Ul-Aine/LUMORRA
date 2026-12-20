// Coupons, reviews, newsletter, admin dashboard + customers, image upload
const router = require("express").Router();
const multer = require("multer");
const { z } = require("zod");
const Coupon = require("../models/Coupon");
const Review = require("../models/Review");
const Order = require("../models/Order");
const Product = require("../models/Product");
const User = require("../models/User");
const { protect, restrictTo } = require("../middleware/auth");
const { ApiError, asyncHandler, paginate } = require("../utils/helpers");
const mongoose = require("mongoose");

const admin = [protect, restrictTo("admin", "manager")];
const staff = [protect, restrictTo("admin", "manager", "support", "editor")];

/* ---------- COUPONS ---------- */
router.get("/admin/coupons", admin, asyncHandler(async (req, res) => res.json({ items: await Coupon.find().sort("-createdAt") })));
router.post("/admin/coupons", admin, asyncHandler(async (req, res) => res.status(201).json({ coupon: await Coupon.create(req.body) })));
router.patch(
  "/admin/coupons/:id",
  admin,
  asyncHandler(async (req, res) => res.json({ coupon: await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }) }))
);
router.delete("/admin/coupons/:id", admin, asyncHandler(async (req, res) => {
  await Coupon.findByIdAndDelete(req.params.id);
  res.json({ message: "Coupon deleted" });
}));

/* ---------- REVIEWS ---------- */
async function resolveProductForReview(value) {
  if (mongoose.isValidObjectId(value)) {
    const byId = await Product.findById(value);
    if (byId) return byId;
  }
  const exact = await Product.findOne({ slug: value });
  if (exact) return exact;
  const escaped = String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return Product.findOne({ slug: new RegExp(`^${escaped}(?:-[a-z0-9]+)?$`, "i") });
}

router.get(
  "/products/:productId/reviews",
  asyncHandler(async (req, res) => {
    const product = await resolveProductForReview(req.params.productId);
    if (!product) throw new ApiError(404, "Product not found");
    const sorts = { recent: "-createdAt", helpful: "-helpfulVotes", highest: "-rating", lowest: "rating" };
    const filter = { product: product._id, status: "approved" };
    if (req.query.rating) filter.rating = Number(req.query.rating);
    if (req.query.photos === "true") filter["photos.0"] = { $exists: true };
    const { page, limit, skip } = paginate({ ...req.query, limit: req.query.limit || 10 });
    const [items, total, dist] = await Promise.all([
      Review.find(filter).sort(sorts[req.query.sort] || "-createdAt").skip(skip).limit(limit),
      Review.countDocuments(filter),
      Review.aggregate([
        { $match: { product: product._id, status: "approved" } },
        { $group: { _id: "$rating", count: { $sum: 1 } } },
      ]),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit), distribution: Object.fromEntries(dist.map((d) => [d._id, d.count])) });
  })
);

router.post(
  "/products/:productId/reviews",
  protect,
  asyncHandler(async (req, res) => {
    const product = await resolveProductForReview(req.params.productId);
    if (!product) throw new ApiError(404, "Product not found");
    const data = z
      .object({
        rating: z.number().int().min(1).max(5),
        title: z.string().max(100).optional(),
        body: z.string().min(10, "Tell us a little more (at least 10 characters)"),
        photos: z.array(z.string().url()).max(5).optional(),
        fit: z.enum(["runs_small", "true_to_size", "runs_large"]).optional(),
      })
      .parse(req.body);
    const bought = await Order.exists({ user: req.user._id, "items.product": product._id, status: "delivered" });
    const review = await Review.create({
      ...data,
      product: product._id,
      user: req.user._id,
      name: req.user.name,
      verifiedPurchase: !!bought,
      status: "pending", // moderated in admin
    });
    res.status(201).json({ review, message: "Thanks! Your review will appear once it's approved." });
  })
);

router.post(
  "/reviews/:id/helpful",
  protect,
  asyncHandler(async (req, res) => {
    const review = await Review.findByIdAndUpdate(req.params.id, { $inc: { helpfulVotes: 1 } }, { new: true });
    if (!review) throw new ApiError(404, "Review not found");
    res.json({ helpfulVotes: review.helpfulVotes });
  })
);

router.get(
  "/admin/reviews",
  staff,
  asyncHandler(async (req, res) => {
    const filter = req.query.status ? { status: req.query.status } : {};
    res.json({ items: await Review.find(filter).populate("product", "title slug").sort("-createdAt").limit(200) });
  })
);
router.patch(
  "/admin/reviews/:id",
  staff,
  asyncHandler(async (req, res) => {
    const { status, reply } = z
      .object({
        status: z.enum(["pending", "approved", "rejected"]).optional(),
        reply: z.string().max(1000).optional(),
      })
      .parse(req.body);
    const review = await Review.findById(req.params.id);
    if (!review) throw new ApiError(404, "Review not found");
    if (status) review.status = status;
    if (reply !== undefined) review.reply = reply;
    await review.save();
    await Review.recalc(review.product);
    res.json({ review });
  })
);

/* ---------- ADMIN DASHBOARD ---------- */
router.get(
  "/admin/stats",
  admin,
  asyncHandler(async (req, res) => {
    const days = Math.min(Number(req.query.days) || 30, 365);
    const since = new Date(Date.now() - days * 864e5);
    const prevSince = new Date(since.getTime() - days * 864e5);
    const valid = { status: { $ne: "cancelled" } };

    const sum = async (from, to) => {
      const [r] = await Order.aggregate([
        { $match: { ...valid, createdAt: { $gte: from, $lt: to } } },
        { $group: { _id: null, revenue: { $sum: "$total" }, orders: { $sum: 1 } } },
      ]);
      return { revenue: r?.revenue || 0, orders: r?.orders || 0 };
    };
    const [cur, prev, newCustomers, byDay, byStatus, topProducts, lowStock, pendingReviews, recentOrders] = await Promise.all([
      sum(since, new Date()),
      sum(prevSince, since),
      User.countDocuments({ role: "customer", createdAt: { $gte: since } }),
      Order.aggregate([
        { $match: { ...valid, createdAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, revenue: { $sum: "$total" }, orders: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Order.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
      Order.aggregate([
        { $match: { ...valid, createdAt: { $gte: since } } },
        { $unwind: "$items" },
        { $group: { _id: "$items.product", title: { $first: "$items.title" }, units: { $sum: "$items.quantity" }, revenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } } } },
        { $sort: { units: -1 } },
        { $limit: 5 },
      ]),
      Product.find({ status: "active", $expr: { $lte: [{ $cond: [{ $gt: [{ $size: "$variants" }, 0] }, { $sum: "$variants.stock" }, "$stock"] }, "$lowStockThreshold"] } })
        .select("title stock variants lowStockThreshold")
        .limit(10),
      Review.countDocuments({ status: "pending" }),
      Order.find().sort("-createdAt").limit(8).select("orderNumber email total status createdAt"),
    ]);
    const pct = (a, b) => (b ? +(((a - b) / b) * 100).toFixed(1) : null);
    res.json({
      kpis: {
        revenue: { value: cur.revenue, change: pct(cur.revenue, prev.revenue) },
        orders: { value: cur.orders, change: pct(cur.orders, prev.orders) },
        averageOrderValue: { value: cur.orders ? +(cur.revenue / cur.orders).toFixed(2) : 0 },
        newCustomers: { value: newCustomers },
      },
      salesByDay: byDay,
      ordersByStatus: byStatus,
      topProducts,
      lowStock: lowStock.map((p) => ({ id: p._id, title: p.title, stock: p.totalStock })),
      pendingReviews,
      recentOrders,
    });
  })
);

/* ---------- CUSTOMERS (admin) ---------- */
router.get(
  "/admin/customers",
  staff,
  asyncHandler(async (req, res) => {
    const filter = { role: "customer" };
    if (req.query.q) {
      const rx = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ name: rx }, { email: rx }];
    }
    const { page, limit, skip } = paginate(req.query);
    const [items, total] = await Promise.all([User.find(filter).sort("-createdAt").skip(skip).limit(limit), User.countDocuments(filter)]);
    const spend = await Order.aggregate([
      { $match: { user: { $in: items.map((u) => u._id) }, status: { $ne: "cancelled" } } },
      { $group: { _id: "$user", total: { $sum: "$total" }, orders: { $sum: 1 } } },
    ]);
    const map = Object.fromEntries(spend.map((s) => [String(s._id), s]));
    res.json({
      items: items.map((u) => ({ ...u.toJSON(), totalSpent: map[u._id]?.total || 0, ordersCount: map[u._id]?.orders || 0 })),
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  })
);
router.patch(
  "/admin/customers/:id/block",
  admin,
  asyncHandler(async (req, res) => {
    const user = await User.findByIdAndUpdate(req.params.id, { isBlocked: !!req.body.blocked }, { new: true });
    res.json({ user });
  })
);

/* ---------- STAFF (admin only) ---------- */
router.post(
  "/admin/staff",
  protect,
  restrictTo("admin"),
  asyncHandler(async (req, res) => {
    const data = z
      .object({ name: z.string(), email: z.string().email(), password: z.string().min(8), role: z.enum(["support", "editor", "manager", "admin"]) })
      .parse(req.body);
    res.status(201).json({ user: await User.create(data) });
  })
);

/* ---------- NEWSLETTER ---------- */
router.post(
  "/newsletter",
  asyncHandler(async (req, res) => {
    const { email } = z.object({ email: z.string().email("Enter a valid email") }).parse(req.body);
    await User.updateOne({ email }, { subscribedToNewsletter: true });
    // TODO: save to a Subscriber collection / email provider
    res.json({ message: "You're on the list. Welcome to the Lumora Circle." });
  })
);

/* ---------- IMAGE UPLOAD (Cloudinary) ---------- */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => (/^image\/(jpe?g|png|webp)$/.test(file.mimetype) ? cb(null, true) : cb(new ApiError(400, "Only JPG, PNG or WebP images"))),
});

router.post(
  "/upload",
  protect,
  upload.array("images", 8),
  asyncHandler(async (req, res) => {
    if (!process.env.CLOUDINARY_CLOUD_NAME) throw new ApiError(503, "Image upload isn't configured yet (add Cloudinary keys to .env)");
    const cloudinary = require("cloudinary").v2;
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    const urls = await Promise.all(
      (req.files || []).map(
        (f) =>
          new Promise((resolve, reject) =>
            cloudinary.uploader
              .upload_stream({ folder: "lumora", transformation: [{ quality: "auto", fetch_format: "auto" }] }, (err, r) => (err ? reject(err) : resolve(r.secure_url)))
              .end(f.buffer)
          )
      )
    );
    res.json({ urls });
  })
);

module.exports = router;
