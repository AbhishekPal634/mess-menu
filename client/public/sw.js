/* Mess Menu service worker – push notifications only (no offline caching, so it
   can never serve a stale menu). The API base URL is passed as ?api=… when the
   worker is registered, because a worker can't read Vite env vars. */
const API = new URL(self.location.href).searchParams.get("api") || "";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data && event.data.text() };
  }
  const isAdmin = data.kind === "admin";

  event.waitUntil(
    self.registration.showNotification(data.title || "Mess Menu", {
      body: data.body || "",
      icon: "/icon-192.png",
      tag: data.tag,                 // same tag => replaces the previous one instead of stacking
      renotify: !!data.tag,          // ...but still buzz/ding again
      requireInteraction: isAdmin,   // admin reminders stay on screen until handled
      data: { url: data.url || "/", kind: data.kind },
      actions: isAdmin
        ? [{ action: "open", title: "Update menu" }, { action: "snooze", title: "Snooze 1 h" }]
        : [{ action: "open", title: "View menu" }, { action: "mute", title: "Turn off" }],
    })
  );
});

async function post(path, body) {
  try {
    await fetch(API + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (_) { /* offline – the user can retry from the site */ }
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { url } = event.notification.data || {};

  event.waitUntil(
    (async () => {
      const sub = await self.registration.pushManager.getSubscription();

      if (event.action === "mute" && sub) {          // user: stop ALL notifications
        await post("/push/unsubscribe", { endpoint: sub.endpoint });
        await sub.unsubscribe();
        return;
      }
      if (event.action === "snooze" && sub) {        // admin: quiet for an hour
        await post("/push/snooze", { endpoint: sub.endpoint, minutes: 60 });
        return;
      }

      const target = new URL(url || "/", self.location.origin).href;
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of wins) {
        if (w.url.startsWith(self.location.origin) && "focus" in w) {
          await w.focus();
          if ("navigate" in w) await w.navigate(target);
          return;
        }
      }
      await self.clients.openWindow(target);
    })()
  );
});
