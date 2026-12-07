const mongoose = require("mongoose");

// Idempotency + throttling ledger. The unique `key` is what guarantees that
//   - users get at most ONE "menu is up" push per meal per day, even if the
//     scheduler fires twice or two ticks overlap
//   - admin reminders respect `repeatEveryMin`
const NotificationLogSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true }, // e.g. user:27-10-2026:lunch
  lastSentAt: { type: Date, default: Date.now },
  count: { type: Number, default: 1 },
  stats: { type: Object },
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 7 }, // auto-delete after 7 days
});

module.exports = mongoose.model("NotificationLog", NotificationLogSchema);
