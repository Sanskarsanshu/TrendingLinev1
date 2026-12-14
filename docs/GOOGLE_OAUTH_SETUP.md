# Google OAuth 2.0 Setup (Reader "Continue with Google")

TrendingLines supports passwordless Reader sign-in and registration via Google OAuth 2.0 with PKCE (`S256` code challenge + `HttpOnly` `tl_oauth_state` / `tl_oauth_pkce` cookies). Staff (`SUPER_ADMIN` and `EDITOR`) remain isolated on the `/portal` login routes.

## 1. Create OAuth Credentials in Google Cloud Console

1. Open [Google Cloud Console](https://console.cloud.google.com/) and select or create a project.
2. Go to **APIs & Services -> OAuth consent screen**:
   - Choose **External** (or **Internal** for Google Workspace only).
   - Set **App name** (`TrendingLines`), **User support email**, and **Developer contact information**.
   - Under **Scopes**, include `openid`, `email`, and `profile`.
   - While Publishing status is **Testing**, add test Gmail addresses under **Test users** (including your own reader test email).
3. Go to **APIs & Services -> Credentials -> Create Credentials -> OAuth client ID**:
   - Application type: **Web application**.
   - **Authorized JavaScript origins**:
     - Local: `http://localhost:3000`
     - Production: `https://yourdomain.com`
   - **Authorized redirect URIs** (must match `GOOGLE_CALLBACK_URL` character-for-character):
     - Local: `http://localhost:4000/api/v1/auth/google/callback`
     - Production: `https://api.yourdomain.com/api/v1/auth/google/callback`
4. Copy the generated **Client ID** and **Client Secret**.

## 2. Configure Environment Variables

Add the credentials to **all 3** local `.env` files (never commit `.env` to Git):

- `d:\TrendingLinev1\.env`
- `d:\TrendingLinev1\apps\api\.env`
- `d:\TrendingLinev1\packages\database\.env`

```env
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_CALLBACK_URL=http://localhost:4000/api/v1/auth/google/callback
```

> **Note:** Always access your local site at `http://localhost:3000` (not `http://127.0.0.1:3000`) so `HttpOnly` OAuth state, refresh, and CSRF cookies match `WEB_URL` and `GOOGLE_CALLBACK_URL`.

## 3. Restart & Verify

1. Restart the API server (`pnpm dev:api`) and Web server (`pnpm dev:web` or `pnpm --filter @trendinglines/web run start`).
2. Check readiness:
   - `GET http://localhost:4000/api/v1/auth/providers` should return `"googleEnabled": true`.
3. Open `http://localhost:3000/login` or `http://localhost:3000/register`, click **Continue with Google**, authorize the test account, and verify you land on `/account` with **Google Sign-In: Connected** shown in the **Profile & Security** tab.
