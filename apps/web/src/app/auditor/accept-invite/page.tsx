"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { KeyRound } from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { apiClient, ApiClientError } from "@/lib/api-client";

function AcceptAuditorInviteInner() {
  const searchParams = useSearchParams();
  const [token, setToken] = React.useState(searchParams.get("token") ?? "");
  const [name, setName] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [activated, setActivated] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (password.length < 12) {
      setErrorMsg("Password must be at least 12 characters long.");
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.auth.acceptAuditorInvite({
        token: token.trim(),
        password,
        ...(name.trim() ? { name: name.trim() } : {}),
      });
      setActivated(true);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Invitation token is invalid or expired.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 shadow-xl space-y-6">
        <div className="flex items-center justify-between">
          <BrandLogo href="/" size="sm" />
          <Badge tone="teal">Auditor Invite</Badge>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[var(--brand-teal)]" aria-hidden="true" />
            <h1 className="text-xl font-bold text-[var(--text-primary)]">
              Activate Auditor Studio Account
            </h1>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Accept your Super-Admin-provisioned editorial invitation by setting a strong password.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg border border-red-300 bg-red-50 px-3 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
          >
            {errorMsg}
          </div>
        )}

        {activated ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-3 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200">
              Auditor account activated! Sign in via the Auditor Studio portal.
            </div>
            <Link href="/auditor/login" className="block">
              <Button variant="teal" className="w-full">
                Enter Auditor Login
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {!searchParams.get("token") && (
              <div className="space-y-1">
                <label
                  htmlFor="invite-token"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Invitation token
                </label>
                <input
                  id="invite-token"
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
                />
              </div>
            )}

            <div className="space-y-1">
              <label
                htmlFor="invite-name"
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                Display name (optional override)
              </label>
              <input
                id="invite-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tech by Sanskar"
                className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="invite-password"
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                Set strong password (12+ chars)
              </label>
              <input
                id="invite-password"
                type="password"
                required
                minLength={12}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
              />
            </div>

            <Button type="submit" variant="teal" className="w-full" loading={submitting}>
              Activate Auditor Account
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function AcceptAuditorInvitePage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--text-muted)]">
          Loading invitation...
        </div>
      }
    >
      <AcceptAuditorInviteInner />
    </React.Suspense>
  );
}
