const mongoose = require("mongoose");

const itemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  variantId: mongoose.Schema.Types.ObjectId,
  title: String,
  image: String,
  sku: String,
  size: String,
  color: String,
  price: { type: Number, required: true }, // price snapshot at purchase time
  quantity: { type: Number, required: true, min: 1 },
});

const eventSchema = new mongoose.Schema({
  status: String,
  note: String,
  by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  at: { type: Date, default: Date.now },
});

const STATUSES = ["pending", "confirmed", "packed", "shipped", "out_for_delivery", "delivered", "cancelled"];

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    email: { type: String, required: true, lowercase: true },
    items: [itemSchema],
    shippingAddress: {
      fullName: String,
      phone: String,
      line1: String,
      line2: String,
      city: String,
      state: String,
      postalCode: String,
      country: String,
    },
    shippingMethod: { type: String, enum: ["standard", "express", "pickup"], default: "standard" },
    paymentMethod: { type: String, enum: ["card", "paypal", "apple_pay", "cod"], required: true },
    paymentStatus: { type: String, enum: ["unpaid", "paid", "refunded", "partially_refunded"], default: "unpaid" },
    status: { type: String, enum: STATUSES, default: "pending", index: true },
    subtotal: Number,
    discount: Number,
    shippingCost: Number,
    tax: Number,
    total: Number,
    refundedAmount: { type: Number, default: 0 },
    coupon: { code: String, amount: Number },
    tracking: { carrier: String, number: String },
    notes: String,
    internalNotes: String,
    timeline: [eventSchema],
  },
  { timestamps: true }
);

orderSchema.pre("save", function (next) {
  if (!this.orderNumber) {
    this.orderNumber = "LM-" + Date.now().toString().slice(-7) + Math.floor(100 + Math.random() * 900);
  }
  next();
});

orderSchema.statics.STATUSES = STATUSES;
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
module.exports = mongoose.model("Order", orderSchema);
