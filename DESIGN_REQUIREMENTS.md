# DESIGN_REQUIREMENTS.md — Consolidated UI/UX & Component Specification

**Product:** TrendingLines / TrendingLine v1  
**Prepared:** 2026-12-07  
**Sources Consolidated:** All 12 Markdown files in `d:\TrendingLines1\` and all 11 visual mockups in `d:\TrendingLines1\Refrennceimages\`  
**Brand Asset:** `d:\TrendingLinev1\public\assets\brand\logo.png` (`739 × 337 px` transparent PNG)

---

## 1. Source Document Extraction Matrix

| Source Document | Core Subject | Extracted Capabilities, Dependencies & Acceptance Rules |
|---|---|---|
| `PROJECT_DOCUMENTATION.md` | Master PRD / SRS / TDD v1.0 | Three separated portals (`/`, `/account`, `/auditor`, `/admin`) sharing one backend; JWT + rotating refresh + Google OAuth; single Super Admin bootstrap (`Sanskriti` / `Sanskriti81029@gmail.com`) + MFA; category-scoped Auditors; TipTap JSON articles; revisions; scheduling; deduplicated async emails; moderation escalations; direct + AdSense ad placements. |
| `ProjectIdea.md` | Original Vision & Blueprint | Personalized rule-based feed (50% interests / 20% engaged / 20% freshness / 10% popularity); dual subscriptions (categories + creators like `Tech by Sanskar`); deduplicated notification rule (Reader matching both gets 1 email); 3-state user enforcement (Suspend vs Ban vs Delete); 8-phase roadmap & 20-item acceptance table. |
| `FOLDER_REFERENCE_INSTRUCTIONS.md` | Build Governance & Audit Rules | Strict read-only separation of reference repo; logo preservation; mandatory `FOLDER_REFERENCE.md` + `DESIGN_REQUIREMENTS.md` before coding; shared design system across portals; responsive/keyboard/semantic accessibility bar. |
| `Buttons.md` | `AnimatedButton` (`cva` + `framer-motion`) | Variants (`default`, `outline`, `gradient`, `ghost`), sizes (`sm`, `md`, `lg`), `iconLeft`, `iconRight`, `loading` spinner with `aria-busy`, click ripple. *Rule:* Keep micro-interactions purposeful; respect `prefers-reduced-motion` and avoid excessive shimmer/glow on routine controls. |
| `LoginUser,Admin,Auther.md` | `SignIn6` Split Auth Card | 2-column responsive card: branded left panel (logo/value prop/social proof) + right form (Google OAuth CTA, divider, Email/Password, Forgot link, Submit, optional Sign Up link). Adapt per portal access rules. |
| `ProfileImagesetupAuther,Admin.md` | `Cropper` (`@origin-space/image-cropper` + Radix `Slider`) | Circular (`rounded-full`) avatar cropper with drag/zoom slider, accessible `CropperDescription`, and client-side cropped blob upload to validated media endpoint. Used in Reader, Auditor, and Super Admin profiles. |
| `colectionContent.md` | `Gallery6` (Embla Carousel + `shadcn/ui`) | Horizontal card carousel with Prev/Next controls, keyboard arrow support, `aspect-[3/2]` image zoom on hover, clamped 3-line title, 2-line summary, `"Read more →"`. Used for curated editorial collections & featured topic strips. |
| `IfMultiplePicturetoshow.md` | `ScrollGallery` (GSAP ScrollTrigger) | Scroll-driven strip-mask image reveal gallery (full-viewport pinned & embedded sticky modes). Reserve for special long-form **photo-essays / visual stories**; pair with a standard accessible click/keyboard multi-image lightbox for regular news articles. |
| `WebsiteNewsPermotionstyle.md` | `GuidelineFanPreloader` (4-scene 3D editorial reel) | 4-scene typographic & photo choreography (`Anton` + `Montserrat`). **Never** block readers with an 18.6s full-screen preloader; repurpose visual language only for an optional interactive special-edition / promotional spotlight module. |
| `Dashbord1.md` | **Fernly** Project Dashboard (`motion/react`) | Collapsible sidebar + mobile bottom `TabBar`, light/dark + accent token, `StatCard` + `BarsCard` + `Gauge`, **Kanban board** (drag/move across columns), **Calendar view**, notification tray, dialogs, Settings. Primary UX foundation for the **Auditor Workspace** (editorial pipeline & publishing calendar). |
| `Dashbord2.md` | **Corbel** Analytics & Queue Dashboard (`motion/react`) | 4 themeable palettes + light/dark, live `Odometer` pill, `KpiTile` with sparklines/mini-bars, monthly bar chart with lens, **weekly/daypart Heatmap**, **Donut chart**, filterable queue + slide-over detail sheet. Primary UX foundation for the **Super Admin Control Center** (global analytics, traffic heatmaps, moderation & audit queues). |
| `UserSideheader.md` | **Meridian** Engraved Footer Spec | Full-viewport/bottom vintage engraved editorial footer (`Fraunces` + `Inter`, compass mark, uppercase/lowercase brand lockup, 1-line tagline, dot-separated nav with left-to-right animated underline, `4×2` tablet / `2×4` mobile grid, copyright, `prefers-reduced-motion`). **Scoped exclusively to Auditor & Admin portals per owner ruling.** |
| `UserSideFooter.md` | **Heritage Grove** 5-Column Footer Spec | Full-bleed/artistic 5-column footer (`Cormorant Garamond` + `Poppins`, brand mark + blurb + contact list, 3 nav columns, right action/letter box, bottom social/legal bar, staggered CSS `rise-in`, `5 -> 3 -> 2 -> 1` responsive grid, `16px` mobile input font). **Scoped exclusively to Auditor & Admin portals per owner ruling.** |

---

## 2. Visual Reference Analysis (`d:\TrendingLines1\Refrennceimages\`)

1. **`Reader or User Portal.jpg` (Public Homepage):**
   - Top dark navy navbar (`logo`, category links, search icon, crimson `Subscribe` CTA, drawer toggle).
   - Slim trending/breaking ticker bar directly underneath (`TRENDING` badge + horizontal headlines + `LIVE TV` / live updates indicator).
   - Asymmetric 3-column Hero: Left editorial headline + *"Read Latest News"* CTA; Center large *TOP STORY* card with bottom dark gradient overlay; Right stack of 4 compact thumbnail news cards with category label + relative timestamp.
   - Dark horizontal quick-category bar (`Politics`, `Business`, `Technology`, `World`) followed by a 4-column *Featured Articles* grid.
2. **`Article reading page.jpg` (Reader 3-Column Article Detail):**
   - Left collapsible category/navigation rail; Center clean reading column (`← Back to Homepage`, headline, author avatar + category + date, 16:9 hero photo, structured subheadings/bullets, sticky bottom engagement bar with Likes, Comments, Shares, and inline comment input); Right rail with *Share to* social buttons and *Related Articles* list.
3. **`4p2-R3Doy...jpg` (Magazine Feature Layout — "It's Nice That"):**
   - High-whitespace split hero: large bold headline, standfirst deck, byline, date, share icons, and pill topic tags on the left; large featured media on the right; single readable serif/sans body column (`~65ch`) with minimal *"The Latest"* right rail. Great option for feature/longform articles.
4. **`Some images of content.jpg` (Bento Editorial Grid — "TechVerse"):**
   - Clean white asymmetric 3-column bento: large feature card left; 2 stacked medium cards center (explicit orange `SPONSORED` pill on sponsored items); 3 crisp text-only headline cards right with category/date/author metadata.
5. **`content positioning.jpg` (Homepage Ad Placement — "The Texas Tribune"):**
   - `728 × 90` leaderboard banner cleanly separated between Hero and 5-column *Trending* strip; `300 × 250` medium rectangle ad beside feed stories. Zero visual disguise.
6. **`Content Positioning2.jpg` (Article Ad Placement — CNN Politics):**
   - `SPONSORED CONTENT` stack in right article rail and 2-column `PAID CONTENT` block below the article body, both bounded and labeled clearly.
7. **`Parent Content positioning & Design.jpg` (Partner Content Card — WBUR):**
   - Sponsored slot inside a 4-card editorial row framed with a high-contrast border/badge and explicit *"Paid Post from [Sponsor]"* disclosure.
8. **`Article creation and publishing system.jpg` (Auditor 2-Column Editor):**
   - Left main workspace: Title input, *Add Media* button, Visual/HTML-preview mode toggle, TipTap formatting toolbar, spacious writing canvas.
   - Right sidebar panels: **Publish** card (Status, Visibility, Schedule date/time, Template/Format, Promotion toggle + `Save Draft` / `Preview` / `Publish` buttons), **Format** selector, and **Category / Tags / SEO** cards.
9. **`Auditor Dashboard & Content Management System.jpg` (Auditor Posts Table — "NewsPilot"):**
   - Dark left sidebar, top global search + `Quick Create (Ctrl+Shift+C)` button + notifications + user chip, 5-filter bar (`Search`, `Type`, `Status`, `Category`, `Author`), and structured data table displaying Title + canonical `/slug`, Type pill, Status badge, Author, Published timestamp, and Actions.
10. **`Comment management & Style.jpg` (Auditor Comment Moderation — "Hyvor Talk"):**
    - Top status filter pills (`All`, `Published`, `Pending`, `Hidden/Deleted`, `Spam`, `Flagged`) + dropdown filters (`Article`, `User`, `Flag Reason`) + search.
    - Clean moderation cards showing parent article link, commenter avatar/name/time, status badge, comment body, inline moderation buttons (`Approve/Publish`, `Hide`, `Delete`, `Spam`, `Reply`, `Escalate to Admin`), and like/reply counts.
11. **`Admin Dasbord Content.jpg` (Super Admin Overview — "News Elite"):**
    - Dark left sidebar (`Dashboard`, `Articles`, `Categories`, `Authors/Auditors`, `Readers`, `Moderation`, `Advertising`, `Homepage`, `Google Ads`, `Analytics`, `Audit Logs`, `Settings`, `View Public Site`).
    - Top 2×4 KPI stat card grid with pastel icon badges; bottom split: horizontal category performance bars left + recent content/activity status table right.

---

## 3. Conflict Resolution Log

### 3.1 `UserSideheader.md` vs `UserSideFooter.md` — **Resolved by Owner**
- **Conflict Identified:** `UserSideheader.md` actually specifies a full-viewport vintage engraved footer (*Meridian*), while `UserSideFooter.md` specifies a different full-viewport artistic landscape footer (*Heritage Grove*). Neither matches the public news homepage mockup (`Reader or User Portal.jpg`).
- **Owner Decision:** Use `UserSideheader.md` and `UserSideFooter.md` **exclusively for the Super Admin portal and Auditor portal** — NOT on the Reader portal — crafted to the highest quality, consistency, and responsiveness.
- **Concrete Assignment & Craft Rules:**
  1. **Auditor Portal (`/auditor`) — Meridian-Inspired Editorial Studio Footer (adapted from `UserSideheader.md`):**
     - Placed as the dedicated closing footer band at the bottom of the Auditor portal shell (never trapping viewport scroll with rigid `100vh` overflow:hidden on content-heavy CMS pages; instead a spacious, balanced closing section with clean paper/dark-surface integration).
     - **Typography & Mark:** `Fraunces` (600, `opsz 72`) wordmark (`trendinglines · studio`) + crisp geometric compass/quill SVG mark + `Inter` UI links & tagline (`"Craft, verify, and publish stories with clarity and accountability."`).
     - **Navigation:** 8 Auditor quick-links separated by crisp 4px dots on desktop (`Dashboard · Articles · New Draft · Scheduled · Media Library · Comments · Escalations · Editorial Policy`) with left-to-right `scaleX` animated underline on hover/focus-visible; collapses cleanly to a **4×2 grid** on tablet (`≤900px`) and **2×4 grid** on mobile (`≤600px`) with ≥40px touch targets and zero dot orphans.
     - **Visual Motif & Accessibility:** Self-hosted/inline SVG & CSS-native engraved architectural bridge/editorial linework blended seamlessly into the surface (avoiding brittle external third-party CloudFront `.mp4` dependencies and ensuring crisp Light/Dark mode support + `prefers-reduced-motion: reduce`).
  2. **Super Admin Portal (`/admin`) — Heritage-Grove-Inspired Governance Footer (adapted from `UserSideFooter.md`):**
     - Placed as the dedicated closing footer band of the Super Admin portal shell.
     - **Typography & Layout:** `Cormorant Garamond` (500) lockup (`TrendingLines Command`) + `Poppins` / `Inter` structured **5-column grid** (`1.45fr` Brand & Ops contacts | 3 equal governance link columns | `1.25fr` Quick Admin Broadcast / Status Notice form) + bottom compliance/system bar.
     - **Exact Admin Columns:**
       - *Brand & Ops:* Verified `logo.png` / oval brand mark, governance blurb, and verified TrendingLines ops contacts (`contact@trendinglines.com`, `+91 9852943905`, `India`).
       - *Governance:* Readers, Auditors, Moderation Queue, Audit Logs, Role Matrix.
       - *Content & Taxonomy:* All Articles, Categories, Tags, Homepage Pins, Revisions.
       - *Monetization & System:* Ad Campaigns, Placements, Email Delivery, Platform Settings, View Public Site.
       - *Right Box ("System Dispatch"):* Quick internal status/broadcast note or health-report export form (`16px` input font on mobile to prevent iOS auto-zoom, crisp contrast button).
     - **Responsive & Motion Craft:** Responsive breakpoints `>1100px` (5-col) → `≤1100px` (3-col with spanning brand/dispatch) → `≤720px` (2-col with 40px touch targets) → `≤359px` (1-col), zero horizontal overflow `320px–1440px+`, subtle staggered CSS `rise-in` (`cubic-bezier(.22,1,.36,1)`) fully disabled under `prefers-reduced-motion: reduce`, with legible high-contrast surface blending (never obscuring text readability).
  3. **Reader Portal (`/`, `/account`) Header & Footer:**
     - **Header:** Follows `Reader or User Portal.jpg` — deep navy `#0B192C` header with verified `logo.png`, DB-driven categories, live search modal/bar, Subscribe / Sign In / Reader Avatar menu, and accessible CSS-ticker breaking bar.
     - **Footer:** Clean, fast-loading editorial news footer matching the Reader palette — `logo.png`, TrendingLines editorial summary, category links, Trust/Governance links (`About`, `Contact`, `Privacy Policy`, `Terms`, `Editorial Policy`, `Advertise`), real social links, and connected newsletter subscription input.

### 3.2 Palette & Visual System Unification
- **Conflict:** `Dashbord1.md` uses emerald (`#1d7347`), `Dashbord2.md` uses glassmorphic monochrome/ocean/sage, `UserSideheader.md` uses pale sage/forest (`#ebeee7`/`#2b3a30`), `UserSideFooter.md` uses cream/teal (`#EAE3DE`/`#175A67`), while `logo.png` and `Reader or User Portal.jpg` use **Deep Navy + Editorial Crimson + Teal**.
- **Resolution:** Establish **one cohesive TrendingLines Design Token System** rooted in the logo's Navy (`#0B192C` / `#132E57`), Crimson (`#C81E2B`), and Teal (`#175A67`), supporting both Light Mode and Dark Mode across all three portals. The Auditor and Admin footers retain the *typography, grid geometry, animations, and editorial craft* of `UserSideheader.md` and `UserSideFooter.md`, themed through the shared semantic CSS custom properties (with subtle muted paper/slate-teal accents so they belong unmistakably to TrendingLines).

### 3.3 Motion & Preloader Discipline
- **Conflict:** `WebsiteNewsPermotionstyle.md` defines an 18.6s full-screen preloader; `Buttons.md` applies heavy glow/shimmer; `IfMultiplePicturetoshow.md` uses full-viewport pinned GSAP scroll hijacking.
- **Resolution:**
  - Never gate news reading behind a blocking preloader (`GuidelineFanPreloader` may only be adapted as an optional interactive special-edition card/section).
  - Use `AnimatedButton` variants sparingly for primary CTAs, with `prefers-reduced-motion` support and no distracting constant glow.
  - Use `ScrollGallery` only for dedicated multi-image **Photo Essays**; standard multi-image articles use a clean inline responsive grid + keyboard-accessible lightbox.

### 3.4 Role-Based Authentication Surfaces (`LoginUser,Admin,Auther.md`)
- **Resolution:** Use the `SignIn6` 2-column split card layout across all login screens, enforcing strict portal separation:
  - **Reader (`/login`, `/register`):** Email/password + Google OAuth + Registration + Forgot Password.
  - **Auditor (`/auditor/login`):** Email/password (+ Google OAuth only if pre-provisioned/linked); **no public Sign Up link**; invitation token setup at `/auditor/accept-invite`.
  - **Super Admin (`/admin/login`):** Email/password + mandatory **MFA challenge**; **no public Sign Up link**.

---

## 4. Unified Design Tokens

### 4.1 Color Tokens (Light & Dark)

| Token | Light Mode | Dark Mode | Usage |
|---|---|---|---|
| `--bg-canvas` | `#F8F9FA` | `#090E17` | Page background across portals |
| `--bg-surface` | `#FFFFFF` | `#111827` | Cards, panels, article reading sheet |
| `--bg-surface-muted` | `#F1F5F9` | `#1E293B` | Secondary wells, hover rows, table headers |
| `--bg-brand-navy` | `#0B192C` | `#060D1A` | Reader top nav, Auditor/Admin dark sidebars |
| `--bg-footer-studio` | `#EDF1EE` | `#0E1614` | Meridian-inspired Auditor closing footer |
| `--bg-footer-command` | `#EAE6DF` | `#0D1519` | Heritage-Grove-inspired Admin closing footer |
| `--text-primary` | `#0F172A` | `#F1F5F9` | Headings and primary copy |
| `--text-secondary` | `#475569` | `#94A3B8` | Excerpts, labels, metadata |
| `--text-muted` | `#64748B` | `#64748B` | Timestamps, footnotes, copyright |
| `--brand-primary` | `#132E57` | `#60A5FA` | Primary links, focus accents, brand emphasis |
| `--brand-crimson` | `#C81E2B` | `#EF4444` | Breaking badges, primary Reader CTAs, live dot |
| `--brand-teal` | `#175A67` | `#2DD4BF` | Secondary accent, footer ink/buttons, active indicators |
| `--border-subtle` | `#E2E8F0` | `#1F2937` | Hairlines, card borders, dividers |
| `--status-success` | `#15803D` | `#4ADE80` | Published, verified, healthy delivery |
| `--status-warning` | `#B45309` | `#FBBF24` | Draft, scheduled, pending moderation |
| `--status-danger` | `#B91C1C` | `#F87171` | Banned, flagged, spam, failed jobs |

### 4.2 Typography, Spacing, Radii & Breakpoints

- **Fonts:**
  - *Editorial Headlines:* `Fraunces` / `Newsreader` (serif display for Reader headlines & Auditor studio lockup) + `Cormorant Garamond` (Admin command footer lockup).
  - *UI & Reading Body:* `Inter` (`Poppins` optional in Admin footer lockup), `16px–18px` body (`line-height: 1.65–1.75`, max reading measure `68ch`) with `@tailwindcss/typography` enabled.
  - *Code / Slugs / Metrics:* `JetBrains Mono` / system mono with `tabular-nums`.
- **Spacing & Radii:** 4px base scale (`4, 8, 12, 16, 20, 24, 32, 48, 64`); Radii: `6px` inputs/badges, `10px` buttons, `12px–16px` cards/modals, `9999px` pills/avatars.
- **Container & Breakpoints:** Public max width `1280px` (`max-w-7xl`); Breakpoints: `xs: 360px`, `sm: 600px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`, `2xl: 1440px`.
- **Iconography:** Standardized exclusively on `lucide-react` (`16px` inline/inputs, `18px–20px` nav/buttons, `24px` KPI/header actions). Remove mixed `react-icons` dependency.

---

## 5. Three-Portal Layout Blueprints

### 5.1 Reader Portal (`/`, `/[categorySlug]`, `/[categorySlug]/[articleSlug]`, `/search`, `/account/*`)
- **Shell:** Sticky Navy Header (`Reader or User Portal.jpg` style) with verified `logo.png`, dynamic category links, global search trigger, Theme toggle, Notifications bell (signed-in), and Sign In / Reader Avatar menu + Slim CSS-animated Breaking/Trending ticker (no `<marquee>`).
- **Homepage (`/`):**
  1. Asymmetric Hero (Lead Story + 4 Quick Headlines + optional Personalized "For You" banner for logged-in readers).
  2. `HOME_TOP_BANNER` Ad Slot (cleanly labeled `SPONSORED` / `ADVERTISEMENT`).
  3. Trending Carousel (`Gallery6` / Embla horizontal strip) + Bento Category Highlights (`Some images of content.jpg` style).
  4. Personalized Feed / Latest Stories + Sidebar (`HOME_SIDEBAR` ad slot + Popular Creators to follow).
  5. Newsletter / Category Subscription prompt + Clean Editorial News Footer (`logo.png`, categories, About/Contact/Privacy/Terms/Editorial Policy, social links).
- **Article Detail (`/[categorySlug]/[articleSlug]`):** 3-column layout (`Article reading page.jpg`): sticky share/actions bar, `68ch` sanitized TipTap article body with inline `ARTICLE_INLINE_1/2` labeled ad slots, text-size & theme controls, reading progress bar, author follow card, nested comments + reply + report, and right *Related Articles* + `ARTICLE_SIDEBAR` ad rail.
- **Reader Account (`/account/*`):** Overview, Profile (with circular `Cropper`), Interests, Category & Creator Subscriptions, Bookmarks, Reading History, My Comments, Notifications, Email Preferences (instant/daily/weekly/unsubscribe), Security & Active Sessions, Account Deletion.

### 5.2 Auditor Portal (`/auditor/*`)
- **Shell:** Fixed collapsible dark Navy sidebar (`logo.png` + *"Auditor Studio"* badge, Overview, Articles, Kanban Pipeline, Publishing Calendar, Media Library, Comments, Escalations, Analytics, Profile) + Topbar (Global Search, `Quick Create` shortcut, Notifications tray, Theme toggle, Auditor Avatar) + **Meridian-inspired Auditor Closing Footer** (`UserSideheader.md` layout adapted to TrendingLines tokens).
- **Key Views:**
  - `/auditor/dashboard`: Scoped KPI cards (My Articles, Published, Drafts, Scheduled, Scoped Views, Pending Comments, Open Escalations) + `BarsCard` + **Editorial Kanban Board** (from `Dashbord1.md` — Draft → Review → Scheduled → Published) + **Publishing Calendar**.
  - `/auditor/articles`: 5-filter Posts Table (`Auditor Dashboard & Content Management System.jpg`) with slug, status pills, category scope badge, and quick actions.
  - `/auditor/articles/new` & `/auditor/articles/[id]/edit`: 2-column TipTap workspace (`Article creation and publishing system.jpg`) + live Google SERP preview (`Settings.jsx`) + revision history drawer + private preview route.
  - `/auditor/comments`: Status-tabbed moderation queue (`Comment management & Style.jpg`) with publisher-badged replies, hide/restore, and **"Raise Suspicious User Request"** escalation modal.

### 5.3 Super Admin Portal (`/admin/*`)
- **Shell:** Fixed collapsible dark Navy sidebar (`logo.png` + *"Super Admin"* badge, Dashboard, Readers, Auditors, All Articles, Categories & Tags, Moderation Center, Advertisements, Email Delivery, Global Analytics, Audit Logs, Settings, View Public Site) + Topbar (Live Readers `Odometer` pill, Global Search, Notifications, MFA status badge, Theme toggle, Super Admin profile menu) + **Heritage-Grove-inspired Super Admin Closing Footer** (`UserSideFooter.md` 5-column layout adapted to TrendingLines tokens).
- **Key Views:**
  - `/admin/dashboard`: Global 2×4 KPI tiles (`Dashbord2.md` + `Admin Dasbord Content.jpg`), Date range filter (`Today / 7d / 30d / 90d / Custom`), Category performance bar chart, **Reader Activity Heatmap** (day × time-of-day from `Dashbord2.md`), Traffic/Channel Donut, and Recent Activity feed.
  - `/admin/auditors`: Provision/invite auditors, assign categories & granular permissions (`article:publish`, `comment:moderate_assigned`, etc.), suspend/reactivate, reset access, view scoped stats.
  - `/admin/readers`: Search/filter readers, inspect reports/subscriptions, **Temporary Suspend**, **Permanent Ban** (with restricted email hash guard), or **Anonymize/Delete**, revoke sessions, CSV export.
  - `/admin/moderation`: Central queue with slide-over Case Inspection Sheet (`Dashbord2.md` pattern) showing reporter, evidence, comment/article snapshot, and resolution actions.
  - `/admin/advertisements`: Direct campaign CRUD, placement selector (`HOME_TOP_BANNER`, etc.), creative upload, start/end dates, priority, impressions/clicks analytics, and AdSense config toggle.
  - `/admin/audit-logs`: Filterable append-only table of all privileged events.

---

## 6. Shared Component Inventory (Planned Architecture)

| Component | Path (`apps/web/components/...`) | Variants / States | Portal Scope | Accessibility & Responsive Notes |
|---|---|---|---|---|
| `BrandLogo` | `shared/BrandLogo.tsx` | `full`, `compact`, light/dark container | All 3 portals | Renders `/assets/brand/logo.png` (`739×337` aspect ratio preserved, explicit `width`/`height`, descriptive `alt`). |
| `Button` / `AnimatedButton` | `ui/button.tsx`, `ui/animated-button.tsx` | `default`, `outline`, `secondary`, `ghost`, `destructive`, `gradient`; `sm`/`md`/`lg`; `loading`, `disabled` | All 3 portals | `focus-visible` ring, `aria-busy`, reduced-motion fallback. |
| `SplitAuthCard` | `auth/SplitAuthCard.tsx` | `reader` (Google + Sign Up), `auditor` (Invite/Login), `admin` (Login + MFA) | Auth routes | Keyboard-navigable form, clear inline errors, `16px+` mobile inputs. |
| `AvatarCropDialog` | `shared/AvatarCropDialog.tsx` | Drag/zoom `Slider`, circular mask, upload loading/error | All 3 portals | Radix dialog focus trap, `CropperDescription` for screen readers. |
| `ArticleCard` | `reader/ArticleCard.tsx` | `hero`, `featured`, `compact`, `bento`, `sponsored` | Reader portal | Explicit `SPONSORED` badge for ad cards; consistent `aspect-[3/2]` or `16/9`; no hover-only controls. |
| `StoryCarousel` | `reader/StoryCarousel.tsx` | Prev/Next buttons, drag-free mobile | Reader portal | Embla `role="region"` + `aria-roledescription="carousel"` + Left/Right arrow support. |
| `PhotoEssayGallery` | `reader/PhotoEssayGallery.tsx` | `scroll-strip` (GSAP) + `standard-grid` fallback | Reader portal | Falls back to accessible static grid/lightbox under `prefers-reduced-motion`. |
| `TipTapEditor` | `editorial/TipTapEditor.tsx` | Headings, lists, tables, code, embeds, drag/drop media, SERP preview | Auditor & Admin | Semantic HTML/JSON output, `type="button"` on all toolbar buttons, alt-text prompt on image insert. |
| `DataTable` + `FilterBar` | `shared/DataTable.tsx` | Loading skeleton, empty state, sort, server pagination, row actions | Auditor & Admin | Responsive horizontal scroll / card collapse on mobile; keyboard-accessible menus. |
| `KpiStatCard` & `Charts` | `analytics/KpiStatCard.tsx`, `Charts.tsx` | Sparkline, mini-bars, heatmap, horizontal bar, donut | Auditor & Admin | `tabular-nums`, accessible SVG `aria-label` summaries, high-contrast colors. |
| `ModerationSlideOver` | `moderation/ModerationSlideOver.tsx` | Evidence viewer, status selector, action confirmation | Auditor & Admin | Esc-to-close, focus restoration, destructive confirmation dialogs. |
| `AdSlot` | `ads/AdSlot.tsx` | `HOME_TOP_BANNER`, `HOME_SIDEBAR`, `ARTICLE_SIDEBAR`, `ARTICLE_INLINE`, `CATEGORY_BANNER`, `FOOTER_BANNER` | Reader portal | Always displays clear `"Advertisement"` / `"Sponsored"` label; reserves dimensions to prevent CLS. |
| `ReaderHeader` & `ReaderFooter` | `reader/ReaderHeader.tsx`, `reader/ReaderFooter.tsx` | Desktop nav, mobile drawer, ticker, search, newsletter | Reader portal | Semantic `<header>`/`<nav>`/`<footer>`, accessible drawer focus management. |
| `AuditorFooter` *(Meridian-adapted)* | `auditor/AuditorFooter.tsx` | Compact studio closing band, dot-separated nav -> `4×2` -> `2×4` | **Auditor portal only** | Animated underline, `prefers-reduced-motion`, zero horizontal scroll `320px–1440px+`. |
| `AdminFooter` *(Heritage-Grove-adapted)* | `admin/AdminFooter.tsx` | 5-col -> 3-col -> 2-col -> 1-col, ops dispatch box, legal bar | **Super Admin portal only** | `16px` mobile inputs, `≥40px` touch targets, staggered CSS `rise-in` respecting reduced motion. |

---

## 7. Acceptance Criteria & Items to Confirm Before Phase 4/5

### UI/UX Acceptance Criteria
1. Reader homepage renders cleanly at `/` with zero preloader blocking, verified `logo.png`, responsive grids (`320px` to `1440px+`), and zero CLS on ad slots or images.
2. `AuditorFooter` (Meridian-adapted) appears **only** inside `/auditor/*` and `AdminFooter` (Heritage-Grove-adapted) appears **only** inside `/admin/*`; neither appears on `/` or `/account/*`.
3. Every interactive control is keyboard-accessible with visible focus rings; all destructive actions (ban reader, delete article, deactivate auditor) require confirmation.
4. All 3 portals support Light & Dark mode seamlessly using shared design tokens without broken Tailwind classes or unstyled `prose` content.
5. Zero external third-party CloudFront demo videos (`UserSideheader.md` / `UserSideFooter.md` video URLs) or `images.higgs.ai` URLs remain in production code.

### Open Confirmations for Project Owner
1. **Product Display Name:** Confirm `"TrendingLines"` (matching `logo.png`) vs `"TrendingLine v1"`.
2. **Stack Confirmation:** Confirm proceeding with the **Next.js (TypeScript) + NestJS + Prisma + PostgreSQL + Redis/BullMQ + TipTap + Resend** monorepo.
3. **Favicon Asset:** Confirm converting the existing JPEG-formatted `favicon.png` into a crisp transparent SVG/PNG favicon while keeping the exact "T" swoosh brand motif.
4. **Editorial & Moderation Policy Defaults:** Confirm (a) Auditors publish directly within assigned categories (with optional Super Admin approval toggle), and (b) Reader comments publish immediately with post-moderation + reporting.
