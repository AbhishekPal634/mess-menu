const webpush = require("web-push");
const PushSubscription = require("../models/PushSubscription");

let configured = false;
function configure() {
  if (configured) return;
  const { VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = process.env;
  if (!VAPID_SUBJECT || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    throw new Error("VAPID_SUBJECT / VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY are not set");
  }
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  configured = true;
}

// The server POSTs to whatever endpoint a client registers, so only accept the
// real browser push services (prevents the endpoint being abused as an SSRF hop).
const ALLOWED_PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,                 // Chrome, Edge, Brave, Opera (Android + desktop)
  /^updates\.push\.services\.mozilla\.com$/, // Firefox
  /(^|\.)push\.apple\.com$/,                // Safari / iOS home-screen web apps
  /(^|\.)notify\.windows\.com$/,            // legacy Edge
];
function isAllowedEndpoint(endpoint) {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && ALLOWED_PUSH_HOSTS.some((re) => re.test(u.hostname));
  } catch {
    return false;
  }
}

const CONCURRENCY = 100;

/**
 * Send one payload to many subscriptions, in bounded-concurrency batches.
 * Subscriptions the push service reports as gone (404/410) are deleted so the
 * list never rots.
 */
async function sendToMany(subs, payload, options = {}) {
  configure();
  const body = JSON.stringify(payload);
  const dead = [];
  let sent = 0;
  let failed = 0;

  for (let i = 0; i < subs.length; i += CONCURRENCY) {
    await Promise.all(
      subs.slice(i, i + CONCURRENCY).map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, body, options);
          sent++;
        } catch (err) {
          if (err.statusCode === 404 || err.statusCode === 410) dead.push(s._id);
          else {
            failed++;
            console.error("push failed:", err.statusCode, err.body?.slice?.(0, 120));
          }
        }
      })
    );
  }

  if (dead.length) await PushSubscription.deleteMany({ _id: { $in: dead } });
  return { total: subs.length, sent, failed, removed: dead.length };
}

module.exports = { sendToMany, isAllowedEndpoint };
