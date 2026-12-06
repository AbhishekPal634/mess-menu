const mongoose = require("mongoose");

const mealFlags = {
  breakfast: { type: Boolean, default: true },
  lunch: { type: Boolean, default: true },
  dinner: { type: Boolean, default: true },
};

const PushSubscriptionSchema = new mongoose.Schema(
  {
    endpoint: { type: String, required: true, unique: true },
    keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
    // One browser = one audience. 'admin' gets menu-update reminders,
    // 'user' gets "menu is up" notifications.
    audience: { type: String, enum: ["user", "admin"], default: "user", index: true },
    prefs: mealFlags,
    snoozedUntil: { type: Date, default: null }, // admin "Snooze 1h"
  },
  { timestamps: true }
);

module.exports = mongoose.model("PushSubscription", PushSubscriptionSchema);
