const Menu = require("../models/menuModel");
const PushSubscription = require("../models/PushSubscription");
const NotificationLog = require("../models/NotificationLog");
const { MEALS, MEAL_TYPES } = require("../config/notifications");
const { activeOccurrences, decide } = require("./scheduler");
const { sendToMany } = require("./push");
const { formatTime12, MIN } = require("../utils/time");

const CLIENT_URL = () => (process.env.CLIENT_URL || "").replace(/\/$/, "");

// ---- idempotency helpers ---------------------------------------------------

// Succeeds exactly once per key (unique index makes this race-safe).
async function claimOnce(key, now) {
  try {
    await NotificationLog.create({ key, lastSentAt: new Date(now) });
    return true;
  } catch (e) {
    if (e.code === 11000) return false;
    throw e;
  }
}

// Succeeds at most once per `repeatMs` (2 min slack so scheduler jitter can't skip a slot).
async function claimRepeating(key, now, repeatMs) {
  if (await claimOnce(key, now)) return true;
  const hit = await NotificationLog.findOneAndUpdate(
    { key, lastSentAt: { $lte: new Date(now - repeatMs + 2 * MIN) } },
    { $set: { lastSentAt: new Date(now) }, $inc: { count: 1 } }
  );
  return !!hit;
}

// ---- payload builders ------------------------------------------------------

function summarize(menu, type) {
  let names = [];
  if (type === "snacks") names = (menu.items || []).flatMap((c) => (c.items || []).map((i) => i.name));
  else names = (menu.items || []).filter(Boolean);
  const head = names.slice(0, 4).join(", ");
  const more = names.length > 4 ? ` +${names.length - 4} more` : "";
  return (head + more) || "Tap to see today's menu";
}

function userPayload(occ, menu) {
  const cfg = MEALS[occ.type];
  return {
    kind: "user",
    meal: occ.type,
    title: `🍽️ ${cfg.label} at ${formatTime12(cfg.start)}`,
    body: summarize(menu, occ.type),
    tag: `menu-${occ.type}`,
    url: `${CLIENT_URL()}/?meal=${occ.type}`,
  };
}

function adminPayload(occ) {
  const cfg = MEALS[occ.type];
  const isTomorrow = occ.offset === 1;
  const when = isTomorrow ? "tomorrow" : "today";
  return {
    kind: "admin",
    meal: occ.type,
    title: occ.escalated ? `⚠️ ${cfg.label} menu is overdue` : `Update the ${cfg.label.toLowerCase()} menu`,
    body: occ.escalated
      ? `Students expected the ${cfg.label.toLowerCase()} menu by now. ${cfg.label} starts at ${formatTime12(cfg.start)}.`
      : `${cfg.label} (${when}) starts at ${formatTime12(cfg.start)} and the menu isn't updated yet.`,
    tag: `admin-${occ.type}`,
    url: `${CLIENT_URL()}/mess/dashboard?meal=${occ.type}&day=${when}`,
  };
}

// ---- actions ---------------------------------------------------------------

async function notifyUsers(occ, menu, now) {
  const key = `user:${occ.dateStr}:${occ.type}`;
  if (!(await claimOnce(key, now))) return { key, skipped: "already-sent" };

  try {
    const subs = await PushSubscription.find({ audience: "user", [`prefs.${occ.type}`]: true })
      .select("endpoint keys")
      .lean();
    const ttl = Math.max(60, Math.floor((occ.start - now) / 1000)); // useless after the meal starts
    const stats = await sendToMany(subs, userPayload(occ, menu), {
      TTL: ttl,
      urgency: "normal",
      topic: `menu-${occ.type}`,
    });
    await NotificationLog.updateOne({ key }, { $set: { stats } });
    return { key, ...stats };
  } catch (err) {
    await NotificationLog.deleteOne({ key }); // let the next tick retry
    throw err;
  }
}

async function remindAdmins(occ, now) {
  const cfg = MEALS[occ.type];
  const key = `admin:${occ.dateStr}:${occ.type}`;
  if (!(await claimRepeating(key, now, cfg.repeatEveryMin * MIN))) return { key, skipped: "throttled" };

  const subs = await PushSubscription.find({
    audience: "admin",
    [`prefs.${occ.type}`]: true,
    $or: [{ snoozedUntil: null }, { snoozedUntil: { $lte: new Date(now) } }],
  })
    .select("endpoint keys")
    .lean();
  const stats = await sendToMany(subs, adminPayload(occ), { TTL: 10 * 60, urgency: "high", topic: `admin-${occ.type}` });
  return { key, escalated: occ.escalated, ...stats };
}

/**
 * One scheduler pass. Safe to call as often as you like (idempotent).
 * Most calls exit before touching the database.
 */
async function tick(now = Date.now()) {
  const occs = MEAL_TYPES.flatMap((t) => activeOccurrences(now, t));
  if (occs.length === 0) return { at: new Date(now).toISOString(), idle: true, results: [] };

  const menus = await Menu.find({ type: { $in: [...new Set(occs.map((o) => o.type))] } }).lean();
  const byType = Object.fromEntries(menus.map((m) => [m.type, m]));

  const results = [];
  for (const occ of occs) {
    const action = decide(occ, now, byType[occ.type]);
    if (!action) continue;
    try {
      results.push(
        action.kind === "user"
          ? { action: "user", meal: occ.type, ...(await notifyUsers(action, byType[occ.type], now)) }
          : { action: "admin", meal: occ.type, ...(await remindAdmins(action, now)) }
      );
    } catch (err) {
      console.error("tick action failed:", err);
      results.push({ action: action.kind, meal: occ.type, error: err.message });
    }
  }
  return { at: new Date(now).toISOString(), idle: false, results };
}

module.exports = { tick };
