// IST is a fixed +05:30 offset with no DST, so plain arithmetic is safe and
// avoids pulling in a date library. The server (Vercel) runs in UTC, so we
// must never use local-time getters for anything menu-related.
const IST_OFFSET_MS = 330 * 60 * 1000;
const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;
const pad = (n) => String(n).padStart(2, "0");

// "dd-mm-yyyy" in IST, matching the format stored in Menu.date
function istDateStr(offsetDays = 0, now = Date.now()) {
  const t = new Date(now + IST_OFFSET_MS + offsetDays * DAY);
  return `${pad(t.getUTCDate())}-${pad(t.getUTCMonth() + 1)}-${t.getUTCFullYear()}`;
}

// Epoch ms of "HH:MM IST" on (IST today + offsetDays)
function istInstant(offsetDays, hhmm, now = Date.now()) {
  const t = new Date(now + IST_OFFSET_MS);
  const [h, m] = hhmm.split(":").map(Number);
  return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() + offsetDays, h, m) - IST_OFFSET_MS;
}

function formatTime12(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
}

module.exports = { IST_OFFSET_MS, MIN, istDateStr, istInstant, formatTime12 };
