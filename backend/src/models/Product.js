const mongoose = require("mongoose");
const slugify = require("slugify");

const variantSchema = new mongoose.Schema({
  sku: { type: String, required: true },
  size: String,
  color: String,
  price: Number, // optional override of the product price
  stock: { type: Number, default: 0, min: 0 },
});

const productSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, unique: true },
    description: { type: String, default: "" },
    details: [String], // bullet points: fabric, fit, care
    images: [{ url: String, alt: String }],
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, min: 0 },
    cost: { type: Number, min: 0 },
    sku: String,
    category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true, index: true },
    brand: String,
    tags: [String],
    colors: [String],
    sizes: [String],
    variants: [variantSchema],
    stock: { type: Number, default: 0, min: 0 }, // used when the product has no variants
    lowStockThreshold: { type: Number, default: 5 },
    status: { type: String, enum: ["draft", "active", "archived"], default: "active", index: true },
    isFeatured: { type: Boolean, default: false },
    isNewArrival: { type: Boolean, default: false },
    isFlashSale: { type: Boolean, default: false },
    ratingAverage: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    soldCount: { type: Number, default: 0 },
    seo: { title: String, description: String },
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

productSchema.index({ title: "text", description: "text", tags: "text", brand: "text" });
productSchema.index({ status: 1, category: 1, price: 1 });
productSchema.index({ status: 1, isFeatured: -1, createdAt: -1 });
productSchema.index({ status: 1, isNewArrival: 1, createdAt: -1 });
productSchema.index({ status: 1, isFlashSale: 1 });

productSchema.virtual("totalStock").get(function () {
  return this.variants?.length ? this.variants.reduce((s, v) => s + v.stock, 0) : this.stock;
});

productSchema.virtual("discountPercent").get(function () {
  if (!this.compareAtPrice || this.compareAtPrice <= this.price) return 0;
  return Math.round(((this.compareAtPrice - this.price) / this.compareAtPrice) * 100);
});

productSchema.pre("validate", async function (next) {
  if (!this.slug) {
    const base = slugify(this.title, { lower: true, strict: true });
    let candidate = base;
    let suffix = 2;
    while (await mongoose.model("Product").exists({ slug: candidate, _id: { $ne: this._id } })) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
    this.slug = candidate;
  }
  next();
});

module.exports = mongoose.model("Product", productSchema);
