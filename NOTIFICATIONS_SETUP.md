# Push notifications – setup

## How it works
```
cron-job.org ──every 5 min──▶ GET /api/cron/tick  (Bearer CRON_SECRET)
                                   │  (exits instantly unless a meal window is open)
                                   ▼
                     for each meal, per IST day:
                       menu NOT updated for that date ─▶ remind ADMIN (repeat every N min, stops at meal start)
                       menu updated + now ≥ start − 60m ─▶ notify USERS once (idempotent via NotificationLog)
```
Edit meal times in `server/config/notifications.js`. **Defaults (07:30 / 12:00 / 19:30) are guesses – set your real timings.**

## 1. Generate VAPID keys (once)
```bash
cd server && npx web-push generate-vapid-keys
```

## 2. Environment variables
Server (Vercel → server project → Settings → Environment Variables):
`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (mailto:you@…), `CRON_SECRET` (long random string)

Client: `VITE_VAPID_PUBLIC_KEY` (same public key). Redeploy both.

## 3. Schedule the tick (Vercel Hobby cron is once/day – too coarse)
Free options: **cron-job.org** (recommended) or a Cloudflare Worker cron trigger.
- URL: `https://<your-server>.vercel.app/api/cron/tick`
- Every 5 minutes
- Header: `Authorization: Bearer <CRON_SECRET>`

(On Vercel Pro you can instead add `"crons": [{ "path": "/api/cron/tick", "schedule": "*/5 * * * *" }]` to `server/vercel.json`;
Vercel sends the CRON_SECRET automatically.)

## 4. Test
```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<server>/api/cron/tick
# -> {"success":true,"idle":true,...}   (idle = no meal window open right now)
```
To force a window, temporarily set a meal's `start` to ~30 min from now in `config/notifications.js`.
`cd server && npm test` runs the scheduler unit tests.

## Behaviour notes
- One browser = one audience. The admin browser subscribes via the dashboard bell; students via the menu-page bell.
- iPhone: web push only works after "Add to Home Screen" (iOS/iPadOS 16.4+). The bell shows that hint automatically.
- Stop options: bell panel (per-meal checkboxes + "Turn off"), "Turn off" button on student notifications,
  "Snooze 1 h" button on admin reminders, and Chrome's own site settings.
- Dead subscriptions (uninstalled/revoked) are deleted automatically when the push service returns 404/410.
- **Close `/api/auth/register` first** – anyone who can register can log in as admin and subscribe as admin.
