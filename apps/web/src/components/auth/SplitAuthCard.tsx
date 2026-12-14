"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  KeyRound,
  Mail,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { API_BASE_URL, ApiClientError, apiClient } from "@/lib/api-client";

interface SplitAuthCardProps {
  portal: "reader" | "editor" | "admin";
  mode?: "login" | "register";
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06L5.84 9.9C6.71 7.31 9.14 5.38 12 5.38Z"
      />
    </svg>
  );
}

const PORTAL_META = {
  reader: {
    badge: "Reader Portal",
    headline: "Independent journalism, tailored to what you follow.",
    subcopy:
      "Follow categories and creators, bookmark deep dives, and join verified article discussions.",
    targetHref: "/account",
  },
  editor: {
    badge: "Editor Editorial Studio",
    headline: "Write, verify, and publish within your editorial scope.",
    subcopy:
      "Access is provisioned directly by the Super Admin with assigned categories and granular editorial permissions.",
    targetHref: "/editor/dashboard",
  },
  admin: {
    badge: "Single Super Admin Console",
    headline: "Central platform governance, moderation, and analytics.",
    subcopy:
      "Sign in with email and password. When Email OTP MFA is enabled in Console Security, a 6-digit verification code is dispatched to your email.",
    targetHref: "/admin/dashboard",
  },
} as const;

function resolveSafeNextPath(
  portal: "reader" | "editor" | "admin",
  rawNext: string | null,
  fallback: string,
): string {
  if (!rawNext) return fallback;
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }

  const pathnameOnly = trimmed.split("?")[0]?.split("#")[0] ?? trimmed;
  if (portal === "admin") {
    if (pathnameOnly.startsWith("/admin/") && pathnameOnly !== "/admin/login") {
      return trimmed;
    }
    return fallback;
  }
  if (portal === "editor") {
    if (
      pathnameOnly.startsWith("/editor/") &&
      pathnameOnly !== "/editor/login" &&
      pathnameOnly !== "/editor/accept-invite"
    ) {
      return trimmed;
    }
    return fallback;
  }

  if (!pathnameOnly.startsWith("/admin") && !pathnameOnly.startsWith("/editor")) {
    return trimmed;
  }
  return fallback;
}

const OAUTH_ERROR_MESSAGES = {
  OAUTH_NOT_CONFIGURED:
    "Google Sign-In is not configured on this server yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env to enable it, or use email and password below.",
  access_denied: "Google Sign-In was canceled before completion.",
  OAUTH_STATE_INVALID:
    "Your Google Sign-In session expired or failed security verification. Please try again.",
  OAUTH_STAFF_PORTAL_REQUIRED:
    "Staff accounts cannot sign in via Reader Google OAuth. Please sign in through the Staff Portal (/portal).",
  EMAIL_RESTRICTED:
    "This email address is restricted from accessing the platform.",
  ACCOUNT_NOT_ACTIVE:
    "This account is suspended, banned, or inactive.",
  OAUTH_EMAIL_UNVERIFIED:
    "Your Google account must have a verified email address.",
  OAUTH_EXCHANGE_FAILED:
    "Could not verify the authorization code with Google. Please try again.",
  OAUTH_TOKEN_MISSING:
    "Google did not return an access token. Please try again.",
  OAUTH_USERINFO_FAILED:
    "Could not retrieve your verified Google profile. Please try again.",
  OAUTH_CALLBACK_MISSING:
    "Google Sign-In response was incomplete. Please try again.",
} as const;

export function SplitAuthCard({ portal, mode = "login" }: SplitAuthCardProps) {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, login, register, logout } = useAuth();
  const [nextPath, setNextPath] = React.useState<string | null>(null);
  const [googleEnabled, setGoogleEnabled] = React.useState<boolean | null>(null);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [mfaCode, setMfaCode] = React.useState("");
  const [requiresMfa, setRequiresMfa] = React.useState(false);
  const [maskedEmail, setMaskedEmail] = React.useState<string | null>(null);
  const [resendingOtp, setResendingOtp] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const meta = PORTAL_META[portal];
  const isRegister = portal === "reader" && mode === "register";

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const rawNext = params.get("next");
    if (rawNext) {
      setNextPath(rawNext);
    }
    const oauthErr = params.get("oauthError");
    if (oauthErr) {
      const known =
        OAUTH_ERROR_MESSAGES[oauthErr as keyof typeof OAUTH_ERROR_MESSAGES];
      setErrorMsg(
        known ??
          "Could not complete Google Sign-In. Please try again or sign in with email and password.",
      );
    }
  }, []);

  React.useEffect(() => {
    if (portal !== "reader") return;
    let cancelled = false;
    apiClient.auth
      .providers()
      .then((res) => {
        if (!cancelled) {
          setGoogleEnabled(res.googleEnabled);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setGoogleEnabled(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [portal]);

  React.useEffect(() => {
    if (isLoading || !isAuthenticated || !user) return;
    if (portal === "reader" && user.role === "READER") {
      router.replace(resolveSafeNextPath("reader", nextPath, "/account"));
      return;
    }
    if (portal === "admin" && user.role === "SUPER_ADMIN") {
      router.replace(resolveSafeNextPath("admin", nextPath, "/admin/dashboard"));
      return;
    }
    if (
      portal === "editor" &&
      (user.role === "EDITOR" || user.role === "SUPER_ADMIN")
    ) {
      router.replace(
        resolveSafeNextPath("editor", nextPath, "/editor/dashboard"),
      );
    }
  }, [isLoading, isAuthenticated, user, portal, nextPath, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      if (isRegister) {
        await register({ name, email, password });
        setSuccessMsg(
          "Account created. Please check your inbox to verify your email before signing in.",
        );
        return;
      }

      const res = await login({
        email,
        password,
        ...(requiresMfa && mfaCode.trim() ? { mfaCode: mfaCode.trim() } : {}),
      });

      if (res.requiresMfa) {
        setRequiresMfa(true);
        setMaskedEmail(res.maskedEmail ?? email);
        setSuccessMsg(
          res.message ??
            `A 6-digit verification OTP has been sent to ${res.maskedEmail ?? email}.`,
        );
        return;
      }

      if (res.user) {
        if (portal === "admin" && res.user.role !== "SUPER_ADMIN") {
          await logout();
          setErrorMsg("This portal is restricted to the Super Admin account.");
          return;
        }
        if (
          portal === "editor" &&
          res.user.role !== "EDITOR" &&
          res.user.role !== "SUPER_ADMIN"
        ) {
          await logout();
          setErrorMsg("Your account does not have Editor Studio access.");
          return;
        }
      }

      router.replace(resolveSafeNextPath(portal, nextPath, meta.targetHref));
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === "MFA_CODE_REQUIRED") {
          setRequiresMfa(true);
          setMaskedEmail(email);
        }
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Authentication failed. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setResendingOtp(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.auth.login({ email, password });
      setSuccessMsg(
        res.message ?? `New 6-digit OTP sent to ${maskedEmail ?? email}.`,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : "Could not resend OTP.",
      );
    } finally {
      setResendingOtp(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] px-4 py-10 flex items-center justify-center">
      <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl grid md:grid-cols-2">
        {/* Branded Left Panel */}
        <div className="relative hidden md:flex flex-col justify-between bg-gradient-to-br from-[#0b192c] via-[#132e57] to-[#175a67] p-10 text-white overflow-hidden">
          <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
          <div className="relative">
            <BrandLogo href={portal === "reader" ? "/" : "/portal"} surface="dark" size="md" />
            <div className="mt-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide text-white/95">
                {portal === "admin" ? (
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                ) : portal === "editor" ? (
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {meta.badge}
              </span>
            </div>
          </div>

          <div className="relative mt-auto space-y-4">
            <h1 className="font-serif text-2xl font-semibold leading-snug tracking-tight">
              {meta.headline}
            </h1>
            <p className="text-sm leading-relaxed text-white/80">
              {meta.subcopy}
            </p>
            <div className="pt-2 flex items-center gap-3 text-xs text-white/75">
              <div className="flex -space-x-2">
                {["TS", "MN", "AK"].map((init) => (
                  <span
                    key={init}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/20 text-[10px] font-bold ring-2 ring-[#132e57]"
                  >
                    {init}
                  </span>
                ))}
              </div>
              <span>Verified editorial &amp; reader ecosystem</span>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="flex flex-col justify-center gap-5 p-7 sm:p-10">
          <div className="flex items-center justify-between gap-2 md:hidden">
            <BrandLogo href={portal === "reader" ? "/" : "/portal"} size="sm" />
          </div>

          {portal !== "reader" && (
            <Link
              href="/portal"
              className="inline-flex items-center gap-1.5 self-start text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Staff Portal
            </Link>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                {isRegister
                  ? "Create your reader account"
                  : portal === "admin"
                    ? requiresMfa
                      ? "Verify Email OTP"
                      : "Super Admin Sign In"
                    : portal === "editor"
                      ? "Editor Studio Sign In"
                      : "Welcome back"}
              </h2>
              {portal !== "reader" && (
                <Badge tone={portal === "admin" ? "crimson" : "teal"}>
                  {portal === "admin"
                    ? requiresMfa
                      ? "Email OTP Required"
                      : "Email + Optional OTP"
                    : "Admin-Provisioned"}
                </Badge>
              )}
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {isRegister
                ? "Follow categories, creators, and receive deduplicated alerts."
                : portal === "reader"
                  ? "Sign in to access your personalized feed and bookmarks."
                  : portal === "editor"
                    ? "Sign in using the email and password issued to you by the Super Admin."
                    : requiresMfa
                      ? `Enter the 6-digit security code dispatched to ${maskedEmail ?? email}.`
                      : "Enter your Super Admin email and password. If Email MFA is enabled, you will receive an OTP on email."}
            </p>
          </div>

          {portal === "reader" && (
            <>
              {googleEnabled === false ? (
                <div className="space-y-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => setErrorMsg(OAUTH_ERROR_MESSAGES.OAUTH_NOT_CONFIGURED)}
                  >
                    <GoogleIcon />
                    Continue with Google
                  </Button>
                  <p className="text-[11px] text-[var(--text-muted)] text-center">
                    Add <code>GOOGLE_CLIENT_ID</code> &amp; <code>GOOGLE_CLIENT_SECRET</code> in <code>.env</code> to activate Google Sign-In.
                  </p>
                </div>
              ) : (
                <a
                  href={`${API_BASE_URL}/auth/google${
                    nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""
                  }`}
                  className="block w-full"
                >
                  <Button type="button" variant="outline" className="w-full">
                    <GoogleIcon />
                    Continue with Google
                  </Button>
                </a>
              )}

              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-[var(--border-subtle)]" />
                <span className="text-[11px] font-medium uppercase text-[var(--text-muted)]">
                  or
                </span>
                <span className="h-px flex-1 bg-[var(--border-subtle)]" />
              </div>
            </>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              <Mail
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Rahul Sharma"
                  autoComplete="name"
                  className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-2 focus:outline-[var(--brand-primary)]"
                />
              </div>
            )}

            {!requiresMfa && (
              <>
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      portal === "admin"
                        ? "Sanskriti81029@gmail.com"
                        : portal === "editor"
                          ? "editor@trendinglines.com"
                          : "reader@example.com"
                    }
                    autoComplete="email"
                    className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-2 focus:outline-[var(--brand-primary)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-semibold text-[var(--text-primary)]"
                    >
                      Password
                    </label>
                    <Link
                      href="/forgot-password"
                      className="text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    autoComplete={
                      isRegister ? "new-password" : "current-password"
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-2 focus:outline-[var(--brand-primary)]"
                  />
                </div>
              </>
            )}

            {requiresMfa && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-mfa"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    6-Digit Email Verification OTP (or Recovery Code)
                  </label>
                  <input
                    id="auth-mfa"
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    required
                    autoFocus
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder="000000"
                    className="h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 font-mono text-base sm:text-sm tracking-[0.25em] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-2 focus:outline-[var(--brand-primary)]"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    disabled={resendingOtp}
                    onClick={() => void handleResendOtp()}
                    className="font-semibold text-[var(--brand-primary)] hover:underline disabled:opacity-50"
                  >
                    {resendingOtp ? "Sending new OTP..." : "Resend Email OTP"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRequiresMfa(false);
                      setMfaCode("");
                      setSuccessMsg(null);
                      setErrorMsg(null);
                    }}
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    Back to password
                  </button>
                </div>
              </div>
            )}

            <Button
              type="submit"
              variant={portal === "admin" ? "crimson" : "primary"}
              className="w-full"
              loading={submitting}
            >
              {isRegister
                ? "Create Reader Account"
                : portal === "admin"
                  ? requiresMfa
                    ? "Verify OTP & Enter Console"
                    : "Sign In to Admin Console"
                  : portal === "editor"
                    ? "Enter Editor Studio"
                    : "Sign In"}
            </Button>
          </form>

          {portal === "reader" ? (
            <p className="text-center text-xs text-[var(--text-secondary)]">
              {isRegister ? (
                <>
                  Already have an account?{" "}
                  <Link
                    href="/login"
                    className="font-semibold text-[var(--brand-primary)] hover:underline"
                  >
                    Sign in
                  </Link>
                </>
              ) : (
                <>
                  New to TrendingLines?{" "}
                  <Link
                    href="/register"
                    className="font-semibold text-[var(--brand-primary)] hover:underline"
                  >
                    Create a free reader account
                  </Link>
                </>
              )}
            </p>
          ) : (
            <p className="text-center text-[11px] text-[var(--text-muted)]">
              {portal === "editor" ? (
                <>
                  Are you the Super Admin?{" "}
                  <Link
                    href="/admin/login"
                    className="font-semibold hover:underline"
                  >
                    Switch to Admin Login
                  </Link>
                </>
              ) : (
                <>
                  Are you a scoped Editor?{" "}
                  <Link
                    href="/editor/login"
                    className="font-semibold hover:underline"
                  >
                    Switch to Editor Login
                  </Link>
                </>
              )}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
