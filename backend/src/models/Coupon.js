const mongoose = require("mongoose");

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: { type: String, enum: ["percentage", "fixed", "free_shipping"], required: true },
    value: { type: Number, default: 0 },
    minOrder: { type: Number, default: 0 },
    maxUses: Number,
    usedCount: { type: Number, default: 0 },
    perCustomerLimit: { type: Number, default: 1 },
    usedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    startsAt: Date,
    expiresAt: Date,
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Returns { ok, message, discount, freeShipping }
couponSchema.methods.check = function (subtotal, userId) {
  const now = new Date();
  if (!this.isActive) return { ok: false, message: "This code is no longer active" };
  if (this.startsAt && now < this.startsAt) return { ok: false, message: "This code isn't active yet" };
  if (this.expiresAt && now > this.expiresAt) return { ok: false, message: "This code has expired" };
  if (this.maxUses && this.usedCount >= this.maxUses) return { ok: false, message: "This code has reached its usage limit" };
  if (subtotal < this.minOrder) return { ok: false, message: `Spend at least $${this.minOrder} to use this code` };
  if (userId && this.perCustomerLimit) {
    const used = this.usedBy.filter((u) => String(u) === String(userId)).length;
    if (used >= this.perCustomerLimit) return { ok: false, message: "You've already used this code" };
  }
  let discount = 0;
  if (this.type === "percentage") discount = +(subtotal * (this.value / 100)).toFixed(2);
  if (this.type === "fixed") discount = Math.min(this.value, subtotal);
  return { ok: true, discount, freeShipping: this.type === "free_shipping" };
};

module.exports = mongoose.model("Coupon", couponSchema);
