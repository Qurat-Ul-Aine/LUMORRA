const { ZodError } = require("zod");

const notFound = (req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ message: "Request body contains invalid JSON" });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({
      message: "Please check the highlighted fields",
      errors: err.errors.map((e) => ({ field: e.path.join("."), message: e.message })),
    });
  }
  if (err.name === "CastError") return res.status(400).json({ message: "Invalid id" });
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || "value";
    return res.status(409).json({ message: `That ${field} is already in use` });
  }
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({
    message: status === 500 ? "Something went wrong on our side" : err.message,
    ...(err.details && { details: err.details }),
  });
};

module.exports = { notFound, errorHandler };
