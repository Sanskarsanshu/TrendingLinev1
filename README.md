# TrendingLines (`TrendingLinev1`)

A production-grade, role-based digital news and editorial publishing platform with three clearly separated experiences backed by one modular API and PostgreSQL database:

1. **Reader Portal (`/`, `/account`)** — Editorial homepage, category browsing, full-text search, personalized recommendations, category & creator subscriptions, comments, bookmarks, and notifications.
2. **Editor Portal (`/editor`)** — Super-Admin-provisioned editorial studio with category-scoped publishing, TipTap rich editor, revisions, scheduling, comment moderation, and suspicious-user escalation.
3. **Super Admin Portal (`/admin`)** — Single Super Admin control center managing readers, editors, taxonomy, global content, moderation cases, advertisements, email delivery, analytics, and append-only audit logs.

---

## Documentation Index

- **[FOLDER_REFERENCE.md](./FOLDER_REFERENCE.md)** — Complete audit of the read-only reference codebase (`TrendingLines`).
- **[DESIGN_REQUIREMENTS.md](./DESIGN_REQUIREMENTS.md)** — Consolidated UI/UX tokens, portal layouts, and component inventory.
- **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)** — Modular monolith architecture, auth/RBAC, async email pipeline, and build milestones.
- **[docs/API_SPECIFICATION.md](./docs/API_SPECIFICATION.md)** — REST `/api/v1` contracts, error envelopes, and permissions.
- **[docs/GOOGLE_OAUTH_SETUP.md](./docs/GOOGLE_OAUTH_SETUP.md)** — Google Cloud Console OAuth 2.0 + PKCE setup for Reader "Continue with Google".
- **[docs/RESEND_EMAIL_SETUP.md](./docs/RESEND_EMAIL_SETUP.md)** — Production Resend setup, custom domain DNS verification (SPF/DKIM/MX/DMARC), and email testing guide.
- **[docs/WEB_PUSH_NOTIFICATIONS.md](./docs/WEB_PUSH_NOTIFICATIONS.md)** — Native Web Push (VAPID) architecture, Service Worker, subscription lifecycle, preferences, and deployment guide.

---

## Prerequisites

- **Node.js** `>= 22` (verified on `v24.11.0`)
- **pnpm** `>= 10` (`pnpm@10.28.0`) — *use `pnpm` across all workspace commands*
- **PostgreSQL 16+** & **Redis 7+** (local via Docker Compose or managed cloud providers such as Supabase/Upstash)

---

## Local Setup

1. **Copy environment template:**
   ```powershell
   Copy-Item .env.example .env
   ```
   Fill in local/development values in `.env` (never commit `.env`).

2. **Start PostgreSQL and Redis (if using Docker):**
   ```powershell
   docker compose up -d
   ```

3. **Install dependencies:**
   ```powershell
   pnpm install
   ```

4. **Validate and generate Prisma client:**
   ```powershell
   pnpm db:validate
   pnpm db:generate
   ```

5. **Run database migrations & apply partial constraints (once PostgreSQL is running):**
   ```powershell
   pnpm --filter @trendinglines/database db:migrate
   ```
   Apply `packages/database/prisma/sql/single_super_admin_constraint.sql` during migration setup to enforce the single active `SUPER_ADMIN` invariant at the PostgreSQL layer.

6. **Typecheck workspace packages:**
   ```powershell
   pnpm typecheck
   ```

---

## Target Repository & Workflow

- **Remote:** `https://github.com/Sanskarsanshu/TrendingLinev1`
- Commit coherent milestones only; never commit `.env`, private keys, database dumps, or uploaded user media.
