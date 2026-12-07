const assert = require("assert");
const { activeOccurrences, decide } = require("../services/scheduler");
const { istInstant, istDateStr } = require("../utils/time");

// helper: build an epoch for "dd-mm-yyyy HH:MM IST"
const at = (d, hhmm) => { const [dd, mm, yy] = d.split("-").map(Number); const [h, m] = hhmm.split(":").map(Number); return Date.UTC(yy, mm - 1, dd, h, m) - 330 * 60000; };
const MEAL = (type, now, menuDate) => activeOccurrences(now, type).map(o => decide(o, now, menuDate ? { date: menuDate } : null)).filter(Boolean);

// time helpers
assert.strictEqual(istDateStr(0, at("27-10-2026", "00:10")), "27-10-2026");     // just after IST midnight (still prev day in UTC)
assert.strictEqual(istDateStr(0, at("27-10-2026", "23:50")), "27-10-2026");
assert.strictEqual(istDateStr(1, at("31-12-2026", "10:00")), "01-01-2027");      // year rollover
assert.strictEqual(istInstant(0, "12:00", at("27-10-2026", "03:00")), at("27-10-2026", "12:00"));

// --- LUNCH 12:00. admin reminders from 09:00, users at 11:00 ---
assert.deepStrictEqual(MEAL("lunch", at("27-10-2026", "08:59"), null), []);                    // too early
let r = MEAL("lunch", at("27-10-2026", "09:00"), "26-10-2026");                                  // stale (yesterday's) menu
assert.strictEqual(r.length, 1); assert.strictEqual(r[0].kind, "admin"); assert.strictEqual(r[0].escalated, false);
r = MEAL("lunch", at("27-10-2026", "10:59"), null);                                              // no menu doc at all
assert.strictEqual(r[0].kind, "admin"); assert.strictEqual(r[0].escalated, false);
r = MEAL("lunch", at("27-10-2026", "11:00"), "26-10-2026");                                      // users overdue -> escalate
assert.strictEqual(r[0].kind, "admin"); assert.strictEqual(r[0].escalated, true);
assert.deepStrictEqual(MEAL("lunch", at("27-10-2026", "12:00"), "26-10-2026"), []);              // meal started -> stop nagging
assert.deepStrictEqual(MEAL("lunch", at("27-10-2026", "09:30"), "27-10-2026"), []);              // updated early: nothing yet
r = MEAL("lunch", at("27-10-2026", "11:00"), "27-10-2026");                                      // updated -> users notified at T-1h
assert.strictEqual(r.length, 1); assert.strictEqual(r[0].kind, "user");
r = MEAL("lunch", at("27-10-2026", "11:40"), "27-10-2026");                                      // admin updated late: users still notified
assert.strictEqual(r[0].kind, "user");

// --- BREAKFAST 07:30: reminders start 21:00 the evening before, for TOMORROW's date ---
assert.deepStrictEqual(MEAL("breakfast", at("27-10-2026", "20:59"), "27-10-2026"), []);
r = MEAL("breakfast", at("27-10-2026", "21:00"), "27-10-2026");                                  // menu still says today -> remind
assert.strictEqual(r[0].kind, "admin"); assert.strictEqual(r[0].dateStr, "28-10-2026");
assert.deepStrictEqual(MEAL("breakfast", at("27-10-2026", "21:30"), "28-10-2026"), []);          // admin set "Tomorrow" -> quiet
r = MEAL("breakfast", at("28-10-2026", "06:30"), "28-10-2026");                                  // next morning T-1h -> users
assert.strictEqual(r[0].kind, "user"); assert.strictEqual(r[0].dateStr, "28-10-2026");

// --- no cross-talk: at lunch time, tomorrow's breakfast window is not open ---
assert.deepStrictEqual(activeOccurrences(at("27-10-2026", "10:00"), "breakfast"), []);
console.log("all scheduler tests passed");
