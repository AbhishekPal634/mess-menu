const crypto = require("crypto");
const { tick } = require("../services/notificationService");

const safeEqual = (a, b) => {
  const A = Buffer.from(a || "");
  const B = Buffer.from(b || "");
  return A.length === B.length && crypto.timingSafeEqual(A, B);
};

exports.runTick = async (req, res) => {
  const secret = process.env.CRON_SECRET;
  const bearer = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!secret || !safeEqual(bearer, secret)) return res.status(401).json({ success: false, error: "Unauthorized" });

  try {
    res.json({ success: true, ...(await tick()) });
  } catch (err) {
    console.error("tick failed:", err);
    res.status(500).json({ success: false, error: err.message });
  }
};
