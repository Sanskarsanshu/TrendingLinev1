"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, MailCheck, XCircle } from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { Button } from "@/components/ui/Button";
import { apiClient, ApiClientError } from "@/lib/api-client";

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [status, setStatus] = React.useState<
    "idle" | "verifying" | "verified" | "error"
  >(token ? "verifying" : "idle");
  const [message, setMessage] = React.useState<string>(
    token
      ? "Verifying your email address..."
      : "Open the verification link from your email, or paste your verification token below.",
  );
  const [manualToken, setManualToken] = React.useState("");

  const runVerify = React.useCallback(async (tok: string) => {
    setStatus("verifying");
    setMessage("Verifying your email address...");
    try {
      await apiClient.auth.verifyEmail(tok);
      setStatus("verified");
      setMessage(
        "Your email is verified and your Reader account is now active.",
      );
    } catch (err) {
      setStatus("error");
      setMessage(
        err instanceof ApiClientError
          ? err.message
          : "Verification token is invalid or expired.",
      );
    }
  }, []);

  React.useEffect(() => {
    if (token) {
      void runVerify(token);
    }
  }, [token, runVerify]);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 shadow-xl space-y-6">
        <BrandLogo href="/" size="sm" />

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            {status === "verified" ? (
              <CheckCircle2 className="h-6 w-6 text-emerald-600" aria-hidden="true" />
            ) : status === "error" ? (
              <XCircle className="h-6 w-6 text-[var(--status-danger)]" aria-hidden="true" />
            ) : (
              <MailCheck className="h-6 w-6 text-[var(--brand-primary)]" aria-hidden="true" />
            )}
            <h1 className="text-xl font-bold text-[var(--text-primary)]">
              Email Verification
            </h1>
          </div>
          <p className="text-sm text-[var(--text-secondary)]">{message}</p>
        </div>

        {!token && status !== "verified" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (manualToken.trim()) void runVerify(manualToken.trim());
            }}
            className="space-y-3"
          >
            <input
              type="text"
              required
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              placeholder="Paste verification token"
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
            <Button type="submit" className="w-full" loading={status === "verifying"}>
              Verify Email Token
            </Button>
          </form>
        )}

        <div className="flex items-center justify-between pt-2 text-xs">
          <Link
            href="/login"
            className="font-semibold text-[var(--brand-primary)] hover:underline"
          >
            Proceed to Sign In →
          </Link>
          <Link href="/" className="text-[var(--text-muted)] hover:underline">
            Homepage
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--text-muted)]">
          Loading verification...
        </div>
      }
    >
      <VerifyEmailInner />
    </React.Suspense>
  );
}
