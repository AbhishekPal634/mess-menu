// ---------------------------------------------------------------------------
// Notification schedule. EDIT THESE to match your mess's real timings.
// All times are IST (Asia/Kolkata) 24h "HH:MM".
//
//   start            – when the meal actually begins
//   remindBeforeMin  – admin reminders START this many minutes before `start`
//                      (630 for breakfast = 9:00 PM the evening before, because
//                      breakfast menus are usually set the night before)
//   repeatEveryMin   – admin reminder repeats this often until the menu is updated
//
// Users are notified USER_NOTIFY_BEFORE_MIN minutes before `start`, but only
// once the admin has updated that meal's menu for that day.
// Admin reminders stop at `start` (no point nagging after the meal began).
// ---------------------------------------------------------------------------
const MEALS = {
  breakfast: { label: "Breakfast", start: "07:30", remindBeforeMin: 630, repeatEveryMin: 30 },
  lunch:     { label: "Lunch",     start: "12:00", remindBeforeMin: 180, repeatEveryMin: 15 },
  dinner:    { label: "Dinner",    start: "19:30", remindBeforeMin: 180, repeatEveryMin: 15 },
  // snacks intentionally left out – add an entry here to enable it.
};

const USER_NOTIFY_BEFORE_MIN = 60;

// Sanity check so a bad edit fails loudly at boot instead of silently never firing.
for (const [type, cfg] of Object.entries(MEALS)) {
  if (!/^\d{2}:\d{2}$/.test(cfg.start)) throw new Error(`MEALS.${type}.start must be HH:MM`);
  if (cfg.remindBeforeMin <= USER_NOTIFY_BEFORE_MIN)
    throw new Error(`MEALS.${type}.remindBeforeMin must be > ${USER_NOTIFY_BEFORE_MIN}`);
}

module.exports = { MEALS, USER_NOTIFY_BEFORE_MIN, MEAL_TYPES: Object.keys(MEALS) };
