# TrendingLines Web Push Notification System

This document describes the architecture, configuration, APIs, security model, and operations of TrendingLines' native **Web Push Notification System** (`NotificationChannel.PUSH`), integrated alongside the existing **In-App Notification Centre** and **Resend Email** pipelines.

---

## 1. System Architecture

TrendingLines supports three independent, user-controlled notification channels backed by a single PostgreSQL + Prisma database and shared preference model (`NotificationPreference`):

1. **In-App Notifications (`IN_APP`)** — Stored in `notifications`, displayed inside the header bell dropdown (`ReaderHeader`, `EditorShell`, `AdminShell`) and `/account?tab=notifications`.
2. **Browser Web Push (`PUSH`)** — Encrypted Web Push payloads dispatched directly to subscribed browsers via the Web Push protocol (`web-push` + VAPID) and rendered by `apps/web/public/sw.js` even when the TrendingLines tab is closed (subject to browser/OS background permissions).
3. **Email Notifications (`EMAIL`)** — Queued in `email_jobs`, suppressed/unsubscribed via signed HMAC tokens, and delivered by `EmailTransportService` via Resend.

```
Editor/Scheduler publishes article OR Admin/Editor flags Breaking News
        │
        ▼
  OutboxEvent ("ARTICLE_PUBLISHED") / Update hook
        │
        ▼
  NotificationsService.processArticlePublishedEvent()
        ├──► IN_APP: Notification rows (per IN_APP pref + dedup)
        ├──► EMAIL:  EmailJob rows (per EMAIL pref + EmailSuppression + dedup)
        └──► PUSH:   PushNotificationsService.dispatchArticlePublished()
                        ├── Filters active PushSubscription rows (READER + ACTIVE)
                        ├── Checks PUSH preferences (ALL, ARTICLE_PUBLISHED, CATEGORY_UPDATES, BREAKING_NEWS)
                        ├── Sends encrypted payload (VAPID, concurrency=5, retry 429/5xx)
                        └── Deletes expired 404/410 subscriptions; updates lastUsedAt
```

---

## 2. How Web Push & VAPID Work

- **VAPID (Voluntary Application Server Identification)** authenticates TrendingLines to browser push services (FCM/Chrome, Mozilla AutoPush/Firefox, Apple Web Push/Safari, Edge WNS) using an ECDSA P-256 keypair — **no OneSignal, Firebase SDK, Pusher, or paid SaaS required**.
- Only **`VAPID_PUBLIC_KEY`** is exposed to the browser (via `GET /api/v1/push/config` and optionally `NEXT_PUBLIC_VAPID_PUBLIC_KEY`).
- **`VAPID_PRIVATE_KEY`** stays strictly in backend secrets (`apps/api`) and is never serialized to the client or logs.

---

## 3. Database Schema & Migration

Migration: [`packages/database/prisma/migrations/20261219022000_add_web_push_notifications/migration.sql`](../packages/database/prisma/migrations/20261219022000_add_web_push_notifications/migration.sql)

- **`NotificationChannel` enum**: Extended with `PUSH` (`IN_APP`, `EMAIL`, `PUSH`).
- **`PushSubscription` (`push_subscriptions`)**:
  - `id` (UUID PK), `reader_id` (UUID FK -> `users.id` with `ON DELETE CASCADE`)
  - `endpoint` (TEXT UNIQUE), `p256dh` (TEXT), `auth` (TEXT), `expiration_time` (TIMESTAMP nullable)
  - `user_agent` (VARCHAR 500), `device_label` (VARCHAR 120), `is_active` (BOOLEAN), `last_used_at`, `created_at`, `updated_at`
  - Indexes on `reader_id` and `(reader_id, is_active)`.
- **`NotificationPreference` (`notification_preferences`)**:
  - Reuses the existing `(user_id, channel, notification_type)` unique index across `IN_APP`, `EMAIL`, and `PUSH` for keys `ALL`, `BREAKING_NEWS`, `ARTICLE_PUBLISHED`, `CATEGORY_UPDATES`, and `WEEKLY_DIGEST`.

---

## 4. API Endpoints (`/api/v1/push`)

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/push/config` | Public | Returns `{ enabled, publicKey }` (never exposes private key) |
| `POST` | `/api/v1/push/subscribe` | `READER` JWT | Registers/upserts browser `PushSubscription` for authenticated reader |
| `DELETE` | `/api/v1/push/unsubscribe` | `READER` JWT | Deletes subscription matching `endpoint` owned by authenticated reader |
| `GET` | `/api/v1/push/status` | `READER` JWT | Returns `{ serverConfigured, enabled, deviceCount, devices, preferences }` without endpoints/keys |
| `PATCH` | `/api/v1/push/preferences` | `READER` JWT | Updates unified channel & scenario notification preferences |
| `DELETE` | `/api/v1/push/devices/:id` | `READER` JWT | Removes one registered device owned by authenticated reader |
| `DELETE` | `/api/v1/push/devices` | `READER` JWT | Removes all push subscriptions for the authenticated reader |

---

## 5. Backend Implementation

Module directory: `apps/api/src/modules/push-notifications/`

- **`push-notifications.controller.ts`** — Rate-limited REST endpoints with Zod validation, JWT guard, and `@Roles("READER")`.
- **`push-subscription.service.ts`** — Ownership-checked subscription lifecycle, device label derivation from User-Agent, logout deactivation (`deactivateForLogout`), and unified `NotificationPreference` read/write.
- **`push-delivery.service.ts`** — Configures `web-push` VAPID credentials on startup, sanitizes destination URLs (only same-origin `/` paths permitted), sends encrypted payloads in batches of 5, retries transient `429`/`5xx`, removes expired `404`/`410` endpoints, and disables invalid `400`/`401`/`403` endpoints.
- **`push-notifications.service.ts`** — Coordinates category subscribers, creator followers, breaking-news opt-ins, Government Jobs subscribers, and optional weekly digest pushes with event deduplication.

---

## 6. Service Worker & Frontend Flow

- **Service Worker (`apps/web/public/sw.js`)**:
  - Served at `/sw.js` with `Cache-Control: no-cache, no-store, must-revalidate`, `Service-Worker-Allowed: /`, and CSP `worker-src 'self'` in `apps/web/next.config.ts`.
  - Listens for `push`, `notificationclick`, and `notificationclose`.
  - Does **not** intercept `fetch` requests or cache Next.js static chunks or authenticated API calls.
  - On `notificationclick`, closes the notification, validates same-origin relative URL paths, focuses an existing open TrendingLines tab if present, or opens a new window.
- **Opt-In Prompt (`apps/web/src/components/reader/PushPermissionPrompt.tsx`)**:
  - Rendered inside `ReaderLayout`; never requests browser permission on page load.
  - Displays **"Stay Updated with TrendingLines"** (`Enable Notifications` / `Maybe Later`) only for signed-in readers when permission is `"default"`, server VAPID is configured, no subscription exists yet, and prompt was not dismissed.
- **Account Notification Preferences (`apps/web/src/components/reader/NotificationSettingsPanel.tsx`)**:
  - Integrated directly in `/account?tab=notifications`.
  - Manages Browser Push master enable/disable, In-App / Push / Email channel switches, Breaking News / New Articles / Followed Categories / Weekly Digest scenario toggles, and individual/all Registered Devices management.

---

## 7. Security & Session Lifecycle

1. **Ownership Isolation**: Subscription queries and deletions strictly scope to `user.id` from the verified JWT — `readerId` is never accepted from client payloads. Attempting to delete another reader's device or endpoint returns `403 Forbidden`.
2. **No Credential Leaks**: `/api/v1/push/status` returns device metadata (`id`, `deviceLabel`, `isActive`, `lastUsedAt`, `createdAt`) without raw push endpoints, `p256dh`, or `auth` secrets.
3. **Logout Cleanup**: `AuthProvider.logout()` forwards the active browser's push endpoint to `POST /api/v1/auth/logout`, deactivating that subscription (`isActive: false`) inside the logout transaction, and unsubscribes the browser `PushManager` locally. `/auth/logout-all` deactivates all active push subscriptions for the user.
4. **Account Deletion**: `ReaderService.anonymizeReaderAccount()` deletes all associated `push_subscriptions` rows inside the account anonymization transaction (in addition to `ON DELETE CASCADE` on `users`).
5. **Safe Payloads & Destinations**: Payloads never include JWTs, emails, or internal records. Redirect/click targets reject external URLs, protocol-relative URLs (`//`), and `javascript:`.

---

## 8. Environment Setup & Commands

### Environment Variables

Backend (`.env` / `apps/api/.env`):

```env
VAPID_PUBLIC_KEY=<base64url public key>
VAPID_PRIVATE_KEY=<base64url private key>
VAPID_SUBJECT=mailto:admin@yourdomain.com
```

Frontend (`apps/web/.env.local` or host env):

```env
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<same base64url public key>
NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api/v1
NEXT_PUBLIC_SITE_URL=https://yourdomain.com
```

Generate keys locally once:

```powershell
pnpm --filter @trendinglines/api exec web-push generate-vapid-keys
```

### Local Development & Verification

```powershell
pnpm db:generate
pnpm --filter @trendinglines/database exec prisma migrate deploy
pnpm typecheck
pnpm test
pnpm build
```

---

## 9. Production Deployment Checklist

1. Serve both Frontend (`WEB_URL`) and API (`API_URL`) over **HTTPS** (browsers reject `serviceWorker` and `PushManager` on non-localhost HTTP).
2. Ensure `/sw.js` returns `200 OK` on the frontend origin with `Content-Type: application/javascript`.
3. Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and a real `VAPID_SUBJECT=mailto:...` (or `https://yourdomain.com`) in backend secrets.
4. Set `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (matching `VAPID_PUBLIC_KEY`) and `NEXT_PUBLIC_API_URL` in frontend build/runtime env.
5. Note CORS (`WEB_URL`) works across separate frontend/backend domains as long as `WEB_URL` matches the exact frontend origin.

---

## 10. Known Browser Limitations & Troubleshooting

- **Background delivery limits**: Browser push requires background OS/browser push services (e.g., Chrome/Edge background apps allowed, Windows Focus Assist / macOS Do Not Disturb / mobile battery savers off). If a user disables browser background activity or blocks notifications, browsers will not wake or display notifications.
- **Permission `"denied"`**: Browsers disallow re-prompting programmatically after denial; readers must manually reset Notification permission to **Allow** in site settings and click **Enable Notifications** in `/account?tab=notifications`.
- **iOS Safari**: Web Push requires iOS 16.4+ and adding the TrendingLines site to the iOS Home Screen before subscribing.
- **Local testing**: Works on `http://localhost:3000` (exempted as a secure context by Chromium/Firefox). Avoid `http://127.0.0.1:3000` because cookies and origin storage differ from `localhost`.
