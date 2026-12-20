const router = require("express").Router();
const { z } = require("zod");
const User = require("../models/User");
const { protect } = require("../middleware/auth");
const { ApiError, asyncHandler, signToken } = require("../utils/helpers");

const signupSchema = z.object({
  name: z.string().min(2, "Enter your full name"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  phone: z.string().optional(),
});

const send = (res, user, status = 200) => {
  const token = signToken(user);
  res.cookie("token", token, {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 3600 * 1000,
  });
  res.status(status).json({
    user: { id: user._id, name: user.name, email: user.email, role: user.role, phone: user.phone },
  });
};

router.post(
  "/signup",
  asyncHandler(async (req, res) => {
    const data = signupSchema.parse(req.body);
    const user = await User.create({ ...data, role: "customer" }); // role can never be set from the client
    send(res, user, 201);
  })
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
    const user = await User.findOne({ email }).select("+password");
    if (user?.lockUntil && user.lockUntil > Date.now())
      throw new ApiError(429, "Too many failed attempts. Try again in a few minutes");
    if (!user || !(await user.matchPassword(password))) {
      if (user) {
        user.failedLogins += 1;
        if (user.failedLogins >= 5) {
          user.lockUntil = new Date(Date.now() + 10 * 60 * 1000);
          user.failedLogins = 0;
        }
        await user.save();
      }
      throw new ApiError(401, "Email or password is incorrect");
    }
    if (user.isBlocked) throw new ApiError(403, "This account has been suspended");
    user.failedLogins = 0;
    user.lockUntil = undefined;
    await user.save();
    send(res, user);
  })
);

router.post("/logout", (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  res.clearCookie("lumora_csrf", {
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  res.json({ message: "Logged out" });
});

router.get("/me", protect, (req, res) => res.json({ user: req.user }));

router.patch(
  "/me",
  protect,
  asyncHandler(async (req, res) => {
    const data = z
      .object({ name: z.string().min(2).optional(), phone: z.string().optional(), subscribedToNewsletter: z.boolean().optional() })
      .parse(req.body);
    Object.assign(req.user, data);
    await req.user.save();
    res.json({ user: req.user });
  })
);

router.post(
  "/change-password",
  protect,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = z
      .object({ currentPassword: z.string(), newPassword: z.string().min(8) })
      .parse(req.body);
    const user = await User.findById(req.user._id).select("+password");
    if (!(await user.matchPassword(currentPassword))) throw new ApiError(400, "Current password is incorrect");
    user.password = newPassword;
    await user.save();
    res.json({ message: "Password updated" });
  })
);

// Addresses
router.post(
  "/addresses",
  protect,
  asyncHandler(async (req, res) => {
    const address = z
      .object({
        label: z.string().min(1).optional(),
        fullName: z.string().min(2).optional(),
        phone: z.string().optional(),
        line1: z.string().min(3),
        line2: z.string().optional(),
        city: z.string().min(2),
        state: z.string().optional(),
        postalCode: z.string().min(2),
        country: z.string().min(2).optional(),
        isDefault: z.boolean().optional(),
      })
      .parse(req.body);
    if (address.isDefault) {
      for (const existing of req.user.addresses) existing.isDefault = false;
    }
    req.user.addresses.push(address);
    await req.user.save();
    res.status(201).json({ addresses: req.user.addresses });
  })
);
router.delete(
  "/addresses/:id",
  protect,
  asyncHandler(async (req, res) => {
    req.user.addresses.pull(req.params.id);
    await req.user.save();
    res.json({ addresses: req.user.addresses });
  })
);

// Wishlist
router.get(
  "/wishlist",
  protect,
  asyncHandler(async (req, res) => {
    await req.user.populate("wishlist");
    res.json({ items: req.user.wishlist });
  })
);
router.post(
  "/wishlist/:productId",
  protect,
  asyncHandler(async (req, res) => {
    const id = req.params.productId;
    const has = req.user.wishlist.some((p) => String(p) === id);
    if (has) req.user.wishlist.pull(id);
    else req.user.wishlist.push(id);
    await req.user.save();
    res.json({ saved: !has, count: req.user.wishlist.length });
  })
);

module.exports = router;
