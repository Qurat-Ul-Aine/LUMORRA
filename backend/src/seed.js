// Development-only seed: upserts known starter data; never deletes existing records.
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("./models/User");
const Category = require("./models/Category");
const Product = require("./models/Product");
const Coupon = require("./models/Coupon");
const slugify = require("slugify");

const img = (id) => ({ url: `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`, alt: "" });

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@lumora.com";
  const existingAdmin = await User.findOne({ email: adminEmail.toLowerCase() });
  if (!existingAdmin) {
    await User.create({
      name: "Store Admin",
      email: adminEmail,
      password: process.env.SEED_ADMIN_PASSWORD || "Admin@12345",
      role: "admin",
    });
  }

  const cats = {};
  for (const [i, name] of ["Women", "Men", "Home & Living", "Beauty", "Accessories"].entries()) {
    const slug = name === "Home & Living" ? "home-living" : slugify(name, { lower: true, strict: true });
    cats[name] = await Category.findOneAndUpdate(
      { slug },
      { $set: { name, slug, order: i, isActive: true } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  const sizes = ["XS", "S", "M", "L", "XL"];
  const mk = (title, cat, price, compare, photo, extra = {}) => ({
    title,
    slug: slugify(title, { lower: true, strict: true }),
    category: cats[cat]._id,
    price,
    compareAtPrice: compare,
    images: [img(photo)],
    description: `${title}. Designed to be worn and used every day.`,
    details: ["Free returns within 30 days", "Care instructions on the label"],
    isNewArrival: true,
    isFeatured: true,
    stock: 25,
    colors: ["Sage", "Cream"],
    ...extra,
  });

  const products = [
    mk("Linen Shirt", "Men", 49, 62, "photo-1596755094514-f87e34085b2c", { sizes, colors: ["Sage", "Sand"] }),
    mk("Minimal Sneakers", "Men", 79, null, "photo-1549298916-b41d501d3772", { sizes: ["7", "8", "9", "10", "11"] }),
    mk("Scented Candle", "Home & Living", 36, null, "photo-1602874801007-bd36c3a5b0d5", { colors: ["Vanilla"] }),
    mk("Straw Hat", "Accessories", 35, 45, "photo-1521369909029-2afed882baee", { colors: ["Natural"] }),
    mk("Gold Hoops", "Accessories", 39, null, "photo-1535632066927-ab7c9ab60908", { colors: ["Gold"] }),
    mk("Luxe Handbag", "Accessories", 129, 159, "photo-1584917865442-de89df76afd3", { colors: ["Beige", "Sage"], isFlashSale: true }),
    mk("Wrap Midi Dress", "Women", 89, 110, "photo-1595777457583-95e059d581b8", { sizes, colors: ["Sage", "Blush"], isFlashSale: true }),
    mk("Rose Facial Oil", "Beauty", 28, null, "photo-1556228720-195a672e8a03", { colors: [] }),
    mk("Ceramic Vase", "Home & Living", 42, null, "photo-1578500494198-246f612d3b3d", { colors: ["White"] }),
  ];
  for (const p of products) {
    await Product.findOneAndUpdate(
      { slug: p.slug },
      { $set: p, $setOnInsert: { status: "active" } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  await Coupon.findOneAndUpdate(
    { code: "WELCOME10" },
    { $set: { code: "WELCOME10", type: "percentage", value: 10, perCustomerLimit: 1, isActive: true } },
    { upsert: true, setDefaultsOnInsert: true }
  );
  await Coupon.findOneAndUpdate(
    { code: "FREESHIP" },
    { $set: { code: "FREESHIP", type: "free_shipping", value: 0, isActive: true } },
    { upsert: true, setDefaultsOnInsert: true }
  );

  console.log("Seeded. Admin login:", process.env.SEED_ADMIN_EMAIL || "admin@lumora.com");
  await mongoose.disconnect();
})();
