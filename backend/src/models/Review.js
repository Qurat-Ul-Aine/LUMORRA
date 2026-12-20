const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: String,
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, trim: true },
    body: { type: String, required: true, trim: true },
    photos: [String],
    fit: { type: String, enum: ["runs_small", "true_to_size", "runs_large"] },
    verifiedPurchase: { type: Boolean, default: false },
    helpfulVotes: { type: Number, default: 0 },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
    reply: String,
  },
  { timestamps: true }
);

reviewSchema.index({ product: 1, user: 1 }, { unique: true });
reviewSchema.index({ product: 1, status: 1, createdAt: -1 });

// Keep product rating in sync with approved reviews
reviewSchema.statics.recalc = async function (productId) {
  const [r] = await this.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(productId), status: "approved" } },
    { $group: { _id: "$product", avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  await mongoose.model("Product").findByIdAndUpdate(productId, {
    ratingAverage: r ? +r.avg.toFixed(2) : 0,
    ratingCount: r ? r.count : 0,
  });
};

module.exports = mongoose.model("Review", reviewSchema);
