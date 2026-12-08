const PushSubscription = require("../models/PushSubscription");
const { isAllowedEndpoint } = require("../services/push");
const { MEAL_TYPES } = require("../config/notifications");

const cleanPrefs = (raw = {}) =>
  Object.fromEntries(MEAL_TYPES.map((m) => [m, raw[m] === undefined ? true : !!raw[m]]));

const validSub = (s) =>
  s &&
  typeof s.endpoint === "string" &&
  s.endpoint.length < 1000 &&
  isAllowedEndpoint(s.endpoint) &&
  typeof s.keys?.p256dh === "string" &&
  typeof s.keys?.auth === "string";

const subscribeAs = (audience) => async (req, res) => {
  try {
    const { subscription, prefs } = req.body || {};
    if (!validSub(subscription)) return res.status(400).json({ success: false, error: "Invalid subscription" });

    const existing = await PushSubscription.findOne({ endpoint: subscription.endpoint }).select("audience");
    // A public caller must never downgrade/overwrite an admin browser's subscription.
    if (existing && existing.audience === "admin" && audience === "user") {
      return res.json({ success: true, audience: "admin" });
    }

    await PushSubscription.findOneAndUpdate(
      { endpoint: subscription.endpoint },
      {
        $set: {
          keys: { p256dh: subscription.keys.p256dh, auth: subscription.keys.auth },
          audience,
          prefs: cleanPrefs(prefs),
          snoozedUntil: null,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    res.status(201).json({ success: true, audience });
  } catch (err) {
    console.error("subscribe error:", err);
    res.status(500).json({ success: false, error: "Could not save subscription" });
  }
};

exports.getVapidKey = (req, res) => {
  res.json({ success: true, publicKey: process.env.VAPID_PUBLIC_KEY || null });
};

exports.subscribeUser = subscribeAs("user");
exports.subscribeAdmin = subscribeAs("admin");

exports.updatePrefs = async (req, res) => {
  try {
    const { endpoint, prefs } = req.body || {};
    if (typeof endpoint !== "string") return res.status(400).json({ success: false, error: "endpoint required" });
    const r = await PushSubscription.updateOne({ endpoint }, { $set: { prefs: cleanPrefs(prefs) } });
    res.json({ success: true, found: r.matchedCount > 0 });
  } catch (err) {
    res.status(500).json({ success: false, error: "Could not update preferences" });
  }
};

exports.unsubscribe = async (req, res) => {
  try {
    const { endpoint } = req.body || {};
    if (typeof endpoint !== "string") return res.status(400).json({ success: false, error: "endpoint required" });
    await PushSubscription.deleteOne({ endpoint });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: "Could not unsubscribe" });
  }
};

// Used by the "Snooze 1h" button on admin reminder notifications.
exports.snooze = async (req, res) => {
  try {
    const { endpoint, minutes = 60 } = req.body || {};
    if (typeof endpoint !== "string") return res.status(400).json({ success: false, error: "endpoint required" });
    const mins = Math.min(Math.max(parseInt(minutes) || 60, 5), 24 * 60);
    await PushSubscription.updateOne(
      { endpoint, audience: "admin" },
      { $set: { snoozedUntil: new Date(Date.now() + mins * 60000) } }
    );
    res.json({ success: true, minutes: mins });
  } catch (err) {
    res.status(500).json({ success: false, error: "Could not snooze" });
  }
};
