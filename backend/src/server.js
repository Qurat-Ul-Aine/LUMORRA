const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");
const crypto = require("crypto");
const connectDB = require("./config/db");
const { notFound, errorHandler } = require("./middleware/error");

for (const key of ["MONGO_URI", "JWT_SECRET"]) {
  if (!process.env[key]) {
    console.error(`Missing ${key} in .env (copy .env.example to .env)`);
    process.exit(1);
  }
}

if (process.env.NODE_ENV === "production" && process.env.JWT_SECRET.length < 32) {
  console.error("JWT_SECRET must be at least 32 characters in production");
  process.exit(1);
}

const app = express();
app.set("trust proxy", 1);

function parseConfiguredOrigins(name, value) {
  if (!value) return [];
  return value.split(",").map((candidate) => candidate.trim()).filter(Boolean).map((candidate) => {
    let url;
    try {
      url = new URL(candidate);
    } catch {
      throw new Error(`${name} must contain absolute HTTP(S) origins`);
    }

    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      throw new Error(`${name} must contain origins only, without paths or credentials`);
    }
    return url.origin;
  }).filter(Boolean);
}

const isProduction = process.env.NODE_ENV === "production";
const configuredOrigins = [
  ...parseConfiguredOrigins("FRONTEND_ORIGINS", process.env.FRONTEND_ORIGINS),
  ...parseConfiguredOrigins("CLIENT_URL", process.env.CLIENT_URL),
  ...parseConfiguredOrigins("ADMIN_URL", process.env.ADMIN_URL),
];
if (isProduction && configuredOrigins.length === 0) {
  throw new Error("Configure FRONTEND_ORIGINS, CLIENT_URL, or ADMIN_URL in production");
}

const developmentOrigins = isProduction
  ? []
  : ["http://localhost:3000", "http://localhost:5173", "http://127.0.0.1:3000", "http://127.0.0.1:5173"];
const allowedOrigins = new Set([...configuredOrigins, ...developmentOrigins]);

app.use(helmet());
app.use(
  cors({
    origin: (origin, cb) => {
      cb(null, Boolean(origin) && allowedOrigins.has(origin));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
if (process.env.NODE_ENV !== "test") app.use(morgan("dev"));

const csrfCookieName = "lumora_csrf";
const csrfTokenLifetimeSeconds = 2 * 60 * 60;
const createCsrfToken = () => {
  const nonce = crypto.randomBytes(32).toString("hex");
  const expiresAt = Math.floor(Date.now() / 1000) + csrfTokenLifetimeSeconds;
  const payload = `${nonce}.${expiresAt}`;
  const signature = crypto.createHmac("sha256", process.env.JWT_SECRET).update(payload).digest("hex");
  return { token: `${payload}.${signature}`, expiresAt };
};
const validCsrfToken = (token, now = Math.floor(Date.now() / 1000)) => {
  if (typeof token !== "string") return false;
  const [nonce, expiresText, signature, ...extra] = token.split(".");
  if (
    extra.length ||
    !/^[a-f0-9]{64}$/i.test(nonce || "") ||
    !/^\d{10}$/.test(expiresText || "") ||
    !/^[a-f0-9]{64}$/i.test(signature || "")
  ) return false;

  const expiresAt = Number(expiresText);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now || expiresAt > now + csrfTokenLifetimeSeconds) {
    return false;
  }

  const payload = `${nonce}.${expiresText}`;
  const expected = crypto.createHmac("sha256", process.env.JWT_SECRET).update(payload).digest();
  const supplied = Buffer.from(signature, "hex");
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
};

app.get("/api/auth/csrf", (req, res) => {
  const { token, expiresAt } = createCsrfToken();
  res.set("Cache-Control", "no-store");
  res.cookie(csrfCookieName, token, {
    httpOnly: false,
    sameSite: isProduction ? "none" : "lax",
    secure: isProduction,
    path: "/",
    maxAge: csrfTokenLifetimeSeconds * 1000,
  });
  res.json({ csrfToken: token, expiresAt: expiresAt * 1000 });
});

app.use("/api", (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();

  const origin = req.get("origin");
  if (!origin || !allowedOrigins.has(origin)) {
    return res.status(403).json({ message: "Request origin is missing or not allowed" });
  }

  const headerToken = req.get("x-csrf-token");
  const cookieToken = req.cookies?.[csrfCookieName];
  if (!headerToken || !cookieToken || headerToken !== cookieToken || !validCsrfToken(headerToken)) {
    return res.status(403).json({ message: "Invalid or missing CSRF token" });
  }
  next();
});

app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false }));
app.use("/api/auth/login", rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, message: { message: "Too many attempts, try again later" } }));

app.get("/api/health", (req, res) => res.json({ ok: true, time: new Date().toISOString() }));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/orders", require("./routes/orders"));
app.use("/api", require("./routes/catalog"));
app.use("/api", require("./routes/extras"));

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
const startServer = () =>
  connectDB()
    .then(() => app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`)))
    .catch((e) => {
      console.error("Could not connect to MongoDB:", e.message);
      process.exit(1);
    });

if (require.main === module) startServer();
module.exports = app;
