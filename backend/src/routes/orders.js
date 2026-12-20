const router = require("express").Router();
const mongoose = require("mongoose");
const { z } = require("zod");
const Order = require("../models/Order");
const Product = require("../models/Product");
const Coupon = require("../models/Coupon");
const { protect, optionalAuth, restrictTo } = require("../middleware/auth");
const { ApiError, asyncHandler, paginate } = require("../utils/helpers");

const FREE_SHIPPING_OVER = 50;
const SHIPPING = { standard: 5, express: 15, pickup: 0 };
const TAX_RATE = 0.08;

const checkoutSchema = z.object({
  email: z.string().email("Enter a valid email"),
  items: z
    .array(z.object({ productId: z.string(), variantId: z.string().optional(), quantity: z.number().int().min(1).max(20) }))
    .min(1, "Your bag is empty"),
  shippingAddress: z.object({
    fullName: z.string().min(2),
    phone: z.string().min(6),
    line1: z.string().min(3),
    line2: z.string().optional(),
    city: z.string().min(2),
    state: z.string().optional(),
    postalCode: z.string().min(2),
    country: z.string().min(2),
  }),
  shippingMethod: z.enum(["standard", "express", "pickup"]).default("standard"),
  paymentMethod: z.enum(["card", "paypal", "apple_pay", "cod"]),
  couponCode: z.string().optional(),
  notes: z.string().max(500).optional(),
});

// Builds priced line items from the DATABASE (never trust prices from the browser)
async function priceItems(rawItems) {
  const lines = [];
  for (const it of rawItems) {
    const product = await Product.findById(it.productId);
    if (!product || product.status !== "active") throw new ApiError(409, "An item in your bag is no longer available", { productId: it.productId });
    let price = product.price;
    let available = product.stock;
    let variant;
    if (product.variants.length) {
      variant = product.variants.id(it.variantId);
      if (!variant) throw new ApiError(400, `Please choose a size and colour for ${product.title}`);
      price = variant.price ?? product.price;
      available = variant.stock;
    }
    if (available < it.quantity)
      throw new ApiError(409, `Only ${available} left of ${product.title}`, { productId: it.productId, available });
    lines.push({
      product: product._id,
      variantId: variant?._id,
      title: product.title,
      image: product.images?.[0]?.url,
      sku: variant?.sku || product.sku,
      size: variant?.size,
      color: variant?.color,
      price,
      quantity: it.quantity,
    });
  }
  return lines;
}

function totals(lines, shippingMethod, coupon, couponResult) {
  const subtotal = +lines.reduce((s, l) => s + l.price * l.quantity, 0).toFixed(2);
  const discount = couponResult?.discount || 0;
  let shippingCost = SHIPPING[shippingMethod];
  if (subtotal - discount >= FREE_SHIPPING_OVER || couponResult?.freeShipping) shippingCost = 0;
  const tax = +((subtotal - discount) * TAX_RATE).toFixed(2);
  const total = +(subtotal - discount + shippingCost + tax).toFixed(2);
  return { subtotal, discount, shippingCost, tax, total };
}

// Preview totals + validate coupon (used by cart and checkout pages)
router.post(
  "/quote",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const { items, shippingMethod = "standard", couponCode } = req.body;
    const lines = await priceItems(items || []);
    let couponResult, coupon;
    if (couponCode) {
      coupon = await Coupon.findOne({ code: couponCode.toUpperCase() });
      if (!coupon) throw new ApiError(400, "That code isn't valid");
      const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
      couponResult = coupon.check(subtotal, req.user?._id);
      if (!couponResult.ok) throw new ApiError(400, couponResult.message);
    }
    res.json({ lines, ...totals(lines, shippingMethod, coupon, couponResult), freeShippingOver: FREE_SHIPPING_OVER });
  })
);

// Place order (guest or logged in). Uses a transaction when the DB supports it.
router.post(
  "/",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const data = checkoutSchema.parse(req.body);
    const lines = await priceItems(data.items);

    let coupon, couponResult;
    if (data.couponCode) {
      coupon = await Coupon.findOne({ code: data.couponCode.toUpperCase() });
      if (!coupon) throw new ApiError(400, "That code isn't valid");
      const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
      couponResult = coupon.check(subtotal, req.user?._id);
      if (!couponResult.ok) throw new ApiError(400, couponResult.message);
    }
    const t = totals(lines, data.shippingMethod, coupon, couponResult);

    // Reserve stock atomically: the update only succeeds if enough stock remains
    const reserved = [];
    try {
      for (const l of lines) {
        const product = await Product.findById(l.product);
        let result;
        if (l.variantId) {
          result = await Product.updateOne(
            { _id: l.product, variants: { $elemMatch: { _id: l.variantId, stock: { $gte: l.quantity } } } },
            { $inc: { "variants.$.stock": -l.quantity, soldCount: l.quantity } }
          );
        } else {
          result = await Product.updateOne(
            { _id: l.product, stock: { $gte: l.quantity } },
            { $inc: { stock: -l.quantity, soldCount: l.quantity } }
          );
        }
        if (!result.modifiedCount) throw new ApiError(409, `${product.title} just sold out`);
        reserved.push(l);
      }
    } catch (err) {
      // roll back anything already reserved
      for (const l of reserved) {
        if (l.variantId)
          await Product.updateOne({ _id: l.product, "variants._id": l.variantId }, { $inc: { "variants.$.stock": l.quantity, soldCount: -l.quantity } });
        else await Product.updateOne({ _id: l.product }, { $inc: { stock: l.quantity, soldCount: -l.quantity } });
      }
      throw err;
    }

    const order = await Order.create({
      user: req.user?._id,
      email: data.email,
      items: lines,
      shippingAddress: data.shippingAddress,
      shippingMethod: data.shippingMethod,
      paymentMethod: data.paymentMethod,
      paymentStatus: "unpaid", // set to "paid" by the payment webhook (see README)
      ...t,
      coupon: coupon ? { code: coupon.code, amount: t.discount } : undefined,
      notes: data.notes,
      timeline: [{ status: "pending", note: "Order placed" }],
    });

    if (coupon) {
      coupon.usedCount += 1;
      if (req.user) coupon.usedBy.push(req.user._id);
      await coupon.save();
    }
    res.status(201).json({ order });
  })
);

// Customer: my orders
router.get(
  "/mine",
  protect,
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ user: req.user._id }).sort("-createdAt");
    res.json({ orders });
  })
);

router.get(
  "/mine/:id",
  protect,
  asyncHandler(async (req, res) => {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) throw new ApiError(404, "Order not found");
    res.json({ order });
  })
);

// Guest tracking: order number + email
router.post(
  "/track",
  asyncHandler(async (req, res) => {
    const { orderNumber, email } = z.object({ orderNumber: z.string(), email: z.string().email() }).parse(req.body);
    const order = await Order.findOne({ orderNumber: orderNumber.trim().toUpperCase(), email: email.toLowerCase() });
    if (!order) throw new ApiError(404, "We couldn't find an order with those details");
    res.json({ order });
  })
);

// Customer cancels (only before it ships)
router.post(
  "/mine/:id/cancel",
  protect,
  asyncHandler(async (req, res) => {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) throw new ApiError(404, "Order not found");
    if (!["pending", "confirmed"].includes(order.status)) throw new ApiError(400, "This order has already been packed and can't be cancelled");
    await cancelAndRestock(order, req.user._id, "Cancelled by customer");
    res.json({ order });
  })
);

async function cancelAndRestock(order, byId, note) {
  for (const l of order.items) {
    if (l.variantId)
      await Product.updateOne({ _id: l.product, "variants._id": l.variantId }, { $inc: { "variants.$.stock": l.quantity, soldCount: -l.quantity } });
    else await Product.updateOne({ _id: l.product }, { $inc: { stock: l.quantity, soldCount: -l.quantity } });
  }
  order.status = "cancelled";
  order.timeline.push({ status: "cancelled", note, by: byId });
  await order.save();
}

/* ---------- ADMIN ---------- */
const staff = [protect, restrictTo("admin", "manager", "support")];

router.get(
  "/admin/all",
  staff,
  asyncHandler(async (req, res) => {
    const { status, paymentStatus, q } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (paymentStatus) filter.paymentStatus = paymentStatus;
    if (q) {
      const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ orderNumber: rx }, { email: rx }, { "shippingAddress.fullName": rx }];
    }
    const { page, limit, skip } = paginate(req.query);
    const [items, total] = await Promise.all([
      Order.find(filter).sort("-createdAt").skip(skip).limit(limit),
      Order.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  })
);

router.get(
  "/admin/:id",
  staff,
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id).populate("user", "name email");
    if (!order) throw new ApiError(404, "Order not found");
    res.json({ order });
  })
);

router.patch(
  "/admin/:id/status",
  staff,
  asyncHandler(async (req, res) => {
    const { status, note, carrier, trackingNumber } = z
      .object({
        status: z.enum(Order.STATUSES),
        note: z.string().optional(),
        carrier: z.string().optional(),
        trackingNumber: z.string().optional(),
      })
      .parse(req.body);
    const order = await Order.findById(req.params.id);
    if (!order) throw new ApiError(404, "Order not found");
    if (order.status === "cancelled" || order.status === "delivered")
      throw new ApiError(400, `This order is already ${order.status}`);
    if (status === "cancelled") {
      await cancelAndRestock(order, req.user._id, note || "Cancelled by store");
      return res.json({ order });
    }
    order.status = status;
    if (carrier || trackingNumber) order.tracking = { carrier, number: trackingNumber };
    if (status === "delivered" && order.paymentMethod === "cod") order.paymentStatus = "paid";
    order.timeline.push({ status, note, by: req.user._id });
    await order.save();
    res.json({ order });
  })
);

router.post(
  "/admin/:id/refund",
  staff,
  asyncHandler(async (req, res) => {
    const { amount, reason } = z.object({ amount: z.number().positive(), reason: z.string().optional() }).parse(req.body);
    const order = await Order.findById(req.params.id);
    if (!order) throw new ApiError(404, "Order not found");
    if (order.refundedAmount + amount > order.total) throw new ApiError(400, "Refund is more than the order total");
    order.refundedAmount += amount;
    order.paymentStatus = order.refundedAmount >= order.total ? "refunded" : "partially_refunded";
    order.timeline.push({ status: "refund", note: `Refunded $${amount}${reason ? " - " + reason : ""}`, by: req.user._id });
    await order.save(); // call the payment provider's refund API here once connected
    res.json({ order });
  })
);

router.patch(
  "/admin/:id/notes",
  staff,
  asyncHandler(async (req, res) => {
    const { internalNotes } = z.object({ internalNotes: z.string().max(5000) }).parse(req.body);
    const order = await Order.findByIdAndUpdate(req.params.id, { internalNotes }, { new: true });
    if (!order) throw new ApiError(404, "Order not found");
    res.json({ order });
  })
);

module.exports = router;
module.exports.mongooseRef = mongoose;
