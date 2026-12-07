"use client";

import * as React from "react";
import { Check, Copy, KeyRound, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { apiClient, ApiClientError } from "@/lib/api-client";

export default function AdminSecurityMfaPage() {
  const { user, refreshSession } = useAuth();
  const [setupData, setSetupData] = React.useState<{
    otpauthUri: string;
    manualKey: string;
    recoveryCodes: string[];
  } | null>(null);
  const [code, setCode] = React.useState("");
  const [loadingSetup, setLoadingSetup] = React.useState(false);
  const [verifying, setVerifying] = React.useState(false);
  const [copiedSecret, setCopiedSecret] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleInitialize = async () => {
    setLoadingSetup(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const data = await apiClient.auth.setupMfa();
      setSetupData(data);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Sign in as Super Admin to initialize TOTP MFA.",
      );
    } finally {
      setLoadingSetup(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await apiClient.auth.verifyMfa(code.trim());
      setNotice("TOTP MFA verified and enabled for the Super Admin account.");
      setCode("");
      await refreshSession();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Invalid 6-digit authenticator code.",
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleCopyKey = () => {
    if (!setupData) return;
    navigator.clipboard?.writeText(setupData.manualKey).catch(() => undefined);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 1800);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <KeyRound className="h-6 w-6 text-[var(--brand-crimson)]" aria-hidden="true" />
          <div>
            <h1 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
              Super Admin TOTP MFA &amp; Recovery Codes
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              RFC 6238 6-digit authenticator enrollment encrypted at rest with AES-256-GCM.
            </p>
          </div>
        </div>
        <Badge tone={user?.mfaEnabled ? "success" : "warning"}>
          {user?.mfaEnabled ? "MFA Enabled" : "Enrollment Recommended"}
        </Badge>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200"
        >
          {notice}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-800 dark:text-red-200"
        >
          {errorMsg}
        </div>
      )}

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              1. Generate Authenticator Secret
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Generating a new secret invalidates prior unverified TOTP setup and rotates one-time recovery codes.
            </p>
          </div>
          <Button
            variant="crimson"
            loading={loadingSetup}
            onClick={() => void handleInitialize()}
          >
            {setupData ? "Rotate TOTP Secret" : "Initialize TOTP MFA"}
          </Button>
        </div>

        {setupData && (
          <div className="grid gap-6 border-t border-[var(--border-subtle)] pt-5 md:grid-cols-2">
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Manual Setup Key (Base32)
              </p>
              <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5">
                <code className="flex-1 truncate font-mono text-xs text-[var(--text-primary)]">
                  {setupData.manualKey}
                </code>
                <button
                  type="button"
                  onClick={handleCopyKey}
                  aria-label="Copy Base32 secret"
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2 py-1 text-xs font-semibold hover:bg-[var(--bg-surface-muted)]"
                >
                  {copiedSecret ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedSecret ? "Copied" : "Copy"}
                </button>
              </div>

              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] pt-2">
                Provisioning URI (otpauth)
              </p>
              <textarea
                readOnly
                rows={3}
                aria-label="otpauth provisioning URI"
                value={setupData.otpauthUri}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-[11px] text-[var(--text-secondary)]"
              />
            </div>

            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                One-Time Recovery Codes (Store Offline)
              </p>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                {setupData.recoveryCodes.map((rc) => (
                  <code
                    key={rc}
                    className="rounded bg-[var(--bg-surface-muted)] px-2 py-1 text-center font-mono text-xs text-[var(--text-primary)]"
                  >
                    {rc}
                  </code>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={handleVerify}
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            2. Verify 6-Digit Authenticator Code
          </h2>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            required
            aria-label="6-digit TOTP code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="000000"
            className="h-11 w-full max-w-xs rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 font-mono text-base tracking-[0.25em]"
          />
          <Button type="submit" loading={verifying}>
            Verify &amp; Activate MFA
          </Button>
        </div>
      </form>
    </div>
  );
}
