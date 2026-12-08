const express = require("express");
const router = express.Router();
const c = require("../controllers/pushController");
const { verifyToken } = require("../middleware/authMiddleware");
const { pushLimiter } = require("../middleware/rateLimiters");

router.get("/vapid-key", c.getVapidKey);
router.post("/subscribe", pushLimiter, c.subscribeUser);                 // students (public)
router.post("/subscribe/admin", pushLimiter, verifyToken, c.subscribeAdmin); // mess admin (JWT)
router.patch("/prefs", pushLimiter, c.updatePrefs);
router.post("/unsubscribe", pushLimiter, c.unsubscribe);
router.post("/snooze", pushLimiter, c.snooze);

module.exports = router;
