"use client";

import * as React from "react";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { Button } from "@/components/ui/Button";
import { apiClient, ApiClientError } from "@/lib/api-client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setNotice(null);

    try {
      const res = await apiClient.auth.forgotPassword(email.trim());
      setNotice(res.message);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Unable to queue reset request. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 shadow-xl space-y-6">
        <BrandLogo href="/" size="sm" />

        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
            <h1 className="text-xl font-bold text-[var(--text-primary)]">
              Reset your password
            </h1>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Enter your account email and we will send a single-use password reset link if an eligible account exists.
          </p>
        </div>

        {notice && (
          <div
            role="status"
            className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
          >
            {notice}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg border border-red-300 bg-red-50 px-3 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="forgot-email"
              className="block text-xs font-semibold text-[var(--text-primary)]"
            >
              Email address
            </label>
            <input
              id="forgot-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="reader@example.com"
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </div>

          <Button type="submit" className="w-full" loading={submitting}>
            Send Reset Link
          </Button>
        </form>

        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <Link href="/login" className="font-semibold text-[var(--brand-primary)] hover:underline">
            Back to Sign In
          </Link>
          <Link href="/" className="hover:underline">
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
