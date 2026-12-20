// Public catalog + admin product/category management
const router = require("express").Router();
const { z } = require("zod");
const Product = require("../models/Product");
const Category = require("../models/Category");
const { protect, restrictTo } = require("../middleware/auth");
const { ApiError, asyncHandler, paginate } = require("../utils/helpers");

const staff = [protect, restrictTo("admin", "manager", "editor")];

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function resolveCategoryFilter(slug) {
  const aliases =
    slug === "home-living"
      ? ["home-living", "home-and-living"]
      : [slug];
  const cats = await Category.find({ slug: { $in: aliases } }).select("_id slug");
  if (cats.length === 0) return null;
  return cats;
}

async function resolveProductBySlugOrId(value) {
  if (/^[a-f\d]{24}$/i.test(value)) {
    const byId = await Product.findById(value);
    if (byId) return byId;
  }
  const exact = await Product.findOne({ slug: value });
  if (exact) return exact;
  return Product.findOne({
    slug: new RegExp(`^${escapeRegex(value)}(?:-[a-z0-9]+)?$`, "i"),
  });
}

/* ---------- CATEGORIES ---------- */
router.get(
  "/categories",
  asyncHandler(async (req, res) => {
    const categories = await Category.find({ isActive: true }).sort("order name");
    res.json({ categories });
  })
);

router.post(
  "/categories",
  staff,
  asyncHandler(async (req, res) => {
    res.status(201).json({ category: await Category.create(req.body) });
  })
);
router.patch(
  "/categories/:id",
  staff,
  asyncHandler(async (req, res) => {
    const category = await Category.findById(req.params.id);
    if (!category) throw new ApiError(404, "Category not found");
    Object.assign(category, req.body);
    await category.save();
    res.json({ category });
  })
);
router.delete(
  "/categories/:id",
  staff,
  asyncHandler(async (req, res) => {
    if (await Product.exists({ category: req.params.id }))
      throw new ApiError(409, "Move or delete the products in this category first");
    await Category.findByIdAndDelete(req.params.id);
    res.json({ message: "Category deleted" });
  })
);

/* ---------- PRODUCTS (public) ---------- */
// GET /products?category=women&q=linen&minPrice=10&maxPrice=80&color=sage&size=M&sort=newest&page=1&inStock=true&sale=true
router.get(
  "/products",
  asyncHandler(async (req, res) => {
    const { q, category, minPrice, maxPrice, color, size, sort, inStock, sale, isNew, featured, flash, minRating } = req.query;
    const filter = { status: "active" };

    if (category) {
      const cats = await resolveCategoryFilter(String(category));
      if (cats) {
        const kidIds = await Category.find({ parent: { $in: cats.map((cat) => cat._id) } }).select("_id");
        filter.category = { $in: [...cats.map((cat) => cat._id), ...kidIds.map((kid) => kid._id)] };
      } else {
        filter.category = null;
      }
    }
    if (q) filter.$text = { $search: String(q) };
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }
    if (color) filter.colors = { $in: String(color).split(",") };
    if (size) filter.sizes = { $in: String(size).split(",") };
    if (minRating) filter.ratingAverage = { $gte: Number(minRating) };
    if (sale === "true") filter.$expr = { $gt: ["$compareAtPrice", "$price"] };
    if (isNew === "true") filter.isNewArrival = true;
    if (featured === "true") filter.isFeatured = true;
    if (flash === "true") filter.isFlashSale = true;
    if (inStock === "true")
      filter.$or = [{ stock: { $gt: 0 } }, { "variants.stock": { $gt: 0 } }];

    const sorts = {
      newest: "-createdAt",
      bestsellers: "-soldCount",
      price_asc: "price",
      price_desc: "-price",
      rating: "-ratingAverage",
    };
    const { page, limit, skip } = paginate(req.query);
    const [items, total] = await Promise.all([
      Product.find(filter).populate("category", "name slug").sort(sorts[sort] || "-isFeatured -createdAt").skip(skip).limit(limit),
      Product.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  })
);

router.get(
  "/products/suggest",
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || "").trim();
    if (q.length < 2) return res.json({ items: [] });
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const items = await Product.find({ status: "active", title: rx })
      .select("title slug price images")
      .limit(6);
    res.json({ items });
  })
);

router.get(
  "/products/:slug",
  asyncHandler(async (req, res) => {
    const product = await resolveProductBySlugOrId(req.params.slug);
    if (product) await product.populate("category", "name slug");
    if (product && product.status !== "active") return res.status(404).json({ message: "This product is no longer available" });
    if (!product) throw new ApiError(404, "This product is no longer available");
    const related = await Product.find({ category: product.category._id, _id: { $ne: product._id }, status: "active" }).limit(8);
    res.json({ product, related });
  })
);

/* ---------- PRODUCTS (admin) ---------- */
const productBody = z
  .object({
    title: z.string().min(2),
    price: z.number().min(0),
    category: z.string(),
  })
  .passthrough();

router.get(
  "/admin/products",
  staff,
  asyncHandler(async (req, res) => {
    const { q, status } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (q) filter.title = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const { page, limit, skip } = paginate(req.query);
    const [items, total] = await Promise.all([
      Product.find(filter).populate("category", "name").sort("-createdAt").skip(skip).limit(limit),
      Product.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  })
);

router.get(
  "/admin/products/:id",
  staff,
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) throw new ApiError(404, "Product not found");
    res.json({ product });
  })
);

router.post(
  "/admin/products",
  staff,
  asyncHandler(async (req, res) => {
    productBody.parse(req.body);
    res.status(201).json({ product: await Product.create(req.body) });
  })
);

router.patch(
  "/admin/products/:id",
  staff,
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) throw new ApiError(404, "Product not found");
    Object.assign(product, req.body);
    await product.save();
    res.json({ product });
  })
);

router.post(
  "/admin/products/bulk",
  staff,
  asyncHandler(async (req, res) => {
    const { ids, action } = z
      .object({ ids: z.array(z.string()).min(1), action: z.enum(["publish", "unpublish", "archive", "delete"]) })
      .parse(req.body);
    if (action === "delete") await Product.deleteMany({ _id: { $in: ids } });
    else
      await Product.updateMany(
        { _id: { $in: ids } },
        { status: { publish: "active", unpublish: "draft", archive: "archived" }[action] }
      );
    res.json({ message: "Done", count: ids.length });
  })
);

router.delete(
  "/admin/products/:id",
  staff,
  asyncHandler(async (req, res) => {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ message: "Product deleted" });
  })
);

module.exports = router;
