const rateLimit = require("express-rate-limit");

// Public push endpoints: generous for real users, tight enough to stop spam-subscribing.
exports.pushLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, error: "Too many requests, try again later." },
});

// Authentication endpoints: limit brute-force and credential stuffing
exports.authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, error: "Too many login/registration attempts. Please try again after 15 minutes." },
});
