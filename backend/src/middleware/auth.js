const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { ApiError, asyncHandler } = require("../utils/helpers");

const readToken = (req) => {
  const h = req.headers.authorization;
  if (h && h.startsWith("Bearer ")) return h.slice(7);
  return req.cookies?.token || null;
};

// Requires a valid login
const protect = asyncHandler(async (req, res, next) => {
  const token = readToken(req);
  if (!token) throw new ApiError(401, "Please log in to continue");
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new ApiError(401, "Your session has expired. Please log in again");
  }
  const user = await User.findById(payload.id);
  if (!user || user.isBlocked) throw new ApiError(401, "Account not available");
  req.user = user;
  next();
});

// Logged in if token present, otherwise continues as guest
const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = readToken(req);
  if (token) {
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      if (payload?.id) {
        const user = await User.findById(payload.id);
        if (user && !user.isBlocked) req.user = user;
      }
    } catch {
      /* ignore, treat as guest */
    }
  }
  next();
});

const restrictTo =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) throw new ApiError(401, "Please log in to continue");
    if (!roles.includes(req.user.role)) throw new ApiError(403, "You don't have access to this");
    next();
  };

module.exports = { protect, optionalAuth, restrictTo };
