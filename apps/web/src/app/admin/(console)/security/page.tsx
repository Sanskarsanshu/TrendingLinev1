"use client";

import * as React from "react";
import { Check, Copy, Mail, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { BlockButton } from "@/components/ui/app-dashboard-shell-utils/app-block-kit";
import { useAdminConsole } from "@/components/admin/AdminConsoleContext";
import { apiClient, ApiClientError } from "@/lib/api-client";

export default function AdminSecurityMfaPage() {
  const { user, isAuthenticated, refreshSession } = useAuth();
  const { notify } = useAdminConsole();

  const [emailMfaEnabled, setEmailMfaEnabled] = React.useState(
    Boolean(user?.mfaEnabled),
  );
  const [togglingEmailMfa, setTogglingEmailMfa] = React.useState(false);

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

  React.useEffect(() => {
    if (user?.mfaEnabled !== undefined) {
      setEmailMfaEnabled(Boolean(user.mfaEnabled));
    }
  }, [user?.mfaEnabled]);

  const handleToggleEmailMfa = async () => {
    const next = !emailMfaEnabled;
    if (!isAuthenticated) {
      setEmailMfaEnabled(next);
      notify(
        next
          ? "Email OTP MFA enabled (preview mode)"
          : "Email OTP MFA disabled — password-only login active (preview mode)",
      );
      return;
    }

    setTogglingEmailMfa(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.auth.toggleEmailOtpMfa(next);
      setEmailMfaEnabled(res.mfaEnabled);
      await refreshSession();
      notify(
        res.mfaEnabled
          ? "Email OTP MFA enabled for Super Admin login"
          : "Email OTP MFA disabled — login uses email and password only",
      );
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : "Failed to update Email OTP MFA setting.";
      setErrorMsg(msg);
      notify(msg);
    } finally {
      setTogglingEmailMfa(false);
    }
  };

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
            Super Admin signs in with email and password; enable Email OTP MFA
            below to require a 6-digit emailed verification OTP on every login.
          </p>
        </div>

        <span
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium"
          style={{
            background: emailMfaEnabled
              ? "var(--blk-success-soft)"
              : "var(--blk-warning-soft)",
            color: emailMfaEnabled
              ? "var(--blk-success)"
              : "var(--blk-warning)",
          }}
        >
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full"
            style={{
              background: emailMfaEnabled
                ? "var(--blk-success)"
                : "var(--blk-warning)",
            }}
          />
          {emailMfaEnabled ? "MFA Enabled (Email OTP)" : "MFA Off (Password Only)"}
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

      {/* Email Login OTP MFA Card */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] p-5 shadow-[var(--bjork-shadow-surface)]">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <Mail
              className="size-4 text-[color:var(--blk-accent-ink)]"
              aria-hidden="true"
            />
            <h2 className="text-[14px] font-semibold">
              Email Login OTP Verification
            </h2>
          </div>
          <p className="text-[12.5px] leading-relaxed text-[color:var(--bjork-text-muted)]">
            {emailMfaEnabled
              ? `ON: After verifying email & password at /admin/login, a 6-digit single-use OTP is sent to ${user?.email ?? "your Admin email"}.`
              : "OFF: Super Admin signs in at /admin/login with email and password only (no OTP step)."}
          </p>
        </div>

        <BlockButton
          variant={emailMfaEnabled ? "destructive" : "primary"}
          loading={togglingEmailMfa}
          onClick={() => void handleToggleEmailMfa()}
        >
          {emailMfaEnabled ? "Disable Email OTP MFA" : "Enable Email OTP MFA"}
        </BlockButton>
      </section>

      <div className="grid gap-4 @5xl/main:grid-cols-2">
        <section className="space-y-5 rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] p-5 shadow-[var(--bjork-shadow-surface)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[14px] font-semibold">
                1. Optional Authenticator App (TOTP)
              </h2>
              <p className="mt-1 text-[12px] text-[color:var(--bjork-text-muted)]">
                Generates an authenticator app secret and rotates single-use
                offline recovery codes.
              </p>
            </div>
            <BlockButton
              variant="secondary"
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
              Enter the live 6-digit code from your authenticator app to confirm
              TOTP backup codes alongside Email OTP.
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
                Verify &amp; Activate TOTP
              </BlockButton>
            </div>
          </div>

          <div className="rounded-[12px] border border-[color:var(--bjork-border)] bg-[var(--bjork-panel)] p-3.5 text-[12px] text-[color:var(--bjork-text-muted)]">
            Single Super Admin Policy: Database constraint permits exactly one
            privileged <code className="font-mono">SUPER_ADMIN</code> row. All
            MFA toggles and logins are appended to the immutable audit ledger.
          </div>
        </form>
      </div>
    </>
  );
}
