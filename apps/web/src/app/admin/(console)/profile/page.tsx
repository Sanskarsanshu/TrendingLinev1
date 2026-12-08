"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Laptop,
  LogOut,
  Mail,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { AvatarCropUpload } from "@/components/shared/AvatarCropUpload";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  BlockButton,
  IconButton,
} from "@/components/ui/app-dashboard-shell-utils/app-block-kit";
import { useAdminConsole } from "@/components/admin/AdminConsoleContext";
import { apiClient, ApiClientError } from "@/lib/api-client";

interface SessionItem {
  id: string;
  ipHash: string | null;
  userAgent: string | null;
  lastSeenAt: string;
  createdAt: string;
  expiresAt: string;
}

const PREVIEW_ADMIN_SESSIONS: SessionItem[] = [
  {
    id: "sess-adm-1",
    ipHash: "sha256:admin-primary",
    userAgent: "Chrome · Windows 11 (Privileged MFA Session)",
    lastSeenAt: new Date().toISOString(),
    createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    expiresAt: new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
  },
  {
    id: "sess-adm-2",
    ipHash: "sha256:admin-backup",
    userAgent: "Firefox · Hardware Security Key Host",
    lastSeenAt: new Date(Date.now() - 28 * 3600 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 72 * 3600 * 1000).toISOString(),
    expiresAt: new Date(Date.now() + 4 * 86400 * 1000).toISOString(),
  },
];

export default function AdminProfilePage() {
  const { user, isAuthenticated, refreshSession } = useAuth();
  const { avatarUrl, setAvatarUrl, notify } = useAdminConsole();

  const [name, setName] = React.useState(user?.name ?? "Sanskriti");
  const [designation, setDesignation] = React.useState(
    user?.designation ?? "Platform Super Administrator",
  );
  const [bio, setBio] = React.useState(
    user?.bio ??
      "Sole privileged SUPER_ADMIN stewarding editorial scopes, reader trust, and platform security policies on TrendingLines.",
  );
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showCurrentPw, setShowCurrentPw] = React.useState(false);
  const [showNewPw, setShowNewPw] = React.useState(false);
  const [changingPassword, setChangingPassword] = React.useState(false);
  const [requestingReset, setRequestingReset] = React.useState(false);

  const [sessions, setSessions] = React.useState<SessionItem[]>(
    PREVIEW_ADMIN_SESSIONS,
  );

  const accountEmail = user?.email ?? "superadmin@trendinglines.com";

  React.useEffect(() => {
    if (!user) return;
    setName(user.name);
    if (user.designation !== undefined && user.designation !== null) {
      setDesignation(user.designation);
    }
    if (user.bio !== undefined && user.bio !== null) {
      setBio(user.bio);
    }
  }, [user]);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    apiClient.reader
      .listSessions()
      .then((list) => {
        if (list.length > 0) setSessions(list);
      })
      .catch(() => undefined);
  }, [isAuthenticated]);

  const strengthChecks = React.useMemo(
    () => [
      { label: "12+ characters", ok: newPassword.length >= 12 },
      {
        label: "Upper & lowercase",
        ok: /[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword),
      },
      { label: "Number", ok: /\d/.test(newPassword) },
      { label: "Symbol", ok: /[^A-Za-z0-9]/.test(newPassword) },
    ],
    [newPassword],
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      notify("Full name cannot be empty.");
      return;
    }

    if (!isAuthenticated) {
      notify("Super Admin profile updated (preview mode)");
      return;
    }

    setSavingProfile(true);
    try {
      await apiClient.reader.updateProfile({
        name: name.trim(),
        designation: designation.trim() || null,
        bio: bio.trim() || null,
      });
      await refreshSession();
      notify("Super Admin profile saved");
    } catch (err) {
      notify(
        err instanceof ApiClientError
          ? err.message
          : "Failed to save profile.",
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 12) {
      notify("New password must be at least 12 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      notify("New password confirmation does not match.");
      return;
    }

    if (!isAuthenticated) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notify("Password validated (sign in as Super Admin to persist)");
      return;
    }

    setChangingPassword(true);
    try {
      const res = await apiClient.auth.changePassword({
        currentPassword,
        newPassword,
      });
      await refreshSession();
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notify(
        res.revokedOtherSessions > 0
          ? `Password updated · revoked ${res.revokedOtherSessions} other sessions`
          : "Super Admin password updated",
      );
    } catch (err) {
      notify(
        err instanceof ApiClientError
          ? err.message
          : "Unable to update password.",
      );
    } finally {
      setChangingPassword(false);
    }
  };

  const handlePasswordResetEmail = async () => {
    if (!isAuthenticated) {
      notify(`Password reset request queued for ${accountEmail} (preview mode)`);
      return;
    }
    setRequestingReset(true);
    try {
      await apiClient.auth.forgotPassword(accountEmail);
      notify(`Password change request email queued for ${accountEmail}`);
    } catch (err) {
      notify(
        err instanceof ApiClientError
          ? err.message
          : "Failed to queue password reset email.",
      );
    } finally {
      setRequestingReset(false);
    }
  };

  const handleRevokeSession = async (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (isAuthenticated && !id.startsWith("sess-adm-")) {
      await apiClient.reader.revokeSession(id).catch(() => undefined);
    }
    notify("Privileged session revoked");
  };

  const handleRevokeAll = async () => {
    if (!isAuthenticated) {
      setSessions((prev) => prev.slice(0, 1));
      notify("Other sessions revoked (preview mode)");
      return;
    }
    await apiClient.auth.logoutAll().catch(() => undefined);
    notify("All sessions revoked — re-authenticate to continue");
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-bjork-display text-[24px] font-bold italic leading-none tracking-[-0.02em] @3xl:text-[28px]">
            Super Admin Profile
          </h1>
          <p className="mt-2 text-[13px] text-[color:var(--bjork-text-muted)]">
            Manage your cropped administrator portrait, console identity, password
            credentials, and active privileged sessions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[var(--bjork-accent-soft)] px-3 py-1 font-mono text-[11px] font-semibold text-[color:var(--blk-accent-ink)]">
            Single SUPER_ADMIN
          </span>
          <Link
            href="/admin/security"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-medium transition-opacity hover:opacity-85"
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
            {user?.mfaEnabled ? "MFA Active" : "Configure TOTP MFA"}
          </Link>
        </div>
      </div>

      {/* Avatar Upload & Circular Cropper */}
      <section className="rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] p-5 shadow-[var(--bjork-shadow-surface)]">
        <AvatarCropUpload
          variant="bjork"
          name={name || "Sanskriti"}
          avatarUrl={avatarUrl}
          onAvatarChange={setAvatarUrl}
          onNotify={notify}
          isAuthenticated={isAuthenticated}
          onUploadToServer={async (payload) => {
            const res = await apiClient.reader.uploadAvatar(payload);
            await refreshSession();
            return res.user.profileImageUrl ?? res.asset.publicUrl;
          }}
        />
      </section>

      <div className="grid gap-4 @5xl/main:grid-cols-2">
        {/* Administrator Identity Details */}
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="flex flex-col justify-between gap-4 rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] p-5 shadow-[var(--bjork-shadow-surface)]"
        >
          <div className="space-y-4">
            <div>
              <h2 className="text-[14px] font-semibold">
                Administrator Identity
              </h2>
              <p className="mt-0.5 text-[12px] text-[color:var(--bjork-text-muted)]">
                Displayed across governance logs, moderation case closures, and
                the console rail.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                  Full Name
                </span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-9 rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] px-3 text-[13px] shadow-[var(--bjork-shadow-soft)] outline-none focus-visible:border-[color:var(--bjork-accent)] focus-visible:ring-[3px] focus-visible:ring-[color:var(--bjork-accent-soft)]"
                />
              </label>

              <label className="grid gap-1.5">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                  Console Role Title
                </span>
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="h-9 rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] px-3 text-[13px] shadow-[var(--bjork-shadow-soft)] outline-none focus-visible:border-[color:var(--bjork-accent)] focus-visible:ring-[3px] focus-visible:ring-[color:var(--bjork-accent-soft)]"
                />
              </label>
            </div>

            <label className="grid gap-1.5">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                Root Account Email
              </span>
              <input
                type="email"
                readOnly
                value={accountEmail}
                className="h-9 rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-panel)] px-3 font-mono text-[12px] text-[color:var(--bjork-text-muted)] outline-none"
              />
            </label>

            <label className="grid gap-1.5">
              <span className="flex items-center justify-between">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                  Stewardship Note / Bio
                </span>
                <span className="font-mono text-[10.5px] text-[color:var(--bjork-text-soft)]">
                  {bio.length}/1000
                </span>
              </span>
              <textarea
                rows={4}
                maxLength={1000}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] p-3 text-[13px] leading-relaxed shadow-[var(--bjork-shadow-soft)] outline-none focus-visible:border-[color:var(--bjork-accent)] focus-visible:ring-[3px] focus-visible:ring-[color:var(--bjork-accent-soft)]"
              />
            </label>
          </div>

          <div className="flex justify-end border-t border-[color:var(--bjork-border)] pt-4">
            <BlockButton
              type="submit"
              variant="primary"
              loading={savingProfile}
            >
              <Save aria-hidden="true" />
              Save Profile
            </BlockButton>
          </div>
        </form>

        {/* Password Change & Reset Email Request */}
        <section className="flex flex-col justify-between gap-4 rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] p-5 shadow-[var(--bjork-shadow-surface)]">
          <form
            onSubmit={(e) => void handleChangePassword(e)}
            className="space-y-4"
          >
            <div>
              <h2 className="flex items-center gap-1.5 text-[14px] font-semibold">
                <KeyRound
                  className="size-4 text-[color:var(--blk-accent-ink)]"
                  aria-hidden="true"
                />
                Password &amp; Change Request
              </h2>
              <p className="mt-0.5 text-[12px] text-[color:var(--bjork-text-muted)]">
                Rotating your password invalidates other active sessions via an
                atomic audit transaction.
              </p>
            </div>

            <label className="grid gap-1.5">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                Current Password
              </span>
              <div className="relative">
                <input
                  type={showCurrentPw ? "text" : "password"}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="h-9 w-full rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] pl-3 pr-9 text-[13px] shadow-[var(--bjork-shadow-soft)] outline-none focus-visible:border-[color:var(--bjork-accent)]"
                />
                <button
                  type="button"
                  aria-label={
                    showCurrentPw
                      ? "Hide current password"
                      : "Show current password"
                  }
                  onClick={() => setShowCurrentPw((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[color:var(--bjork-text-muted)] hover:text-[color:var(--bjork-text)]"
                >
                  {showCurrentPw ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                  New Password
                </span>
                <div className="relative">
                  <input
                    type={showNewPw ? "text" : "password"}
                    required
                    minLength={12}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 12 chars"
                    className="h-9 w-full rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] pl-3 pr-9 text-[13px] shadow-[var(--bjork-shadow-soft)] outline-none focus-visible:border-[color:var(--bjork-accent)]"
                  />
                  <button
                    type="button"
                    aria-label={
                      showNewPw ? "Hide new password" : "Show new password"
                    }
                    onClick={() => setShowNewPw((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[color:var(--bjork-text-muted)] hover:text-[color:var(--bjork-text)]"
                  >
                    {showNewPw ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </label>

              <label className="grid gap-1.5">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                  Confirm New Password
                </span>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="h-9 rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] px-3 text-[13px] shadow-[var(--bjork-shadow-soft)] outline-none focus-visible:border-[color:var(--bjork-accent)]"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {strengthChecks.map((rule) => (
                <span
                  key={rule.label}
                  className="inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 font-mono text-[11px]"
                  style={{
                    background: rule.ok
                      ? "var(--blk-success-soft)"
                      : "var(--bjork-surface-active)",
                    color: rule.ok
                      ? "var(--blk-success)"
                      : "var(--bjork-text-muted)",
                  }}
                >
                  {rule.ok && <Check className="size-3" aria-hidden="true" />}
                  {rule.label}
                </span>
              ))}
            </div>

            <BlockButton
              type="submit"
              variant="primary"
              className="w-full"
              loading={changingPassword}
            >
              Update Password Now
            </BlockButton>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field-inset)] p-3.5 shadow-[var(--bjork-shadow-inset)]">
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium">
                Request Out-of-Band Password Reset
              </p>
              <p className="truncate text-[11.5px] text-[color:var(--bjork-text-muted)]">
                Dispatches a single-use token to {accountEmail}
              </p>
            </div>
            <BlockButton
              size="sm"
              variant="secondary"
              loading={requestingReset}
              onClick={() => void handlePasswordResetEmail()}
            >
              <Mail aria-hidden="true" />
              Send Reset Request
            </BlockButton>
          </div>
        </section>
      </div>

      {/* Active Privileged Sessions */}
      <section className="space-y-4 rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] p-5 shadow-[var(--bjork-shadow-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-1.5 text-[14px] font-semibold">
              <ShieldCheck
                className="size-4 text-[color:var(--blk-accent-ink)]"
                aria-hidden="true"
              />
              Privileged Console Sessions
            </h2>
            <p className="mt-0.5 text-[12px] text-[color:var(--bjork-text-muted)]">
              Review active MFA-verified refresh token families or revoke access
              across all devices.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/audit-logs"
              className="inline-flex h-8 items-center rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] px-3 text-[12.5px] font-medium text-[color:var(--bjork-text)] shadow-[var(--bjork-shadow-soft)] hover:bg-[var(--bjork-surface-hover)]"
            >
              Security Audit Logs
            </Link>
            <BlockButton
              size="sm"
              variant="destructive"
              onClick={() => void handleRevokeAll()}
            >
              <LogOut aria-hidden="true" />
              Revoke All Sessions
            </BlockButton>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {sessions.map((s, idx) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-3 rounded-[12px] border border-[color:var(--bjork-border)] bg-[var(--bjork-panel)] p-3.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-grid size-9 shrink-0 place-items-center rounded-full border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)]">
                  <Laptop className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-medium">
                    {s.userAgent ?? "Verified Admin Session"}
                    {idx === 0 && (
                      <span
                        className="ml-2 rounded-full px-2 py-px font-mono text-[10px]"
                        style={{
                          background: "var(--blk-success-soft)",
                          color: "var(--blk-success)",
                        }}
                      >
                        Current
                      </span>
                    )}
                  </p>
                  <p className="truncate text-[11px] text-[color:var(--bjork-text-muted)]">
                    Last seen {new Date(s.lastSeenAt).toLocaleString()}
                  </p>
                </div>
              </div>

              {idx > 0 && (
                <IconButton
                  label="Revoke session"
                  size="sm"
                  onClick={() => void handleRevokeSession(s.id)}
                >
                  <Trash2 />
                </IconButton>
              )}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
