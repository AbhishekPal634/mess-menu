import api from "./api";

let cachedVapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY || "";
let vapidKeyPromise = null;
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const PREFS_KEY = "pushPrefs";

export const MEALS = ["breakfast", "lunch", "dinner"];
export const DEFAULT_PREFS = { breakfast: true, lunch: true, dinner: true };

export const isBrowserPushCapable = () =>
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

export const isPushSupported = () => isBrowserPushCapable() && !!cachedVapidKey;

export async function resolveVapidKey() {
  if (cachedVapidKey) return cachedVapidKey;
  if (!vapidKeyPromise) {
    vapidKeyPromise = api
      .get("/push/vapid-key")
      .then((res) => {
        if (res.data?.publicKey) {
          cachedVapidKey = res.data.publicKey;
        }
        return cachedVapidKey;
      })
      .catch(() => "")
      .finally(() => {
        vapidKeyPromise = null;
      });
  }
  return vapidKeyPromise;
}

// iPhones only allow web push for sites added to the Home Screen (iOS/iPadOS 16.4+).
export const needsIosInstall = () => {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone;
  return ios && !standalone;
};

export const loadPrefs = () => {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || "{}") };
  } catch {
    return { ...DEFAULT_PREFS };
  }
};
const savePrefs = (p) => {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* private mode */ }
};

const urlBase64ToUint8Array = (b64) => {
  const padded = (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
};

async function getRegistration() {
  // ?api=… lets the worker call our API for the "Turn off" / "Snooze" buttons
  await navigator.serviceWorker.register(`/sw.js?api=${encodeURIComponent(API_URL)}`);
  return navigator.serviceWorker.ready;
}

export async function getSubscriptionState() {
  if (!isPushSupported()) return { subscribed: false };
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  return { subscribed: !!sub && Notification.permission === "granted" };
}

/** Must be called from a click handler – browsers block permission prompts otherwise. */
export async function enablePush({ audience = "user", prefs = DEFAULT_PREFS } = {}) {
  const vapidPublicKey = await resolveVapidKey();
  if (!isBrowserPushCapable() || !vapidPublicKey) {
    throw new Error("Notifications aren't supported on this browser.");
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      permission === "denied"
        ? "Notifications are blocked. Click the lock icon in the address bar and allow notifications."
        : "Permission was dismissed."
    );
  }

  const reg = await getRegistration();
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    });
  }

  const body = { subscription: sub.toJSON(), prefs };
  if (audience === "admin") {
    await api.post("/push/subscribe/admin", body, {
      headers: { Authorization: `Bearer ${localStorage.getItem("authToken")}` },
    });
  } else {
    await api.post("/push/subscribe", body);
  }
  savePrefs(prefs);
  return prefs;
}

export async function updatePrefs(prefs) {
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = reg && (await reg.pushManager.getSubscription());
  if (!sub) return;
  await api.patch("/push/prefs", { endpoint: sub.endpoint, prefs });
  savePrefs(prefs);
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = reg && (await reg.pushManager.getSubscription());
  if (!sub) return;
  const endpoint = sub.endpoint;
  await sub.unsubscribe();                                   // browser side
  await api.post("/push/unsubscribe", { endpoint }).catch(() => {}); // server side (best effort)
}
