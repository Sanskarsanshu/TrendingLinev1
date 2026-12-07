# FOLDER_REFERENCE.md — TrendingLines Reference Repository Audit

**Audit Date:** 2026-12-07  
**Reference Codebase Path (Read-Only):** `d:\TrendingLines1\TrendingLines` *(referred to as `TrendiLine` in `FOLDER_REFERENCE_INSTRUCTIONS.md`)*  
**Reference Notes & Mockups Path (Read-Only):** `d:\TrendingLines1` *(12 Markdown requirement/UI specs + `Refrennceimages/`)*  
**New Project Root (Separated):** `d:\TrendingLinev1`  
**Target GitHub Repository:** `https://github.com/Sanskarsanshu/TrendingLinev1`

---

## 1. Workspace Separation & Audit Scope

This audit inspects the existing `d:\TrendingLines1\TrendingLines` application (both `backend/` and `news-blog/`) alongside the requirement and UI documents in `d:\TrendingLines1`.

- `d:\TrendingLines1\TrendingLines` has been treated strictly as **read-only**; no files inside it were modified, moved, renamed, or deleted.
- The new project is isolated in `d:\TrendingLinev1`, and the verified brand logo has been copied directly into `d:\TrendingLinev1\public\assets\brand\logo.png`.
- **Security hygiene:** No credentials, passwords, JWT secrets, database connection strings, or API keys from `.env` files or source code are reproduced in this document. Only environment variable **names** and purposes are recorded.

---

## 2. Project Overview & Technology Stack

The reference project is a monolithic two-folder web application:
1. **`backend/`** — Express 5 REST API server (CommonJS) connected to MySQL, serving JSON endpoints under `/api`, static uploads under `/uploads`, and dynamic `/sitemap.xml` + `/robots.txt`.
2. **`news-blog/`** — React 19 + Vite 7 single-page application (SPA) styled with Tailwind CSS v4 (`@tailwindcss/vite`), combining a public editorial site (`/feed`, `/blog`, category pages, detail pages), an unrelated WebGL landing page currently mounted at `/`, and an unprotected `/admin/*` CMS dashboard.

### Technology Inventory

| Layer | Reference Package / Tool | Version (`package.json`) | Notes |
|---|---|---|---|
| Backend Runtime & Framework | Node.js + `express` | `^5.3.0` | CommonJS (`server.js` + `routes/api.js`) |
| Database Driver & DB | `mysql2` + MySQL | `^3.24.6` | Connection pool (`pool.promise()`); raw SQL + auto-setup on boot |
| Auth Libraries | `bcryptjs`, `jsonwebtoken` | `^3.0.3`, `^9.0.3` | Password hash/compare & 1d JWT sign on login; **no verification middleware** |
| File Uploads | `multer` | `^2.5.0` | Local disk storage (`backend/uploads/`) with no MIME or size limits |
| Other Backend Deps | `cors`, `dotenv`, `nodemon` (dev) | `^2.8.6`, `^18.0.10`, `^3.1.14` | — |
| Frontend Framework | `react`, `react-dom` | `^19.2.0` | SPA; no SSR/SSG |
| Build Tool & Router | `vite`, `@vitejs/plugin-react`, `react-router-dom` | `^7.2.4`, `^5.1.1`, `^7.18.7` | Client-side routing only |
| Styling | `tailwindcss`, `@tailwindcss/vite`, `@tailwindcss/typography` (dev) | `^4.1.18`, `^4.1.18`, `^0.5.20` | `@plugin "@tailwindcss/typography";` missing in `src/index.css` |
| HTTP & Utilities | `axios`, `jwt-decode`, `react-toastify` | `^1.21.1`, `^4.0.0`, `^11.2.0` | Client-side JWT decode in `Sidebar.jsx` only |
| Icons | `lucide-react`, `react-icons` | `^0.561.0`, `^5.5.0` | Mixed icon libraries |

### Environment Variable Names Observed

- **`d:\TrendingLines1\TrendingLines\backend\.env`:** `PORT`, `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`, `DB_PORT`.
  - *Missing from `.env` but referenced in backend code:* `CLIENT_URL` (`backend/server.js` L531) and `GNEWS_API_KEY` (`backend/routes/api.js` L1335).
- **`d:\TrendingLines1\TrendingLines\news-blog\.env`:** `VITE_NEWS_API_URL`, `VITE_NEWS_API_KEY`.
  - *Security/config findings:* `VITE_NEWS_API_KEY` exposes a third-party news API key in client-side Vite bundles. Meanwhile, `VITE_API_URL` is referenced across frontend files with `http://localhost:5000` fallbacks, but is not set in `news-blog/.env`.

---

## 3. Directory Structure Summary

```text
d:\TrendingLines1\TrendingLines\
├── PROJECT_ANALYSIS.md                  # Pre-existing static analysis report
├── backend\
│   ├── .env                             # Local backend env (do NOT copy)
│   ├── package.json
│   ├── server.js                        # Active app entry L507-812 (L1-506 commented legacy code)
│   ├── config\
│   │   └── db.js                        # mysql2 promise pool
│   ├── routes\
│   │   ├── api.js                       # Active REST routes L994-1354 (L1-993 commented legacy code)
│   │   └── homepageContent.js           # ORPHANED: unmounted router for non-existent table
│   └── uploads\                         # Local disk uploads served statically at /uploads/*
│
└── news-blog\
    ├── .env                             # Local frontend env (contains exposed VITE_NEWS_API_KEY)
    ├── .gitignore
    ├── .nvmrc
    ├── eslint.config.js
    ├── index.html                       # Title updated to "TrendingLines — Independent News & Editorial"; Google Fonts Inter Tight & Newsreader
    ├── package.json
    ├── vite.config.js
    ├── public\
    │   ├── favicon.png                  # 598x459 stylized "T" (JPEG bytes inside .png filename)
    │   └── news-placeholder.jpg
    └── src\
        ├── App.jsx                      # PublicLayout + SkyTearLanding on "/" + unprotected /admin/*
        ├── index.css                    # Only `@import "tailwindcss";`
        ├── main.jsx
        ├── assets\
        │   ├── logo.png                 # Official TrendingLines logo (739x337 transparent PNG)
        │   ├── leader.jpg, leadert.jpg, politics1-3.jpg, technology.jpg
        │   ├── business\ (3), health\ (3), technology\ (3)
        ├── context\
        │   └── AuthContext.jsx          # BROKEN/DEAD: calls non-existent /api/auth/* routes
        ├── data\
        │   ├── NewsData.js              # ORPHANED static sample data
        │   └── news.json                # ORPHANED static JSON
        ├── hooks\
        │   └── useSiteSettings.js       # Uncached per-mount GET http://localhost:5000/api/settings
        ├── Components\
        │   ├── BreakingNews.jsx         # Uses deprecated <marquee>; navigates to /breaking/general (404)
        │   ├── CategorySection.jsx      # 3-card homepage category block
        │   ├── Footer.jsx               # Dark footer reading dynamic contact & social links
        │   ├── Hero.jsx                 # Featured slider (broken CSS transform) + 3 breaking cards
        │   ├── Navbar.jsx               # Top strip + logo.png + 8 nav links + Admin button
        │   ├── Newsletter.jsx           # Client-side validation + toast only (no DB save)
        │   ├── PostCard.jsx             # ORPHANED
        │   ├── RecentPost.jsx           # ORPHANED legacy GNews widget
        │   └── SubscribeModal.jsx       # ORPHANED modal linking to removed /auth route
        ├── Pages\
        │   ├── SkyTearLanding.jsx/.css  # WebGL shader landing page mounted on "/" (unrelated external textures)
        │   ├── Home.jsx                 # Actual news homepage, demoted to "/feed"
        │   ├── Blog.jsx, BlogDetails.jsx
        │   ├── NewsDetails.jsx, BreakingDetails.jsx
        │   └── Business.jsx, Health.jsx, Technology.jsx, World.jsx, Politics.jsx, Arts.jsx, Science.jsx  # 7 duplicated category pages
        └── Admin\
            ├── AdminLayout.jsx          # Sidebar + Topbar + Outlet (zero auth guard)
            ├── Login.jsx                # Admin login -> stores localStorage.adminToken
            ├── Dashboard.jsx            # Stats + activity table (links blogs to missing /admin/edit-blog/:id)
            ├── AddNews.jsx              # Create & Edit News + SEO fields
            ├── ManageNews.jsx           # News table + search + delete
            ├── AddBlog.jsx              # Create Blog + status + SEO fields
            ├── ManageBlogs.jsx          # Blogs list + slide-over edit drawer
            ├── HomeManager.jsx          # Toggle is_featured / is_breaking
            ├── Settings.jsx             # 5-tab settings + Google SERP preview/analyzer
            ├── RichTextEditor.jsx       # Custom contentEditable editor + image toolbar
            ├── Sidebar.jsx              # Dark sidebar; decodes adminToken client-side
            ├── Topbar.jsx               # Hardcoded dummy alerts & "Admin User" dropdown
            ├── EditNews.jsx             # ORPHANED (App.jsx routes edit-news/:id to AddNews)
            └── HomepageContent.jsx      # ORPHANED (targets unmounted homepageContent.js)
```

---

## 4. Frontend Architecture & Page/Component Inventory

### Active Routes (`news-blog/src/App.jsx` L207–248)

| Route | Component | Layout / Guard | Observed Behaviour |
|---|---|---|---|
| `/` | `Pages/SkyTearLanding.jsx` | Standalone (no Navbar/Footer) | Experimental WebGL cursor-tear landing page fetching external `images.higgs.ai` / `cloudfront.net` artwork; links into news feed. |
| `/feed` | `Pages/Home.jsx` | `PublicLayout` | Fetches full `/api/news` & `/api/settings`; renders `BreakingNews`, `Hero`, Top Stories (first 3), Business/Technology/Health `CategorySection`s, and `Newsletter`. |
| `/blog` | `Pages/Blog.jsx` | `PublicLayout` | Fetches `/api/blogs` (`status = 'published'`), client-side search. |
| `/blog/:id` | `Pages/BlogDetails.jsx` | `PublicLayout` | Fetches `/api/blogs/:id` by numeric ID, calls stub `POST /api/blogs/:id/view`, injects JSON-LD & meta tags via `useEffect`, renders `dangerouslySetInnerHTML`. |
| `/news/:category/:id` | `Pages/NewsDetails.jsx` | `PublicLayout` | Fetches `/api/news/:id`, increments view count, scroll progress bar, JSON-LD, renders `dangerouslySetInnerHTML`. |
| `/breaking/:id` | `Pages/BreakingDetails.jsx` | `PublicLayout` | Fetches `/api/news/:id` + sidebar; clicking `BreakingNews` ticker routes to `/breaking/general` which **404s**. |
| `/business`, `/health`, `/technology`, `/world`, `/politics`, `/arts`, `/science` | 7 separate `Pages/*.jsx` | `PublicLayout` | Each fetches entire `/api/news` table and filters client-side by category name; inconsistent grid columns and placeholder logic. |
| `/admin/login` | `Admin/Login.jsx` | Standalone | Submits `{ username, password }` to `POST /api/login`; writes `localStorage.adminToken`. |
| `/admin/dashboard` | `Admin/Dashboard.jsx` | `AdminLayout` (NO guard) | Fetches `/api/dashboard-stats`; renders 4 KPI cards and activity table with date filter. Clicking a blog links to `/admin/edit-blog/:id` (404/blank). |
| `/admin/add-news`, `/admin/edit-news/:id` | `Admin/AddNews.jsx` | `AdminLayout` (NO guard) | Create/Edit form with `RichTextEditor`, image upload, `is_featured`/`is_breaking`, and SEO inputs. |
| `/admin/manage-news` | `Admin/ManageNews.jsx` | `AdminLayout` (NO guard) | Searchable news table with edit/delete (hardcodes `http://localhost:5000`). |
| `/admin/add-blog` | `Admin/AddBlog.jsx` | `AdminLayout` (NO guard) | Create blog with `published`/`draft` status and SEO fields. |
| `/admin/manage-blogs` | `Admin/ManageBlogs.jsx` | `AdminLayout` (NO guard) | Blog table/cards with slide-over edit drawer. |
| `/admin/home-manager` | `Admin/HomeManager.jsx` | `AdminLayout` (NO guard) | Toggles `is_featured` and `is_breaking` (hardcodes `http://localhost:5000`). |
| `/admin/settings` | `Admin/Settings.jsx` | `AdminLayout` (NO guard) | 5 tabs (`site`, `hero`, `homepage`, `seo`, `footer`) + Google SERP preview/analyzer. Several saved toggle keys are ignored by public pages. |
| `/admin/categories`, `/admin/help` | Inline `<div>` | `AdminLayout` (NO guard) | Static `"Categories Coming Soon!"` and `"Help Center Coming Soon!"` stubs. |

---

## 5. Backend Architecture & API Inventory

### Server Entry (`backend/server.js` L507–812)

- Configures CORS allowlist (`localhost:5173`, `127.0.0.1:5173`, `process.env.CLIENT_URL`, `trendinglines.com`, `www.trendinglines.com`).
- Serves static files at `/uploads` (`backend/uploads/`).
- `GET /sitemap.xml` (L563–624): Emits `/news/:catSlug/:postSlug` and `/blog/:slug` URLs using `slug || id`. **Broken end-to-end** because `GET /api/news/:id` and `GET /api/blogs/:id` query numeric `id` only and frontend links use `id`.
- `GET /robots.txt` (L627–631): Disallows `/admin` and `/api`, points to `/sitemap.xml`.
- Runs `setupDatabase()` asynchronously on boot.

### Active `/api` Endpoints (`backend/routes/api.js` L994–1354)

> **Critical Finding:** **Zero** routes in `api.js` verify a JWT or check user roles. Every mutating and administrative endpoint is publicly accessible without authentication.

| Endpoint | Auth Enforced? | Actual Behaviour & Observed Issues |
|---|---|---|
| `POST /api/register` | **None** | Open public route that inserts a user into `users` with default `role = 'admin'`. |
| `POST /api/login` | Public | Verifies bcrypt hash; signs 1-day JWT using `process.env.JWT_SECRET || 'secret_key'`. |
| `GET /api/news` | Public | Returns **all** rows in `articles` joined with `categories`, including full HTML `content`, with no pagination or filtering. |
| `GET /api/news/:id` | Public | Queries `WHERE a.id = ?` only (fails for slugs). |
| `POST /api/news` | **None** | Creates article + optional Multer upload (no MIME/size restriction). Does not enforce unique slugs. |
| `PUT /api/news/:id` | **None** | Updates article; **crashes with 500 TypeError** (`existing[0].image_url`) if `id` does not exist and no new image is uploaded. |
| `DELETE /api/news/:id` | **None** | Deletes DB row; leaves uploaded image file orphaned on disk. |
| `POST /api/news/:id/view` | Public | `UPDATE articles SET views = views + 1 WHERE id = ?` (no bot/dedup protection). |
| `GET /api/blogs` | Public | Returns all `status = 'published'` blogs with full `content` HTML, unpaginated. |
| `GET /api/blogs/all` | **None** | Exposes all blogs including `draft`s without auth. |
| `GET /api/blogs/:id` | Public | `SELECT * FROM blogs WHERE id = ?` — missing `category_name` join and slug lookup. |
| `POST /api/blogs`, `PUT /api/blogs/:id`, `DELETE /api/blogs/:id` | **None** | Same unauthenticated write, TypeError on missing ID, duplicate slug, and orphaned image bugs as `/api/news`. |
| `POST /api/blogs/:id/view` | Public | **No-op stub** returning `{ success: true }` because `blogs` table has no `views` column. |
| `GET /api/categories` | Public | Read-only list ordered by `name ASC`. No create/update/delete routes. |
| `GET /api/home-manager`, `PUT /api/home-manager/:id` | **None** | Lists articles & updates `is_featured` / `is_breaking`. |
| `GET /api/settings`, `PUT /api/settings` | **None** on `PUT` | Reads/upserts key-value pairs in `site_settings`. |
| `POST /api/upload`, `POST /api/admin/upload` | **None** | Accepts arbitrary file types/sizes via Multer; returns `/uploads/<timestamp><ext>`. |
| `GET /api/dashboard-stats` | **None** | Counts tables + fetches **all** articles and blogs without `LIMIT` for `recentActivity`. |
| `GET /api/analytics/views` | **None** | Returns article totals, top 10, category breakdown, 7-day trend. **Unused by frontend.** |
| `GET /api/external-news` | **None** | GNews proxy requiring `GNEWS_API_KEY`. **Unused by frontend.** |

*(Unmounted `backend/routes/homepageContent.js` targets a non-existent `homepage_content` table and is never imported in `server.js`.)*

---

## 6. Database Models & Relationships (`backend/server.js` L650–801)

MySQL database (default name `news_portal`), auto-bootstrapped with 5 tables:

1. **`users`**: `id (PK)`, `username (UNIQUE)`, `password (bcrypt)`, `role ENUM('admin','editor') DEFAULT 'admin'`, `created_at`. *(No readers, no email column, no status/ban flags, no OAuth, no sessions/refresh tokens.)*
2. **`categories`**: `id (PK)`, `name (UNIQUE)`. *(Seeded with 7 categories: Business, Health, Technology, World, Politics, Arts, Science. No slug, description, hierarchy, order, or SEO metadata.)*
3. **`articles`**: `id (PK)`, `title`, `content (TEXT)`, `image_url`, `category_id (FK -> categories.id)`, `is_breaking`, `is_featured`, `views`, `meta_title`, `meta_description`, `meta_keywords`, `slug`, `focus_keyword`, `created_at`. *(No `author_id`, no `status`/scheduling, no `UNIQUE` slug, no `ON DELETE` behavior, no indexes.)*
4. **`blogs`**: `id (PK)`, `title`, `content (TEXT)`, `image_url`, `category_id (FK -> categories.id)`, `status ENUM('draft','published')`, `meta_title`, `meta_description`, `meta_keywords`, `slug`, `focus_keyword`, `created_at`. *(Missing `views`, `author_id`, `UNIQUE` slug, indexes.)*
5. **`site_settings`**: `id (PK)`, `setting_key (UNIQUE)`, `setting_value (TEXT)`. *(Seeded with 15 keys including real TrendingLines contact/social info: `contact@trendinglines.com`, `+91 9852943905`, India, Facebook, X/Twitter, Instagram, YouTube, LinkedIn.)*

**Missing Entities Required for TrendingLine v1:** Reader accounts, `sessions`, `refresh_tokens`, `oauth_accounts`, verification/reset tokens, MFA tables, `auditor_category_assignments`, `auditor_permissions`, `tags`/`article_tags`, `media_assets`, `article_revisions`, `article_likes`, `bookmarks`, `reading_history`, `comments`/`comment_likes`/`comment_reports`, `category_subscriptions`, `creator_subscriptions`, `notification_preferences`, `notifications`, `email_jobs`/`email_events`, `moderation_cases`/`user_suspensions`/`user_bans`, `advertisements`/`advertisement_events`, `audit_logs`.

---

## 7. Authentication & Role/Permission Findings

- **Backend Enforcement:** Completely absent. All admin endpoints in `backend/routes/api.js` execute directly without `Authorization` header checks, JWT verification, or role validation.
- **Public Admin Escalation:** `POST /api/register` allows any anonymous caller to insert a new `admin` row.
- **Weak Token & Secret Handling:**
  - `JWT_SECRET` falls back to literal `'secret_key'` (`api.js` L1033).
  - Tokens live for `1d` in `localStorage` (`adminToken`), with no refresh token rotation, session table, or server-side logout/revocation.
  - Default seeded credentials in `server.js` L771–775 use a hardcoded weak password for `admin`.
- **Frontend Guard Absence:** `AdminLayout.jsx` renders child admin routes unconditionally; `Admin` pages use bare `axios` calls without `Authorization: Bearer ...` headers. `AuthContext.jsx` wraps `App.jsx` (`L209`) but calls `/api/auth/register` and `/api/auth/login`, which do not exist in the backend.

---

## 8. Feature-by-Feature Behaviour Table

| Feature | Existing location | Current behaviour | Reusable parts | Problems | New-project decision | Reason |
|---|---|---|---|---|---|---|
| **Reader registration, login, logout & profile** | `src/context/AuthContext.jsx`, `SubscribeModal.jsx` (orphaned) | Non-functional. `AuthContext` points to non-existent `/api/auth/*`; no reader DB table, registration, profile, or session UI exists. | None (rewrite cleanly) | Dead code wrapping `App.jsx`; no email verification, password reset, or reader schema. | **Replace** | Must implement full Argon2id + JWT + refresh-rotation + reader portal per PRD. |
| **Google login** | Not implemented | Absent across frontend and backend. | None | Missing OAuth 2.0 / OIDC Authorization Code + PKCE flow. | **Implement New** | Core requirement for Reader authentication (`PROJECT_DOCUMENTATION.md` §3.4). |
| **Home page & article feeds** | `src/Pages/SkyTearLanding.jsx`, `src/Pages/Home.jsx`, `Components/Hero.jsx`, `CategorySection.jsx` | `/` serves unrelated WebGL landing page; `/feed` serves news home, fetching entire `articles` table unpaginated. Hero slider CSS transform breaks multi-slide display. | Visual 3-slot sectioning concept (`Hero` + `Breaking` + `CategorySection`) | `/` hijacked; Hero `translateX` bug; unpaginated full-HTML fetches; `BreakingNews` `<marquee>` navigates to `/breaking/general` (404). | **Redesign** | Build clean editorial homepage at `/` inspired by `Reader or User Portal.jpg` with server-side pagination & personalization. |
| **Categories, tags, creators & subscriptions** | `backend/server.js` L760, `api.js` L1196, 7 `Pages/*.jsx`, `Newsletter.jsx` | 7 hardcoded DB categories; 7 duplicated React category pages; `Newsletter.jsx` shows toast without saving; `/admin/categories` is a stub. No tags, creators, or subscriptions. | Default 7 category names as initial seed option | Massive code duplication across 7 pages; no category CRUD, tags, creator profiles, or category/creator subscriptions. | **Replace** | Replace 7 pages with dynamic `[categorySlug]` route; build full taxonomy, creator follow, and deduplicated subscription system. |
| **Article detail & rich content rendering** | `Pages/NewsDetails.jsx`, `BlogDetails.jsx`, `BreakingDetails.jsx` | Fetches by numeric ID; increments views on news (no-op on blogs); injects JSON-LD via `useEffect`; renders raw HTML via `dangerouslySetInnerHTML`. | Scroll progress bar idea; JSON-LD Schema.org structure | Stored XSS (`dangerouslySetInnerHTML`); broken `prose` styles; SPA-only meta tags; slug URLs 404. | **Redesign** | Use TipTap structured JSON/sanitized rendering, SSR/SSG SEO pages, canonical `/:category/:slug` URLs, and 3-column layout. |
| **Search & filtering** | `Pages/Blog.jsx`, category pages, `Admin/ManageNews.jsx` | Client-side `.filter()` over already-fetched full tables. `Topbar.jsx` search input is non-functional. | None | Does not scale; searches only loaded page/table; no dedicated `/search` page or DB full-text search. | **Replace** | Implement PostgreSQL full-text search + `/search` route + backend pagination/filtering. |
| **Likes, bookmarks, comments & replies** | Not implemented | Absent across frontend and backend. | None | No schema, API, or UI for likes, bookmarks, nested comments, or reporting. | **Implement New** | Core reader engagement & moderation requirement. |
| **Notifications & email sending** | `Components/Newsletter.jsx` (toast stub) | No email provider, queue, templates, or in-app notifications. | None | Fake UI toast only. | **Implement New** | Required async BullMQ + Resend deduplicated notification pipeline. |
| **Auditor / author dashboard** | `src/Admin/Dashboard.jsx`, `Sidebar.jsx`, `Topbar.jsx` | Single admin panel without role separation; displays total counts and merged recent activity. Blog clicks go to missing `/admin/edit-blog/:id`. | Sidebar structure & stat card layout concept | No auditor role, no category scoping, hardcoded dummy profile/alerts in `Topbar.jsx`, dead edit-blog route. | **Redesign** | Build dedicated `/auditor` workspace informed by `Dashbord1.md` + `Auditor Dashboard` mockup. |
| **Article creation, editing, preview, draft, scheduling & publishing** | `Admin/AddNews.jsx`, `AddBlog.jsx`, `ManageBlogs.jsx`, `RichTextEditor.jsx` | `contentEditable` HTML editor + SEO inputs; blogs support `draft`/`published` only; articles publish immediately; no preview or scheduling. | SEO metadata & slug concept; `ManageBlogs` slide-over drawer concept | Undefined CSS classes (`techblue`, `navy`); toolbar buttons missing `type="button"`; `<span>` headings; no TipTap, scheduling, or revisions. | **Replace** | Use TipTap editor, 2-column publishing workspace, object storage media, revisions, preview, and BullMQ scheduled publishing. |
| **Comment moderation & user reporting** | Not implemented | Absent across frontend and backend. | None | No comment moderation queue or suspicious-user escalation workflow. | **Implement New** | Required Auditor moderation + Super Admin escalation workflow. |
| **Admin dashboard & management** | `Admin/Dashboard.jsx`, `HomeManager.jsx`, `Settings.jsx` | Unprotected UI for news/blog CRUD, featured/breaking toggles, and site settings. | `Settings.jsx` live Google SERP preview & keyword analyzer concept | Zero auth guard; missing reader/auditor/category/ad/audit-log management; `/admin/categories` & `/admin/help` are stubs. | **Redesign** | Build dedicated `/admin` Super Admin control center informed by `Dashbord2.md` + `Admin Dasbord Content.jpg`. |
| **User, auditor, category, article & ad management** | Only partial `articles`/`blogs`/`site_settings` exist | Admin can create/edit/delete news & blogs and toggle homepage flags. No user/auditor/ad CRUD or category write endpoints. | None beyond basic data flow lessons | Missing RBAC, single-Super-Admin invariant, auditor provisioning, reader ban/suspension, and ad management. | **Implement New** | Build full Super Admin management suites per PRD §6. |
| **Analytics, SEO & responsive layouts** | `server.js` (`/sitemap.xml`, `/robots.txt`), `api.js` (`/analytics/views`), `Settings.jsx` | `/analytics/views` computes totals, top 10, category views, 7d trend (unused in UI); `/sitemap.xml` emits broken slug URLs; SPA SEO runs in `useEffect`. | `/analytics/views` SQL metric concepts; dynamic sitemap/robots pattern | Sitemap URLs 404; no unique reader/reading-time/ad analytics; SPA metadata invisible to non-JS bots. | **Adapt & Upgrade** | Rebuild with Next.js SSR metadata/sitemaps/RSS + dedicated Auditor & Global Admin analytics views. |
| **Site settings & brand identity** | `backend/server.js` seed + `Admin/Settings.jsx` + `Navbar.jsx` + `Footer.jsx` | Stores 15+ keys in `site_settings` including official TrendingLines contact & social URLs; renders `logo.png` in `Navbar.jsx`. | `logo.png`, official contact/social metadata, SERP preview tool | Unwired toggles (`site_info_enabled`, etc.); `useSiteSettings` lacks context/caching. | **Adapt** | Preserve `logo.png` verbatim & seed official contact/social links into new `platform_settings`. |

---

## 9. Asset Inventory (Including Verified Logo)

| Asset | Source Path | Format & Dimensions | Status & Verification | New-Project Decision |
|---|---|---|---|---|
| **Official Brand Logo** | `d:\TrendingLines1\TrendingLines\news-blog\src\assets\logo.png` | PNG (32-bit ARGB, transparent background), **`739 × 337 px`**, `226,506 bytes` | **Verified:** Bold italic navy *"Trending"*, teal *"Lines"*, red/navy/orange swoosh. Used in `Navbar.jsx` L364. Copied verbatim to `d:\TrendingLinev1\public\assets\brand\logo.png` (SHA-256 verified identical). | **Reuse Verbatim** — use across Reader header/footer, Auditor/Admin sidebars, and Auth cards preserving aspect ratio. |
| **Favicon ("T" Swoosh)** | `d:\TrendingLines1\TrendingLines\news-blog\public\favicon.png` | **`598 × 459 px`**, `107,848 bytes` — *Note: file header is JPEG despite `.png` extension; opaque white background* | Referenced in `news-blog/index.html` L5. | **Review / Adapt** — convert to clean transparent PNG/SVG/ICO icon before production release (confirm with owner). |
| **Placeholder Image** | `d:\TrendingLines1\TrendingLines\news-blog\public\news-placeholder.jpg` | JPEG, `1,194 bytes` | Generic fallback in `Home.jsx` & `Hero.jsx`. | **Replace** with designed brand placeholder SVG/image. |
| **Sample Stock Photos** | `news-blog/src/assets/*.jpg` (`leader.jpg`, `business1-3.jpg`, `health1-3.jpg`, `technology1-3.jpg`, `politics1-3.jpg`) | JPEG (15 files) | Legacy static sample assets, unused by active DB-driven pages. | **Omit** — do not bundle sample stock photos into new app. |
| **Uploaded Test Media** | `backend/uploads/*` | Mixed PNG/JPG/JPEG | Local dev test uploads referenced by local MySQL rows. | **Omit** — store new media in S3-compatible / Cloudinary object storage. |

---

## 10. Reusable Components, Assets & Utilities Inventory

| Item | Exact Source Path | New Destination Path | Decision | Reason |
|---|---|---|---|---|
| Brand Logo (`logo.png`) | `d:\TrendingLines1\TrendingLines\news-blog\src\assets\logo.png` | `d:\TrendingLinev1\public\assets\brand\logo.png` | **Reuse** | Official verified brand mark (`739×337` transparent PNG); preserves brand identity cleanly. |
| Official Contact & Social Metadata | `d:\TrendingLines1\TrendingLines\backend\server.js` L790–798 | `platform_settings` seed data in new DB | **Reuse / Adapt** | Contains authentic TrendingLines contact email, phone, location, and 5 social profile URLs. |
| Google SERP Preview & SEO Analyzer UX | `d:\TrendingLines1\TrendingLines\news-blog\src\Admin\Settings.jsx` | Auditor / Admin SEO panel component | **Adapt (Rewrite in TS)** | Useful editorial UX for live search snippet preview & character/keyword guidance; old code is JS and tightly coupled. |
| Dynamic Sitemap & Robots Pattern | `d:\TrendingLines1\TrendingLines\backend\server.js` L563–631 | Next.js `app/sitemap.ts` & `app/robots.ts` | **Adapt (Rebuild)** | Good SEO pattern; must fix slug resolution and omit draft/unpublished articles. |
| Views Analytics Metric Breakdown | `d:\TrendingLines1\TrendingLines\backend\routes\api.js` L1289–1330 | NestJS Analytics module | **Adapt (Rebuild)** | Useful totals/top-articles/by-category/7-day trend structure; expand for unique readers, reading time, and RBAC scoping. |
| `RichTextEditor.jsx` | `d:\TrendingLines1\TrendingLines\news-blog\src\Admin\RichTextEditor.jsx` | — | **Replace** | Uses `execCommand`/`contentEditable` + `<span>` headings + broken Tailwind classes + unsanitized HTML; replace with **TipTap** storing structured JSON. |
| `SkyTearLanding.jsx` | `d:\TrendingLines1\TrendingLines\news-blog\src\Pages\SkyTearLanding.jsx` | — | **Omit** | Unrelated experimental WebGL showcase depending on external `images.higgs.ai` URLs; blocks actual news homepage at `/`. |
| 7 Category Pages + 9 Orphaned Files | `src/Pages/Business.jsx`..`Science.jsx`, `EditNews.jsx`, `HomepageContent.jsx`, `PostCard.jsx`, `RecentPost.jsx`, `SubscribeModal.jsx`, `AuthContext.jsx`, `NewsData.js`, `news.json`, `homepageContent.js` | — | **Omit** | Duplicated or dead code; replace with dynamic `[categorySlug]` page. |

---

## 11. UI/UX Strengths Worth Learning From

- **Admin Navigation Grouping (`Admin/Sidebar.jsx` L315–334):** Clear separation into Overview, Content, and System groups with mobile slide-in drawer and active indicators.
- **Featured + Breaking Split (`Components/Hero.jsx` L179–279):** Good visual balance between a 2/3 primary featured story and a 1/3 breaking news stack on desktop.
- **Live SERP Preview (`Admin/Settings.jsx`):** Showing editors/admins how meta title, URL slug, and meta description look in search results encourages better editorial SEO.
- **Reading Progress Indicator (`Pages/NewsDetails.jsx`):** Helpful reader engagement touch on long-form articles.

---

## 12. UI/UX Weaknesses That Must Not Be Repeated

1. **Public Homepage Hijacked:** `/` renders `SkyTearLanding.jsx` instead of the news portal (`/feed`), breaking user expectations and SEO.
2. **Broken Hero Slider Math (`Hero.jsx` L186–198):** Track sets `width: N*100%` and `translateX(-currentSlide*100%)`, sliding images completely off-screen when `N > 1`.
3. **Broken Ticker Navigation (`BreakingNews.jsx` L45–51):** Uses obsolete `<marquee>` and navigates to `/breaking/general`, causing a 404 in `BreakingDetails.jsx`.
4. **Dead Dashboard Link (`Dashboard.jsx` L963):** Links blog activity rows to `/admin/edit-blog/:id`, which has no route in `App.jsx`.
5. **Broken Typography & Missing CSS Tokens (`index.css`, `RichTextEditor.jsx`):** `@tailwindcss/typography` is installed but not enabled; `RichTextEditor.jsx` references undefined `bg-techblue`/`text-techblue`/`text-navy` classes, emits `<span>` instead of `<h2>`/`<h3>`, and omits `type="button"` on image alignment/size buttons inside `<form>`.
6. **Hardcoded Dummy Admin Chrome (`Topbar.jsx`):** Displays fake notification counts, hardcoded `"Admin User"` / `"admin@trendinglines.com"`, and non-functional search / `"My Profile"` actions.
7. **Stubs & Fake Persistence:** `/admin/categories` and `/admin/help` are `"Coming Soon!"` divs; `Newsletter.jsx` fakes subscription success with a toast without persisting anything.
8. **Code Duplication:** 7 near-identical category page files with inconsistent grid column counts (`3` vs `4` vs `12`).

---

## 13. Backend Strengths, Weaknesses & Security Concerns

### Strengths
- Clean `mysql2` promise pool (`backend/config/db.js`) using parameterized `?` queries for values (preventing SQL injection on query parameters).
- Idempotent startup table & category seeding pattern (`server.js` L636–805) — useful concept when replaced by formal Prisma migrations + secure CLI bootstrap.

### Critical Security Risks & Defects
1. **Unauthenticated Admin & Mutating APIs:** Every write route and private read route (`/blogs/all`, `/dashboard-stats`, `/analytics/views`) lacks JWT/RBAC middleware.
2. **Open Admin Registration (`POST /api/register`):** Any visitor can create an `admin` account.
3. **Weak Auth Design:** `'secret_key'` JWT fallback (`api.js` L1033), hardcoded weak default admin password in `server.js` L773, 1-day non-rotating tokens stored in `localStorage`.
4. **Unrestricted File Upload (`api.js` L1007–1011):** Multer accepts arbitrary MIME types/extensions (`.html`, `.svg`, `.js`, `.exe`) with no size cap and serves them under `/uploads/*`.
5. **Stored XSS (`NewsDetails.jsx` L665, `BlogDetails.jsx` L551, `BreakingDetails.jsx` L330, `RichTextEditor.jsx` L702):** Unsanitized HTML rendered via `dangerouslySetInnerHTML`.
6. **500 Crash on Missing Update Target (`api.js` L1093, L1164):** `existing[0].image_url` throws `TypeError` when `id` is not found.
7. **Unbounded Queries & Over-fetching:** `GET /api/news`, `/api/blogs`, and `/api/dashboard-stats` return full tables including HTML bodies without pagination or DB indexes.
8. **Orphaned Files & Hardcoded Localhost URLs:** Deleting/updating posts leaks files in `backend/uploads/`; 7 frontend files hardcode `http://localhost:5000`.
9. **Exposed Client API Key:** `VITE_NEWS_API_KEY` in `news-blog/.env`.
10. **Severe Technical Debt:** 300–990 lines of commented-out legacy code retained inside active files (`api.js`, `server.js`, `Dashboard.jsx`, `Settings.jsx`, etc.).

---

## 14. Dependencies & Compatibility Concerns

- **Stack Migration:** Moving from **Express 5 + MySQL + React 19 Vite SPA (JS)** to **Next.js (TypeScript) + Tailwind CSS + shadcn/ui + TipTap + NestJS + Prisma + PostgreSQL + Redis + BullMQ + Resend + S3/Cloudinary** directly solves the reference app's lack of SSR SEO, lack of type safety, missing RBAC/session infrastructure, missing async job queue, and local disk upload limitations.
- **Third-Party Dependency Notes from UI Reference Docs:**
  - `Buttons.md`: `framer-motion`, `class-variance-authority` (note `Dashbord1.md` & `Dashbord2.md` import `motion/react` — standardize on `motion` / `framer-motion` cleanly across the app to avoid dual animation packages).
  - `ProfileImagesetupAuther,Admin.md`: `@origin-space/image-cropper`, `@radix-ui/react-slider`, `@radix-ui/react-slot`.
  - `colectionContent.md`: `embla-carousel-react`.
  - `IfMultiplePicturetoshow.md`: `gsap`, `@gsap/react`.
  - `Rich Editor`: `@tiptap/react`, `@tiptap/starter-kit`, and extensions (replacing custom `contentEditable`).

---

## 15. Reuse / Adapt / Replace / Omit Decisions Summary

- **Reuse:** `src/assets/logo.png` (copied verbatim to `d:\TrendingLinev1\public\assets\brand\logo.png`), real TrendingLines contact & social URLs.
- **Adapt:** Google SERP preview UX (`Settings.jsx`), dynamic `sitemap.xml`/`robots.txt` pattern, `/analytics/views` metric groupings, Admin sidebar hierarchy, and 7 core categories as initial seed taxonomy.
- **Replace:** All backend auth/RBAC, MySQL schema -> PostgreSQL/Prisma, Express routes -> NestJS versioned `/api/v1/*` modules, Multer local uploads -> S3/Cloudinary signed/validated uploads, `RichTextEditor.jsx` -> TipTap, Vite SPA pages -> Next.js App Router SSR/SSG pages, 7 duplicated category pages -> dynamic `[categorySlug]`.
- **Omit:** `SkyTearLanding.jsx`, `backend/routes/homepageContent.js`, `EditNews.jsx`, `HomepageContent.jsx`, `PostCard.jsx`, `RecentPost.jsx`, `SubscribeModal.jsx`, `AuthContext.jsx`, `NewsData.js`, `news.json`, `backend/uploads/*`, sample stock photos, and all commented-out legacy code blocks.

---

## 16. Open Questions & Unverified Items

1. **Remote GitHub Repository Inspection Blocked Locally:** Running `git ls-remote https://github.com/Sanskarsanshu/TrendingLinev1.git` from this environment failed with `schannel: SEC_E_UNTRUSTED_ROOT (0x80090325)`. Remote branch/files on GitHub could not be inspected yet; the owner/environment will need TLS/certificate trust configured before the first push.
2. **Product Configuration Policies to Confirm (`PROJECT_DOCUMENTATION.md` §25 / `ProjectIdea.md` §19):**
   - Visible product name: **TrendingLines** (matches `logo.png`) vs **TrendingLine v1**?
   - Auditor publishing: direct within assigned categories, or optional Super Admin approval toggle per category/auditor?
   - Comment moderation: immediate publish with post-moderation (recommended) vs pre-moderation?
   - Favicon (`public/favicon.png`): convert/clean the existing JPEG-in-PNG "T" swoosh to a proper transparent SVG/PNG favicon?
   - Target stack confirmation: confirm proceeding with the full **Next.js + NestJS + Prisma + PostgreSQL + Redis/BullMQ + TipTap + Resend** monorepo.

---

## 17. Audit Completion Checklist (`FOLDER_REFERENCE_INSTRUCTIONS.md` §13)

- [x] Full folder structure of `d:\TrendingLines1\TrendingLines` inventoried (excluding `node_modules`).
- [x] Frontend and backend entry points identified (`news-blog/src/App.jsx`, `backend/server.js`, `backend/routes/api.js`).
- [x] Important pages and user workflows traced end-to-end.
- [x] Database models, seed data, and schema gaps documented.
- [x] Authentication and role enforcement critically reviewed.
- [x] Backend APIs and actual behaviour recorded with exact file/line evidence.
- [x] Reusable UI components and assets documented with exact source paths.
- [x] Brand logo (`src/assets/logo.png`) located, inspected (`739×337` transparent PNG), and copied verbatim to `d:\TrendingLinev1\public\assets\brand\logo.png` with matching SHA-256 hash.
- [x] All 12 Markdown requirement documents and all 11 reference images reviewed.
- [x] UI and backend weaknesses documented with code evidence.
- [x] Reuse/adapt/replace/omit decisions recorded.
- [x] Secrets and sensitive `.env` values excluded (variable names only).
- [x] New project directory (`d:\TrendingLinev1`) kept strictly separate from `d:\TrendingLines1\TrendingLines`.
- [x] Owner audit review & sign-off completed (owner advanced to Phase 4 on 2026-12-07).
