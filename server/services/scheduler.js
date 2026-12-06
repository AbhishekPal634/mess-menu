// Pure scheduling logic – no DB, no network – so it is trivially testable.
const { MEALS, USER_NOTIFY_BEFORE_MIN } = require("../config/notifications");
const { istDateStr, istInstant, MIN } = require("../utils/time");

// Meal occurrences (today's / tomorrow's) whose notification window is open at `now`.
function activeOccurrences(now, type, cfg = MEALS[type]) {
  const out = [];
  for (const offset of [0, 1]) {
    const start = istInstant(offset, cfg.start, now);
    const notifyAt = start - USER_NOTIFY_BEFORE_MIN * MIN;
    const remindFrom = start - cfg.remindBeforeMin * MIN;
    if (now < start && now >= Math.min(notifyAt, remindFrom)) {
      out.push({ type, offset, dateStr: istDateStr(offset, now), start, notifyAt, remindFrom });
    }
  }
  return out;
}

// Decide what (if anything) to do for one occurrence, given that meal's menu doc.
//   menu not updated for that date  -> remind the admin (escalated once users are overdue)
//   menu updated and notify time hit -> notify users
function decide(occ, now, menu) {
  const ready = !!menu && menu.date === occ.dateStr;
  if (!ready) {
    return now >= occ.remindFrom ? { kind: "admin", ...occ, escalated: now >= occ.notifyAt } : null;
  }
  return now >= occ.notifyAt ? { kind: "user", ...occ } : null;
}

module.exports = { activeOccurrences, decide };
