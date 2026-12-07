const express = require("express");
const {
  register,
  login,
  refreshToken,
  logout,
} = require("../controllers/authController.js");
const { authLimiter } = require("../middleware/rateLimiters");

const router = express.Router();

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.post("/refresh", refreshToken);
router.post("/logout", logout);

module.exports = router;
