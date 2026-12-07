# TrendingLines — REST API v1 Specification

**Base Path:** `/api/v1`  
**Transport:** JSON over HTTPS (multipart `form-data` for validated image uploads)  
**Authentication:** `Authorization: Bearer <access_jwt>` + `HttpOnly; SameSite=Lax` refresh cookie (`/api/v1/auth`)

---

## 1. Response Envelopes & Conventions

### Success Envelope
```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 120,
    "totalPages": 6
  }
}
```

### Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN_CATEGORY_SCOPE",
    "message": "You are not assigned to publish in this category.",
    "details": [],
    "requestId": "req_01J..."
  }
}
```

### Security & Rate-Limiting Tiers
- **Auth endpoints (`/auth/login`, `/register`, `/forgot-password`):** Strict IP + account rate limiting (e.g., 5–10 req/min).
- **Engagement & Uploads (`/comments`, `/reports`, `/media/upload`):** Authenticated per-user throttling.
- **Public Read & Search (`/articles`, `/search`):** Standard burst protection + cache headers.
- **CSRF Protection:** Cookie-based `/auth/refresh` and `/auth/logout` verify `Origin` allowlist + `X-CSRF-Token` header.

---

## 2. Authentication & Identity (`/api/v1/auth`)

| Method | Endpoint | Access | Request / Purpose | Response / Notes |
|---|---|---|---|---|
| `POST` | `/auth/register` | Public | `{ name, email, password }` | Creates `READER` (`PENDING_VERIFICATION`), queues verification email |
| `POST` | `/auth/verify-email` | Public | `{ token }` | Verifies single-use token, activates `READER` account |
| `POST` | `/auth/login` | Public | `{ email, password, mfaCode? }` | Validates Argon2id hash & account status; sets refresh cookie + returns `{ accessToken, user, requiresMfa?, mustChangePassword? }` |
| `POST` | `/auth/refresh` | Refresh Cookie | Rotates refresh token; reuse revokes entire `familyId` | Returns `{ accessToken }` + new rotated cookie |
| `POST` | `/auth/logout` | Authenticated | Revokes current `sessionId` & clears refresh cookie | `204` / `{ success: true }` |
| `POST` | `/auth/logout-all` | Authenticated | Revokes all active sessions for `user.id` | Clears cookie |
| `GET` | `/auth/me` | Authenticated | Current user profile, role, permissions, MFA status, linked providers | `{ user, permissions, assignedCategories }` |
| `POST` | `/auth/forgot-password` | Public | `{ email }` | Always returns generic 200 to prevent enumeration |
| `POST` | `/auth/reset-password` | Public | `{ token, newPassword }` | Consumes single-use token, revokes existing sessions |
| `GET` | `/auth/google` | Public | Initiates OAuth 2.0 + PKCE (`state`, `nonce`) | Redirects to Google consent |
| `GET` | `/auth/google/callback` | Public | Exchanges `code`, verifies OIDC claims & `email_verified` | Issues session + redirects to frontend |
| `POST` | `/auth/link-google` | Authenticated | Links verified Google subject to existing account | Rejects if subject already linked elsewhere |
| `DELETE` | `/auth/unlink-google` | Authenticated | Removes Google link only if `passwordHash` exists | Prevents lockout |
| `POST` | `/auth/mfa/setup` | Authenticated (`SUPER_ADMIN`+) | Generates TOTP secret + otpauth QR URI + recovery codes | Enforces MFA enrollment |
| `POST` | `/auth/mfa/verify` | Authenticated | `{ code }` | Enables MFA method & marks session MFA-verified |
| `POST` | `/auth/auditor/accept-invite` | Public (Token) | `{ token, password, name? }` | Activates Super-Admin-provisioned `AUDITOR` |

---

## 3. Public & Reader APIs (`/api/v1`)

| Method | Endpoint | Access | Purpose / Query & Payload |
|---|---|---|---|
| `GET` | `/articles` | Public | Paginated `PUBLISHED` articles (`?page=&limit=&category=&tag=&authorId=&sort=latest\|popular`) |
| `GET` | `/articles/trending` | Public | Time-decayed trending articles |
| `GET` | `/articles/recommended` | Optional Auth | Personalized rule-based feed for signed-in reader; trending/latest fallback for guests |
| `GET` | `/articles/:slug` | Public | Full article detail (`PUBLISHED` only), canonical metadata, author, tags, counts; resolves slug redirects if changed |
| `POST` | `/articles/:id/view` | Public | Records deduplicated view / reading-progress event |
| `POST` | `/articles/:id/like` | `READER`+ | Toggles `ArticleLike` |
| `POST` | `/articles/:id/bookmark` | `READER`+ | Toggles `Bookmark` |
| `POST` | `/articles/:id/reports` | Authenticated | `{ reason, description }` — creates `ArticleReport` |
| `GET` | `/categories` | Public | Active hierarchical categories (`displayOrder` sorted) |
| `GET` | `/categories/:slug` | Public | Category metadata, featured story, tags, pagination |
| `GET` | `/creators/:id` | Public | Auditor/creator public profile, bio, avatar, follower count, published articles |
| `GET` | `/search` | Public | PostgreSQL full-text search across title, excerpt, body text, category, tags, author (`?q=&category=&page=&limit=`) |
| `GET` | `/users/me/profile` | Authenticated | Reader profile & avatar |
| `PATCH` | `/users/me/profile` | Authenticated | Update name, bio, `profileImageUrl` |
| `GET` / `PUT` | `/users/me/interests` | `READER` | Get or replace `UserInterest` category IDs |
| `GET` | `/users/me/bookmarks` | `READER`+ | Paginated saved articles |
| `GET` | `/users/me/history` | `READER`+ | Paginated `ReadingHistory` |
| `GET` | `/users/me/comments` | Authenticated | Reader's own comments |
| `GET` | `/users/me/sessions` | Authenticated | Active sessions list + `DELETE /users/me/sessions/:id` |
| `POST` | `/users/me/delete-request` | `READER` | Initiates privacy retention / anonymization workflow |
| `GET` | `/users/me/subscriptions` | `READER` | Returns `{ categories, creators, preferences }` |
| `POST` | `/subscriptions/categories` | `READER` | `{ categoryId }` |
| `DELETE` | `/subscriptions/categories/:categoryId` | `READER` | Unsubscribes from category |
| `POST` | `/subscriptions/creators` | `READER` | `{ creatorId }` |
| `DELETE` | `/subscriptions/creators/:creatorId` | `READER` | Unfollows creator |
| `PATCH` | `/users/me/notification-preferences` | Authenticated | `{ channel, notificationType, enabled, frequency }` |
| `GET` | `/users/me/notifications` | Authenticated | Paginated in-app notifications |
| `PATCH` | `/users/me/notifications/:id/read` | Authenticated | Marks notification read |
| `GET` | `/email/unsubscribe` | Signed Token | One-click email notification opt-out |

---

## 4. Comment APIs (`/api/v1`)

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/articles/:id/comments` | Public | Paginated `VISIBLE` top-level comments + bounded nested replies + like counts |
| `POST` | `/articles/:id/comments` | Authenticated | `{ content }` — creates comment on published article |
| `POST` | `/comments/:id/replies` | Authenticated | `{ content }` — enforces configured max nesting depth |
| `PATCH` | `/comments/:id` | Owner | Edit own comment within configured edit window |
| `DELETE` | `/comments/:id` | Owner / Scope Mod | Soft-deletes comment retaining moderation metadata |
| `POST` | `/comments/:id/like` | Authenticated | Toggles `CommentLike` |
| `POST` | `/comments/:id/reports` | Authenticated | `{ reason, details }` — creates `CommentReport` |

---

## 5. Auditor Portal APIs (`/api/v1/auditor`)

All endpoints require `role = AUDITOR` (or `SUPER_ADMIN`), `status = ACTIVE`, and enforce assigned `AuditorCategoryAssignment` + `AuditorPermission` + resource ownership on the server.

| Method | Endpoint | Required Permission | Purpose |
|---|---|---|---|
| `GET` | `/auditor/dashboard` | `analytics:view_own` | Scoped article counts, views, comments requiring attention, open escalations |
| `GET` | `/auditor/articles` | `article:create` | Filterable list of articles owned/assigned (`?status=&categoryId=&search=&page=&limit=`) |
| `POST` | `/auditor/articles` | `article:create` | Create draft article (`contentJson`, `primaryCategoryId` must be assigned) |
| `GET` | `/auditor/articles/:id` | Ownership / Scope | Fetch article + private preview payload |
| `PATCH` | `/auditor/articles/:id` | `article:edit_own` | Update article + append `ArticleRevision` |
| `GET` | `/auditor/articles/:id/revisions` | Ownership / Scope | List article revision history |
| `POST` | `/auditor/articles/:id/publish` | `article:publish` | Transactional publish + `OutboxEvent` (`ARTICLE_PUBLISHED`) |
| `POST` | `/auditor/articles/:id/schedule` | `article:schedule` | `{ scheduledAt }` — sets `SCHEDULED` |
| `POST` | `/auditor/articles/:id/unpublish` | `article:unpublish_own` | Transitions to `UNPUBLISHED` |
| `POST` | `/auditor/media/upload` | `article:create` | Validated image upload (`jpeg/png/webp/gif`, max size cap, randomized key, `MediaAsset` row) |
| `GET` | `/auditor/media` | `article:create` | Paginated media library |
| `GET` | `/auditor/comments` | `comment:moderate_assigned` | Comments on auditor's permitted articles (`?status=&articleId=`) |
| `POST` | `/auditor/comments/:id/reply` | `comment:moderate_assigned` | Reply visibly tagged with Auditor/Author identity |
| `PATCH` | `/auditor/comments/:id/moderation` | `comment:moderate_assigned` | `{ status: 'VISIBLE' \| 'HIDDEN', reason }` — logs `CommentModerationAction` |
| `POST` | `/auditor/moderation-cases` | `moderation_case:create` | `{ reportedUserId, articleId?, commentId?, reason, severity, description, evidence }` |
| `GET` | `/auditor/moderation-cases` | `moderation_case:create` | List cases submitted by this auditor |
| `GET` | `/auditor/analytics` | `analytics:view_own` | Scoped article & category metrics |

---

## 6. Super Admin Portal APIs (`/api/v1/admin`)

All endpoints require `role = SUPER_ADMIN` + verified MFA session. Every mutating action writes an `AuditLog` record.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/admin/dashboard` | Global KPIs + date-filtered (`today`, `7d`, `30d`, `90d`, `custom`) summary |
| `GET` | `/admin/analytics` | Platform traffic, engagement, top articles & creators |
| `GET` | `/admin/analytics/categories` | Category metrics + `?export=csv` |
| `GET` | `/admin/users` | Search & filter readers (`?q=&status=&from=&to=&page=`) |
| `GET` | `/admin/users/:id` | Reader details, subscriptions, moderation history |
| `PATCH` | `/admin/users/:id/status` | `{ status: 'SUSPENDED' \| 'ACTIVE', expiresAt?, reason }` — revokes sessions on suspend |
| `POST` | `/admin/users/:id/ban` | `{ reason }` — creates `UserBan` with `restrictedEmailHash` & revokes all sessions |
| `POST` | `/admin/users/:id/restore` | Restores suspended/banned user per appeal policy |
| `DELETE` | `/admin/users/:id` | Privacy anonymization / deletion |
| `POST` | `/admin/auditors` | `{ name, email, categoryIds, permissions, designation }` — provisions auditor & sends invite |
| `GET` | `/admin/auditors` | List all auditors + scoped counts |
| `PATCH` | `/admin/auditors/:id` | Update profile, status, or assigned categories |
| `PATCH` | `/admin/auditors/:id/permissions` | Granular permission keys update |
| `POST` | `/admin/auditors/:id/suspend` | Suspend auditor & revoke sessions |
| `POST` | `/admin/auditors/:id/reset-invite` | Re-issue single-use setup link |
| `GET` | `/admin/articles` | Global content table across all statuses & authors |
| `PATCH` | `/admin/articles/:id` | Edit, feature/pin, reassign author, unpublish, archive, or restore any article |
| `POST` | `/admin/articles/:id/revisions/:revId/restore` | Restores prior revision by creating a new revision |
| `POST` / `PATCH` / `DELETE` | `/admin/categories`, `/admin/categories/:id` | Full category CRUD (blocks deleting referenced categories without reassignment) |
| `POST` / `DELETE` | `/admin/tags`, `/admin/tags/:id` | Tag management |
| `GET` / `PATCH` | `/admin/moderation-cases`, `/admin/moderation-cases/:id` | Inspect evidence & resolve (`UNDER_REVIEW`, `APPROVED`, `REJECTED`, `RESOLVED`) |
| `GET` / `POST` / `PATCH` | `/admin/advertisements`, `/admin/advertisements/:id` | Campaign & placement CRUD + metrics |
| `GET` | `/admin/email-jobs` | Inspect email delivery queue, retries, bounces, suppressions |
| `GET` | `/admin/audit-logs` | Filterable append-only audit trail (`?actorId=&action=&entityType=&from=&to=`) |
| `GET` / `PUT` | `/admin/settings` | Read/update `PlatformSetting` keys |

---

## 7. Public Ads & Provider Webhooks (`/api/v1`)

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/ads/placements/:slot` | Public | Returns active highest-priority scheduled `Advertisement` for the slot |
| `POST` | `/ads/:id/events` | Public | Records throttled `IMPRESSION` or `CLICK` `AdvertisementEvent` |
| `POST` | `/webhooks/email/resend` | Signed Webhook | Verifies Resend signature; records `EmailEvent` & adds hard bounces/complaints to `EmailSuppression` |
