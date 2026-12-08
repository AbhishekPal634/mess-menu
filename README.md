# Mess Menu

## Project Overview

The **Mess Menu Management System** is a full-stack web application designed to streamline managing and displaying daily meal menus for a campus or hostel mess. It provides two interfaces:

1. **Public Menu Page** - Displays the daily menu (Breakfast, Lunch, Special Snacks, Dinner) for students and visitors.
2. **Mess Management Dashboard** - Protected admin interface to manage and update daily meal items, prices, and serving dates.

## Features

- **Time-Aware Meal Display**: Automatically displays Breakfast, Lunch, Snacks, or Dinner based on the time of day, with direct deep-linking (`/?meal=breakfast|lunch|snacks|dinner`).
- **Dynamic Menu Management**: Edit items and dates for Breakfast, Lunch, Dinner, and categorized Special Snacks with INR pricing.
- **Web Push Notifications**: Optional student alerts 60 minutes before each meal (once updated) and automated admin update reminders with snooze and preference controls. See [NOTIFICATIONS_SETUP.md](./NOTIFICATIONS_SETUP.md).
- **Protected Admin Access**: JWT access and HTTP-only refresh token authentication, rate limiting, NoSQL sanitization, and restricted admin registration.
- **SEO & Answer Engine Optimization (AEO)**: Dynamic meta tags, Schema.org JSON-LD (`Menu`, `FAQPage`, `WebPage`), `robots.txt`, `sitemap.xml`, `llms.txt`, `/.well-known/ai-catalog.json`, and `/api/menu/aeo`.
- **Caching & Performance**: Route-level code splitting, client-side caching, and server-side in-memory cache invalidation on updates.

## Tech Stack

- **Frontend**: React 19, Vite, Tailwind CSS, React Router, Axios
- **Backend**: Node.js, Express.js, Mongoose, Helmet, `express-rate-limit`, `express-mongo-sanitize`, `node-cache`, `web-push`
- **Database**: MongoDB Atlas
- **Authentication**: JWT (`jsonwebtoken`, `bcrypt`)

## Project Structure

```text
mess-menu
├── client
│   ├── public
│   │   ├── .well-known
│   │   │   └── ai-catalog.json
│   │   ├── icon-192.png
│   │   ├── icon-512.png
│   │   ├── llms.txt
│   │   ├── logo.svg
│   │   ├── manifest.webmanifest
│   │   ├── robots.txt
│   │   ├── sitemap.xml
│   │   └── sw.js
│   └── src
│       ├── components
│       │   ├── DateSelector.jsx
│       │   ├── Line.jsx
│       │   ├── MenuItems.jsx
│       │   ├── MenuTypeSelector.jsx
│       │   ├── NotificationToggle.jsx
│       │   ├── ProtectedRoute.jsx
│       │   ├── RegularMenu.jsx
│       │   └── SnacksMenu.jsx
│       ├── pages
│       │   ├── MenuPage.jsx
│       │   ├── MessDashboard.jsx
│       │   ├── MessLogin.jsx
│       │   └── NotFoundPage.jsx
│       ├── services
│       │   ├── api.js
│       │   └── push.js
│       ├── utils
│       │   └── seo.js
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── server
│   ├── config
│   │   └── notifications.js
│   ├── controllers
│   │   ├── authController.js
│   │   ├── cronController.js
│   │   ├── menuController.js
│   │   └── pushController.js
│   ├── middleware
│   │   ├── authMiddleware.js
│   │   ├── errorHandler.js
│   │   └── rateLimiters.js
│   ├── models
│   │   ├── NotificationLog.js
│   │   ├── PushSubscription.js
│   │   ├── User.js
│   │   └── menuModel.js
│   ├── routes
│   │   ├── authRoutes.js
│   │   ├── cronRoutes.js
│   │   ├── menuRoutes.js
│   │   └── pushRoutes.js
│   ├── services
│   │   ├── notificationService.js
│   │   ├── push.js
│   │   └── scheduler.js
│   ├── test
│   │   └── scheduler.test.js
│   ├── utils
│   │   ├── cache.js
│   │   └── time.js
│   ├── app.js
│   └── db.js
└── NOTIFICATIONS_SETUP.md
```

## API Endpoints

### Auth Routes

| Method | Endpoint             | Description                                     |
| ------ | -------------------- | ----------------------------------------------- |
| POST   | `/api/auth/register` | Register admin (restricted by admin key or JWT) |
| POST   | `/api/auth/login`    | Admin login                                     |
| POST   | `/api/auth/refresh`  | Refresh access token                            |
| POST   | `/api/auth/logout`   | Admin logout                                    |

### Menu & AEO Routes

| Method | Endpoint          | Description                                      |
| ------ | ----------------- | ------------------------------------------------ |
| GET    | `/api/menu/all`   | Get all menus                                    |
| GET    | `/api/menu/aeo`   | Get AEO summaries, IST schedule, and JSON-LD     |
| GET    | `/api/menu/:type` | Get specific menu type                           |
| PUT    | `/api/menu/:type` | Update menu (Protected)                          |

### Notification & Cron Routes

| Method   | Endpoint                   | Description                                  |
| -------- | -------------------------- | -------------------------------------------- |
| GET      | `/api/push/vapid-key`      | Retrieve public VAPID key                    |
| POST     | `/api/push/subscribe`      | Subscribe student browser to push alerts     |
| POST     | `/api/push/subscribe/admin`| Subscribe admin browser (Protected)          |
| PATCH    | `/api/push/prefs`          | Update per-meal notification preferences     |
| POST     | `/api/push/unsubscribe`    | Remove push subscription                     |
| POST     | `/api/push/snooze`         | Snooze admin reminders                       |
| GET/POST | `/api/cron/tick`           | Trigger notification scheduler (Bearer auth) |

## Local Development

1. Clone and navigate:

```bash
git clone https://github.com/Chinmay048/mess-menu.git
cd mess-menu
```

2. Configure environment variables using the provided templates:

- Copy `server/.env.example` to `server/.env` and fill in MongoDB, JWT, VAPID, and cron secrets.
- Copy `client/.env.example` to `client/.env` and set `VITE_API_URL` and `VITE_VAPID_PUBLIC_KEY`.

3. Install dependencies and start the servers:

```bash
# Backend setup
cd server
npm install
npm test
npm start

# Frontend setup (new terminal)
cd client
npm install
npm run dev
```
