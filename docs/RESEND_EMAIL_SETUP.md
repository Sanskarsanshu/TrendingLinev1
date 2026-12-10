# Resend Production Email Setup Guide

TrendingLines uses the official **Resend Node.js SDK** (`resend`) inside [`EmailModule`](../apps/api/src/email/email.module.ts) and [`EmailService`](../apps/api/src/email/email.service.ts) to dispatch:

- **Welcome emails** (after reader email verification)
- **OTP verification emails** (Super Admin login email OTP MFA)
- **Email verification links** (new reader registration)
- **Password reset emails** (`POST /api/v1/auth/forgot-password`)
- **Account security notifications** (password changes)
- **Article publication digests & general transactional / test dispatches**

---

## Why `onboarding@resend.dev` Cannot Send to Everyone

When `RESEND_FROM_EMAIL` (or legacy `EMAIL_FROM`) uses Resend's testing sender `onboarding@resend.dev`, Resend enforces **sandbox mode**:

- Emails can **only** be delivered to the single email address that owns your Resend account.
- Any attempt to send to another Gmail, Outlook, Yahoo, or company recipient (including Super Admin OTPs if your admin email differs from your Resend owner email) is rejected by Resend with `validation_error`.
- **In production (`NODE_ENV=production`), `EmailService` explicitly rejects `onboarding@resend.dev` and `.local` placeholder senders.**

To send emails to **any** valid recipient address, verify a domain you own inside Resend and configure `RESEND_FROM_EMAIL`.

---

## Step 1 — Create a Resend API Key

1. Sign in to [https://resend.com](https://resend.com) and open **API Keys** (`https://resend.com/api-keys`).
2. Click **Create API Key**.
3. Give it a descriptive name (for example, `TrendingLines Production API`).
4. Set **Permission** to **Sending access** (or Full access if you also manage domains via API) and scope it to your verified domain once added.
5. Copy the key (`re_...`) immediately — Resend only displays the full secret once. Store it only in gitignored `.env` files or your host's secret manager; never expose it in `NEXT_PUBLIC_*` variables or frontend code.

---

## Step 2 — Add & Verify Your Custom Domain in Resend

1. Open **Domains** in Resend (`https://resend.com/domains`) and click **Add Domain**.
2. Enter your sending domain or dedicated subdomain (recommended: a subdomain like `mail.yourdomain.com` or root `yourdomain.com`, e.g., `trendinglines.com`).
3. Select the region closest to your backend / users (e.g., **Singapore `ap-southeast-1`** or **US East `us-east-1`**).
4. Resend displays DNS records specific to your domain. Open your DNS provider (Cloudflare, Namecheap, GoDaddy, Route 53, Vercel DNS, etc.) and add them verbatim.

---

## Step 3 — Required DNS Records

Resend generates exact hostnames and values in your dashboard. Configure these records at your DNS provider:

| Purpose | Record Type | Example Host / Name | Value / Target | Notes |
| --- | --- | --- | --- | --- |
| **DKIM Signing** *(Required)* | `TXT` | `resend._domainkey` (or `resend._domainkey.mail`) | `p=MIGfMA0GCSqGSIb3...` *(copied from Resend)* | Authenticates every message with your domain's cryptographic key. |
| **SPF Return-Path** *(Required)* | `TXT` | `send` (or `send.mail`) | `v=spf1 include:amazonses.com ~all` *(copied from Resend)* | Authorizes Resend's mail servers to send on behalf of your domain. |
| **Bounce / Feedback Routing** *(Required)* | `MX` | `send` (or `send.mail`) | `feedback-smtp.<region>.amazonses.com` (Priority `10`) | Routes bounces/complaints back cleanly for delivery tracking. |
| **DMARC Policy** *(Recommended)* | `TXT` | `_dmarc` | `v=DMARC1; p=none; rua=mailto:dmarc@yourdomain.com` | Improves inbox placement in Gmail, Outlook, and Yahoo. Move `p=quarantine` or `p=reject` after verifying reports. |

**DNS Tips:**
- If using **Cloudflare**, set proxy status to **DNS only (grey cloud)** for any MX/email-related records.
- DNS propagation usually completes within 5–30 minutes (up to 48 hours on slow registrars). Click **Verify DNS Records** in Resend until status shows **Verified**.

---

## Step 4 — Configure Environment Variables

Add your credentials to **all three** gitignored local `.env` files (and to your deployment platform's Environment Variables, such as Render):

- `.env`
- `apps/api/.env`
- `packages/database/.env`

```env
RESEND_API_KEY=re_your_actual_resend_api_key
RESEND_FROM_EMAIL="TrendingLines <noreply@yourdomain.com>"
```

- `RESEND_FROM_EMAIL` takes priority over legacy `EMAIL_FROM`.
- You can use either a plain address (`noreply@yourdomain.com`) or `"Display Name <noreply@yourdomain.com>"`.
- Optionally set `RESEND_WEBHOOK_SECRET` (webhook endpoint: `POST /api/v1/webhooks/email/resend`) to record `email.delivered`, `email.bounced`, and `email.complained` events automatically.

---

## Step 5 — Test Email Delivery

Because unrestricted public email-sending endpoints are an abuse risk, both email inspection and test dispatch routes require an authenticated **`SUPER_ADMIN`** bearer token and are rate-limited (`15 req/min` on `/api/v1/email/test`):

- **Check Resend configuration readiness:** `GET /api/v1/email/status`
- **Send a test email:** `POST /api/v1/email/test`

> Note: TrendingLines mounts all backend controllers under the global `/api/v1` prefix (`http://localhost:4000/api/v1`).

### 1. Sign in as Super Admin to obtain your access token
```bash
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"YOUR_ADMIN_EMAIL","password":"YOUR_ADMIN_PASSWORD"}'
```

### 2. Inspect configuration readiness
```bash
curl http://localhost:4000/api/v1/email/status \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```
Confirm `"productionReady": true`, `"isSandboxSender": false`, and your verified `fromAddress`.

### 3. Dispatch a real test email to any recipient (Gmail / Outlook / Yahoo / corporate)
```bash
curl -X POST http://localhost:4000/api/v1/email/test \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "to": "recipient@gmail.com",
    "subject": "Email Integration Test",
    "message": "Testing Resend integration."
  }'
```

**Expected `200 OK` response:**
```json
{
  "success": true,
  "data": {
    "delivered": true,
    "providerMessageId": "re_...",
    "from": "TrendingLines <noreply@yourdomain.com>",
    "to": "recipient@gmail.com",
    "simulated": false
  }
}
```

If Resend is still in sandbox mode or your domain DNS verification is incomplete, the endpoint safely returns `422 Unprocessable Entity` with code `RESEND_SANDBOX_RECIPIENT_RESTRICTED` or `RESEND_DOMAIN_NOT_VERIFIED` without leaking secrets.
