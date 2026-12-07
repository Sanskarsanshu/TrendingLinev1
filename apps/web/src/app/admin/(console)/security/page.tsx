"use client";

import * as React from "react";
import { Check, Copy, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { BlockButton } from "@/components/ui/app-dashboard-shell-utils/app-block-kit";
import { useAdminConsole } from "@/components/admin/AdminConsoleContext";
import { apiClient, ApiClientError } from "@/lib/api-client";

export default function AdminSecurityMfaPage() {
  const { user, refreshSession } = useAuth();
  const { notify } = useAdminConsole();

  const [setupData, setSetupData] = React.useState<{
    otpauthUri: string;
    manualKey: string;
    recoveryCodes: string[];
  } | null>(null);
  const [code, setCode] = React.useState("");
  const [loadingSetup, setLoadingSetup] = React.useState(false);
  const [verifying, setVerifying] = React.useState(false);
  const [copiedSecret, setCopiedSecret] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleInitialize = async () => {
    setLoadingSetup(true);
    setErrorMsg(null);
    try {
      const data = await apiClient.auth.setupMfa();
      setSetupData(data);
      notify("TOTP authenticator secret initialized");
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : "Sign in as Super Admin to initialize TOTP MFA.";
      setErrorMsg(msg);
      notify(msg);
    } finally {
      setLoadingSetup(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    setErrorMsg(null);
    try {
      await apiClient.auth.verifyMfa(code.trim());
      setCode("");
      await refreshSession();
      notify("TOTP MFA verified and enabled for Super Admin");
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : "Invalid 6-digit authenticator code.";
      setErrorMsg(msg);
      notify(msg);
    } finally {
      setVerifying(false);
    }
  };

  const handleCopyKey = () => {
    if (!setupData) return;
    navigator.clipboard?.writeText(setupData.manualKey).catch(() => undefined);
    setCopiedSecret(true);
    notify("Copied Base32 setup secret");
    window.setTimeout(() => setCopiedSecret(false), 1800);
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-bjork-display text-[24px] font-bold italic leading-none tracking-[-0.02em] @3xl:text-[28px]">
            MFA &amp; Security
          </h1>
          <p className="mt-2 text-[13px] text-[color:var(--bjork-text-muted)]">
            RFC 6238 6-digit TOTP authenticator enrollment encrypted at rest
            with AES-256-GCM.
          </p>
        </div>

        <span
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium"
          style={{
            background: user?.mfaEnabled
              ? "var(--blk-success-soft)"
              : "var(--blk-warning-soft)",
            color: user?.mfaEnabled
              ? "var(--blk-success)"
              : "var(--blk-warning)",
          }}
        >
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full"
            style={{
              background: user?.mfaEnabled
                ? "var(--blk-success)"
                : "var(--blk-warning)",
            }}
          />
          {user?.mfaEnabled ? "MFA Enabled" : "Enrollment Recommended"}
        </span>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-[12px] border border-[color:var(--blk-error)]/30 bg-[var(--blk-error-soft)] px-4 py-3 text-[13px] font-medium text-[color:var(--blk-error)]"
        >
          {errorMsg}
        </div>
      )}

      <div className="grid gap-4 @5xl/main:grid-cols-2">
        <section className="space-y-5 rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] p-5 shadow-[var(--bjork-shadow-surface)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[14px] font-semibold">
                1. Generate Authenticator Secret
              </h2>
              <p className="mt-1 text-[12px] text-[color:var(--bjork-text-muted)]">
                Generates a new TOTP secret and rotates single-use offline
                recovery codes.
              </p>
            </div>
            <BlockButton
              variant="primary"
              loading={loadingSetup}
              onClick={() => void handleInitialize()}
            >
              {setupData ? "Rotate TOTP Secret" : "Initialize TOTP MFA"}
            </BlockButton>
          </div>

          {setupData && (
            <div className="space-y-4 border-t border-[color:var(--bjork-border)] pt-4">
              <div className="space-y-1.5">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                  Manual Setup Key (Base32)
                </p>
                <div className="flex items-center gap-2 rounded-[10px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field-inset)] px-3 py-2 shadow-[var(--bjork-shadow-inset)]">
                  <code className="flex-1 truncate font-mono text-[12px]">
                    {setupData.manualKey}
                  </code>
                  <BlockButton
                    size="sm"
                    variant="secondary"
                    onClick={handleCopyKey}
                  >
                    {copiedSecret ? (
                      <Check aria-hidden="true" />
                    ) : (
                      <Copy aria-hidden="true" />
                    )}
                    {copiedSecret ? "Copied" : "Copy"}
                  </BlockButton>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                  Provisioning URI (otpauth)
                </p>
                <textarea
                  readOnly
                  rows={3}
                  aria-label="otpauth provisioning URI"
                  value={setupData.otpauthUri}
                  className="w-full rounded-[10px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field-inset)] p-3 font-mono text-[11px] text-[color:var(--bjork-text-medium)] shadow-[var(--bjork-shadow-inset)] outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                  One-Time Recovery Codes (Store Offline)
                </p>
                <div className="grid grid-cols-2 gap-2 rounded-[10px] border border-[color:var(--bjork-border)] bg-[var(--bjork-panel)] p-3">
                  {setupData.recoveryCodes.map((rc) => (
                    <code
                      key={rc}
                      className="rounded-[6px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] px-2 py-1 text-center font-mono text-[11.5px]"
                    >
                      {rc}
                    </code>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        <form
          onSubmit={(e) => void handleVerify(e)}
          className="flex flex-col justify-between space-y-5 rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] p-5 shadow-[var(--bjork-shadow-surface)]"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className="size-4 text-[color:var(--blk-accent-ink)]"
                aria-hidden="true"
              />
              <h2 className="text-[14px] font-semibold">
                2. Verify 6-Digit Authenticator Code
              </h2>
            </div>

            <p className="text-[12.5px] leading-relaxed text-[color:var(--bjork-text-muted)]">
              Enter the live 6-digit code generated by your authenticator app to
              activate mandatory TOTP enforcement on future Super Admin logins.
            </p>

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
                className="h-10 w-full max-w-xs rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] px-4 font-mono text-base tracking-[0.25em] shadow-[var(--bjork-shadow-soft)] outline-none focus-visible:border-[color:var(--bjork-accent)] focus-visible:ring-[3px] focus-visible:ring-[color:var(--bjork-accent-soft)]"
              />
              <BlockButton
                type="submit"
                variant="primary"
                loading={verifying}
              >
                Verify &amp; Activate MFA
              </BlockButton>
            </div>
          </div>

          <div className="rounded-[12px] border border-[color:var(--bjork-border)] bg-[var(--bjork-panel)] p-3.5 text-[12px] text-[color:var(--bjork-text-muted)]">
            Single Super Admin Policy: Database constraint permits exactly one
            privileged <code className="font-mono">SUPER_ADMIN</code> row. All
            MFA verifications are appended to the immutable security audit
            ledger.
          </div>
        </form>
      </div>
    </>
  );
}
