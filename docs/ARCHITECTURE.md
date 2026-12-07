# TrendingLines — System Architecture & Implementation Blueprint

**Document Version:** 1.0  
**Date:** 2026-12-07  
**Repository:** `https://github.com/Sanskarsanshu/TrendingLinev1`  
**Local Workspace:** `d:\TrendingLinev1`

---

## 1. Confirmed Technology Stack

| Layer | Technology | Responsibility |
|---|---|---|
| **Package Manager & Monorepo** | `pnpm` (`10.x`) Workspaces | Monorepo orchestration (`apps/*`, `packages/*`). *(Note: use `pnpm` directly in this environment rather than `npm`.)* |
| **Web Frontend** | Next.js 15 (App Router), React 19, TypeScript | Three distinct portals (`Reader`, `Auditor`, `Super Admin`) with SSR/SSG SEO public pages |
| **Styling & UI System** | Tailwind CSS v4 + `shadcn/ui` + `lucide-react` | Shared design tokens (Light & Dark mode), accessible UI primitives |
| **Rich Text Editor** | TipTap | Structured JSON (`contentJson`) editorial composition + sanitized rendering |
| **Backend API** | NestJS 11 + TypeScript | Modular monolith REST API under `/api/v1` |
| **Database & ORM** | PostgreSQL 16 + Prisma (`^6.16.0`) | Typed data access, migrations, constraints, full-text search |
| **Cache & Async Queue** | Redis 7 + BullMQ *(with in-process dev queue fallback when `REDIS_URL` is unset)* | Email job queue, scheduled publishing, rate limiting, view deduplication |
| **Authentication** | Argon2id + JWT + Rotating Refresh Cookies + Google OAuth 2.0 / OIDC + TOTP MFA | Secure multi-role authentication |
| **Email Provider** | Resend (via `EmailProvider` abstraction) | Transactional & subscription emails with webhook delivery tracking |
| **Object Storage** | S3-compatible / Cloudinary (via `StorageProvider` abstraction) | Validated image uploads & responsive variants (never binary blobs in PostgreSQL) |
| **Testing & Monitoring** | Vitest / Jest + Playwright + Sentry | Unit, integration, E2E role/security tests, and error tracking |

---

## 2. Monorepo & Three-Portal Separation

```text
d:\TrendingLinev1\
├── apps/
│   ├── web/                          # Next.js 15 App Router (Reader, Auditor, Super Admin)
│   └── api/                          # NestJS 11 Modular Monolith + Background Workers
├── packages/
│   ├── database/                     # Prisma schema, migrations, partial SQL constraints, seed/bootstrap
│   └── shared-types/                 # Shared TypeScript enums, RBAC constants, API response contracts
├── docs/
│   ├── ARCHITECTURE.md
│   └── API_SPECIFICATION.md
├── public/assets/brand/logo.png      # Verified TrendingLines brand logo (739x337 transparent PNG)
├── FOLDER_REFERENCE.md               # Read-only reference audit
├── DESIGN_REQUIREMENTS.md            # Consolidated UI/UX specification
├── docker-compose.yml                # Local PostgreSQL 16 + Redis 7 services
├── pnpm-workspace.yaml
├── package.json
├── tsconfig.base.json
├── .env.example
├── .gitignore
└── README.md
```

### Portal Boundaries (`apps/web`)
1. **Reader Portal (`/`, `/[categorySlug]`, `/[categorySlug]/[articleSlug]`, `/search`, `/creators/[creatorId]`, `/account/*`)**
   - Clean editorial navy header + accessible breaking ticker + news footer (`Reader or User Portal.jpg`).
   - Public discovery without forced login; authenticated `/account/*` workspace for interests, subscriptions, bookmarks, history, comments, notifications, sessions, and deletion.
2. **Auditor Portal (`/auditor/*`)**
   - Strictly separated editorial CMS workspace (`Dashbord1.md` Kanban/Calendar + Posts table + TipTap 2-column editor + Hyvor-style Comment moderation + Escalations).
   - **Exclusive Footer:** Features the **Meridian-inspired** studio footer (`UserSideheader.md` adapted to TrendingLines tokens) at the bottom of the Auditor shell only.
3. **Super Admin Portal (`/admin/*`)**
   - Strictly separated platform control center (`Dashbord2.md` KPI tiles, heatmaps, slide-over sheets + Reader/Auditor/Category/Ad/Moderation/Audit Log management).
   - **Exclusive Footer:** Features the **Heritage-Grove-inspired** 5-column governance footer (`UserSideFooter.md` adapted to TrendingLines tokens) at the bottom of the Admin shell only.

---

## 3. Modular Monolith Architecture (`apps/api`)

All 15 domain modules run inside a single NestJS modular monolith with clean service boundaries:

1. `auth` — Login, registration, JWT issuance, rotating refresh tokens, Google OAuth/OIDC, email verification, password reset, MFA, auditor invite acceptance.
2. `users` — Reader profiles, reader status management (suspend/ban/delete/restore), creator public profiles.
3. `roles` — RBAC guards (`RolesGuard`, `PermissionsGuard`, `CategoryScopeGuard`), auditor provisioning, permission & category assignments.
4. `articles` — CRUD, TipTap structured JSON validation, slug uniqueness & redirects, revisions, drafts, scheduling, publishing, unpublishing, archiving.
5. `categories` — Hierarchical categories & tags taxonomy, display order, SEO metadata.
6. `media` — Signed/validated image upload (MIME allowlist, magic-byte & size checks, randomized keys, EXIF stripping), object storage integration.
7. `comments` — Nested replies (configurable max depth), edit window, likes, reader reports, auditor scoped moderation.
8. `subscriptions` — Independent `CategorySubscription` and `CreatorSubscription` + `NotificationPreference`.
9. `notifications` — In-app notification feed + read state.
10. `email` — Provider abstraction (Resend initially), templates, `EmailJob` queue worker, idempotency, retries, webhook processing (`EmailEvent`), suppression list.
11. `moderation` — Auditor suspicious-user escalations (`ModerationCase`), evidence snapshots, Super Admin resolution, suspension & ban enforcement (`UserSuspension`, `UserBan`).
12. `analytics` — Event ingestion (`article_view`, progress, reads, likes, shares, ad events), scoped auditor metrics, global & category admin metrics, CSV export.
13. `advertisements` — Placement definitions (`HOME_TOP_BANNER`, `HOME_SIDEBAR`, `ARTICLE_SIDEBAR`, `ARTICLE_INLINE_1`, `ARTICLE_INLINE_2`, `CATEGORY_BANNER`, `FOOTER_BANNER`, `SPONSORED_ARTICLE`), direct campaigns, impression/click tracking, AdSense config.
14. `audit-logs` — Append-only privileged action logging (`AuditLog`) with zero secrets/tokens logged.
15. `settings` — `PlatformSetting` store (brand, contact, social URLs, SEO defaults, policy toggles).

---

## 4. Authentication, RBAC & Provisioning Architecture

### 4.1 JWT + Rotating Refresh Token Flow
- **Access JWT:** Short-lived (`10m` default), signed with allow-listed algorithm, validated for `iss`, `aud`, `exp`, `sub`, `role`, `sessionId`, `jti`. Stored in memory on the client (never long-lived `localStorage`).
- **Refresh Token:** `14d` TTL stored in an `HttpOnly`, `Secure` (in production), `SameSite=Lax` cookie scoped to `/api/v1/auth`.
  - Database stores `tokenHash` (SHA-256) linked to `Session` and `familyId`.
  - Every `/auth/refresh` rotates the token (`usedAt` + `replacedByTokenId`).
  - **Reuse Detection:** Presenting an already-used refresh token immediately revokes all tokens in that `familyId` and marks the parent `Session` revoked.
  - **CSRF Defense:** Cookie-authenticated endpoints validate `Origin`/`Referer` allowlists plus a custom header / double-submit CSRF token.

### 4.2 Google OAuth 2.0 / OIDC
- Backend-driven Authorization Code flow with PKCE (`code_challenge`), cryptographic `state`, and OIDC `nonce` verification.
- Google `id_token` / userinfo is verified server-side (`iss`, `aud`, `exp`, `email_verified === true`).
- Accounts are linked via `OAuthAccount(provider, providerSubject)`; existing password accounts require explicit verified linking rather than unsafe blind email merging.

### 4.3 Single Super Admin Bootstrap & MFA
- **Exact Identity:** `Sanskriti` (`Sanskriti81029@gmail.com`), role `SUPER_ADMIN`.
- **Database Guard:** PostgreSQL partial unique index in `packages/database/prisma/sql/single_super_admin_constraint.sql` ensures at most **one** non-deleted `SUPER_ADMIN` row can exist at the database layer.
- **Bootstrap CLI:** One-time transactional, idempotent script reads `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` from deployment environment secrets, hashes with Argon2id, sets `mustChangePassword = true` and `mfaRequired = true`, and refuses execution if an active `SUPER_ADMIN` already exists.
- No public Super Admin registration route exists anywhere in the API.

### 4.4 Auditor Provisioning & Server-Side Scope Guards
- Auditors cannot self-register. Super Admin creates an `AUDITOR` account with assigned categories (`AuditorCategoryAssignment`) and granular permissions (`AuditorPermission`) and triggers a single-use hashed invitation link (`PasswordResetToken` / invite flow).
- Protected endpoints run: `JwtAuthGuard` → `ActiveUserGuard` (rejects `SUSPENDED` / `BANNED` / `DELETED`) → `RolesGuard` → `PermissionsGuard` → Resource Ownership / Category Scope check (prevents IDOR).

---

## 5. Event-Driven Publishing, Scheduling & Deduplicated Email Pipeline

```text
Auditor clicks Publish
  └─▶ PostgreSQL Transaction:
        1. Validate category assignment & permission
        2. Update Article (status=PUBLISHED, publishedAt=now)
        3. Insert ArticleRevision snapshot
        4. Insert OutboxEvent (ARTICLE_PUBLISHED, status=PENDING)
        5. Insert AuditLog entry
  └─▶ Background Worker (BullMQ / Dev In-Process Dispatcher):
        1. Fetch CategorySubscriptions (article.primaryCategoryId + extra categories)
        2. Fetch CreatorSubscriptions (article.authorId)
        3. Merge & deduplicate recipients by userId
        4. Filter active users + NotificationPreference (email enabled) + EmailSuppression check
        5. Create idempotent EmailJob rows (idempotencyKey = "article:{articleId}:user:{userId}:email")
        6. Create in-app Notification rows
        7. Dispatch emails via Resend EmailProvider with exponential backoff retries
        8. Process Resend webhooks -> EmailEvent + EmailSuppression on hard bounce/complaint
```

- **Scheduled Publishing:** A recurring BullMQ repeatable job (every 60s) finds `Article` rows where `status = SCHEDULED` and `scheduledAt <= NOW()`, transitions them transactionally to `PUBLISHED`, and emits `OutboxEvent` records identically to manual publishing.

---

## 6. Local Development vs. Production Deployment

- **Local Development:**
  - Start PostgreSQL 16 and Redis 7 via `docker compose up -d` (or point `DATABASE_URL` to a managed Postgres instance like Supabase).
  - Run `pnpm install`, `pnpm --filter @trendinglines/database db:migrate`, and bootstrap Super Admin.
  - When `REDIS_URL` is omitted in local quick-start mode, the API falls back cleanly to an in-process async job runner (documented clearly as dev-only; production requires Redis + BullMQ workers).
- **Windows Git TLS Note:**
  - In this workstation's environment, `git ls-remote https://github.com/Sanskarsanshu/TrendingLinev1.git` returned `schannel: SEC_E_UNTRUSTED_ROOT`. Configure Windows root certificates or Git SSL backend (`git config --global http.sslBackend openssl` or SSH remote) before pushing commits to GitHub.
- **Production Targets:** Vercel (`apps/web`), Render/Fly/Railway (`apps/api` + BullMQ worker), Supabase/Managed PostgreSQL, Managed Redis, Cloudinary/S3, Resend, Sentry.

---

## 7. Phased Build Plan & Acceptance Mapping

| Milestone | Scope | Acceptance Criteria Covered |
|---|---|---|
| **M1 — Foundation & Schema** | Monorepo, `packages/database`, `packages/shared-types`, architecture & API docs | Foundation |
| **M2 — API Core & Auth** | NestJS core, Argon2id, JWT + rotating refresh, Google OAuth, Super Admin bootstrap + MFA, Auditor invite | `AC-01`–`AC-07`, `AC-17`, `AC-22` |
| **M3 — Shared UI & Three Shells** | Design tokens, `BrandLogo`, `ReaderHeader/Footer`, `AuditorFooter` (Meridian), `AdminFooter` (Heritage Grove), `SplitAuthCard` | Responsive & A11y baseline |
| **M4 — Editorial & Auditor Portal** | TipTap editor, object-storage media, revisions, Kanban/Calendar, scheduling, comment moderation, escalations | `AC-08`, `AC-09`, `AC-15`, `AC-16`, `AC-20`, `AC-21` |
| **M5 — Reader Portal & Community** | Public `/` homepage, category & article SSR pages, full-text search, personalized feed, likes/bookmarks/comments, `/account` | `AC-10`, `AC-11`, `AC-14` |
| **M6 — Async Notifications & Email** | Outbox worker, category + creator deduplication, Resend templates, delivery/bounce webhooks, unsubscribe | `AC-12`, `AC-13` |
| **M7 — Super Admin & Monetization** | Reader/Auditor management, moderation center, category analytics, ad placements/tracking, audit logs | `AC-17`, `AC-18`, `AC-19` |
| **M8 — QA, Security & Release** | RBAC/IDOR integration tests, Playwright E2E, dependency & security audit, CI/CD | Full `AC-01`–`AC-22` |
