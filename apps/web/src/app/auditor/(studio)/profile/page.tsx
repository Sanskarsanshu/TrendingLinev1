"use client";

import * as React from "react";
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
import { useAuditorStudio } from "@/components/auditor/AuditorStudioContext";
import { apiClient, ApiClientError } from "@/lib/api-client";

interface SessionItem {
  id: string;
  ipHash: string | null;
  userAgent: string | null;
  lastSeenAt: string;
  createdAt: string;
  expiresAt: string;
}

const PREVIEW_SESSIONS: SessionItem[] = [
  {
    id: "sess-aud-1",
    ipHash: "10.0.1.x · Desk Workstation",
    userAgent: "Chrome · Windows 11 (Current Studio Session)",
    lastSeenAt: new Date().toISOString(),
    createdAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    expiresAt: new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
  },
  {
    id: "sess-aud-2",
    ipHash: "172.16.4.x · Editorial Mobile",
    userAgent: "Safari · iOS 19",
    lastSeenAt: new Date(Date.now() - 18 * 3600 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    expiresAt: new Date(Date.now() + 5 * 86400 * 1000).toISOString(),
  },
];

export default function AuditorProfilePage() {
  const {
    user,
    permissions,
    assignedCategories,
    isAuthenticated,
    refreshSession,
  } = useAuth();
  const { auditorName, scopeLabel, avatarUrl, setAvatarUrl, toast } =
    useAuditorStudio();

  const [name, setName] = React.useState(user?.name ?? auditorName);
  const [designation, setDesignation] = React.useState(
    user?.designation ?? "Senior Scoped Auditor",
  );
  const [bio, setBio] = React.useState(
    user?.bio ??
      "Covering Technology infrastructure, distributed systems, and deep science reporting at TrendingLines.",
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
    PREVIEW_SESSIONS,
  );

  const accountEmail = user?.email ?? "sanskar@trendinglines.com";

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
      toast("Full name cannot be empty.");
      return;
    }

    if (!isAuthenticated) {
      toast("Auditor profile updated (preview mode)");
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
      toast("Auditor profile saved");
    } catch (err) {
      toast(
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
      toast("New password must be at least 12 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast("New password confirmation does not match.");
      return;
    }

    if (!isAuthenticated) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast("Password change validated (sign in as Auditor to persist)");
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
      toast(
        res.revokedOtherSessions > 0
          ? `Password updated · revoked ${res.revokedOtherSessions} other sessions`
          : "Password updated cleanly",
      );
    } catch (err) {
      toast(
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
      toast(`Password reset link queued for ${accountEmail} (preview mode)`);
      return;
    }
    setRequestingReset(true);
    try {
      await apiClient.auth.forgotPassword(accountEmail);
      toast(`Password change request email queued for ${accountEmail}`);
    } catch (err) {
      toast(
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
    if (isAuthenticated && !id.startsWith("sess-aud-")) {
      await apiClient.reader.revokeSession(id).catch(() => undefined);
    }
    toast("Session revoked");
  };

  const handleRevokeAll = async () => {
    if (!isAuthenticated) {
      setSessions((prev) => prev.slice(0, 1));
      toast("Other studio sessions signed out (preview mode)");
      return;
    }
    await apiClient.auth.logoutAll().catch(() => undefined);
    toast("All sessions revoked — please sign in again");
  };

  const effectivePerms =
    permissions.length > 0
      ? permissions
      : [
          "article:create",
          "article:edit_own",
          "article:publish",
          "comment:moderate_assigned",
          "moderation_case:create",
        ];

  return (
    <div className="grid gap-4 pb-4">
      {user?.mustChangePassword && (
        <div
          role="status"
          className="cb-pane flex flex-wrap items-center justify-between gap-3 border border-[var(--cb-warn)]/40 bg-[var(--cb-glass-2)] px-5 py-4"
        >
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-semibold text-[var(--cb-text)]">
              {user.role === "SUPER_ADMIN"
                ? "Bootstrap Password Rotation Recommended"
                : "Temporary Password Update Required"}
            </p>
            <p className="cb-faint text-xs leading-relaxed">
              {user.role === "SUPER_ADMIN"
                ? "Your Super Admin account is still using its initial bootstrap password. Rotate it below when ready to secure your studio access."
                : "Set a new personal password below to unlock Overview, Articles, Compose, Comment Moderation, and Studio Settings."}
            </p>
          </div>
          <a href="#change-password" className="cb-btn cb-btn-ink cb-btn-sm shrink-0">
            <KeyRound size={14} aria-hidden="true" />
            Update Password
          </a>
        </div>
      )}

      {/* Top Identity & Circular Cropper Card */}
      <section className="cb-pane grid gap-5 p-5 max-sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold">
              Identity &amp; Portrait
            </h2>
            <p className="cb-faint text-[13px]">
              Shown on article bylines, editorial reviews, and your Studio dock.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--cb-primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--cb-primary-ink)]">
              AUDITOR · {scopeLabel}
            </span>
            <span
              className="rounded-full px-3 py-1 text-xs font-semibold"
              style={{
                background: "var(--cb-up-soft)",
                color: "var(--cb-up)",
              }}
            >
              Verified Editorial Account
            </span>
          </div>
        </div>

        <AvatarCropUpload
          variant="corbel"
          name={name || auditorName}
          avatarUrl={avatarUrl}
          onAvatarChange={setAvatarUrl}
          onNotify={toast}
          isAuthenticated={isAuthenticated}
          onUploadToServer={async (payload) => {
            const res = await apiClient.reader.uploadAvatar(payload);
            await refreshSession();
            return res.user.profileImageUrl ?? res.asset.publicUrl;
          }}
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Profile Metadata Form */}
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="cb-pane flex flex-col justify-between gap-4 p-5 max-sm:p-4 lg:col-span-6"
        >
          <div className="space-y-4">
            <div>
              <h2 className="text-[17px] font-semibold">Personal Details</h2>
              <p className="cb-faint text-[13px]">
                Keep your public byline and editorial desk title current.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5">
                <span className="cb-muted text-xs font-semibold">Full Name</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="cb-input text-[13.5px]"
                />
              </label>

              <label className="grid gap-1.5">
                <span className="cb-muted text-xs font-semibold">
                  Editorial Designation
                </span>
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="Senior Technology Correspondent"
                  className="cb-input text-[13.5px]"
                />
              </label>
            </div>

            <label className="grid gap-1.5">
              <span className="cb-muted text-xs font-semibold">
                Verified Email
              </span>
              <input
                type="email"
                readOnly
                value={accountEmail}
                className="cb-input cb-well cb-muted font-mono !text-xs"
              />
            </label>

            <label className="grid gap-1.5">
              <span className="flex items-center justify-between text-xs font-semibold">
                <span className="cb-muted">Author Bio / Byline</span>
                <span className="cb-faint font-mono">{bio.length}/1000</span>
              </span>
              <textarea
                rows={4}
                maxLength={1000}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-[14px] bg-[var(--cb-glass-2)] p-3 text-[13.5px] leading-relaxed text-[var(--cb-text)] shadow-[inset_0_0_0_1px_var(--cb-line-2)] focus:outline-none focus:shadow-[inset_0_0_0_1.5px_var(--cb-text)]"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[var(--cb-line)] pt-4">
            <span className="cb-faint text-xs">
              Categories:{" "}
              {assignedCategories.length > 0
                ? assignedCategories.map((c) => c.name).join(", ")
                : "Technology, Science"}
            </span>
            <button
              type="submit"
              disabled={savingProfile}
              className="cb-btn cb-btn-ink disabled:opacity-60"
            >
              <Save size={15} aria-hidden="true" />
              {savingProfile ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>

        {/* Password Change & Reset Request */}
        <section
          id="change-password"
          className="cb-pane flex flex-col justify-between gap-4 p-5 max-sm:p-4 lg:col-span-6"
        >
          <form
            onSubmit={(e) => void handleChangePassword(e)}
            className="space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-1.5 text-[17px] font-semibold">
                  <KeyRound size={16} aria-hidden="true" />
                  Password &amp; Change Request
                </h2>
                <p className="cb-faint text-[13px]">
                  Rotate your Argon2id password or request a reset link via
                  email.
                </p>
              </div>
            </div>

            <label className="grid gap-1.5">
              <span className="cb-muted text-xs font-semibold">
                Current Password
              </span>
              <div className="relative">
                <input
                  type={showCurrentPw ? "text" : "password"}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="cb-input pr-10 text-[13.5px]"
                />
                <button
                  type="button"
                  aria-label={
                    showCurrentPw
                      ? "Hide current password"
                      : "Show current password"
                  }
                  onClick={() => setShowCurrentPw((v) => !v)}
                  className="cb-muted absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 hover:text-[var(--cb-text)]"
                >
                  {showCurrentPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5">
                <span className="cb-muted text-xs font-semibold">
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
                    className="cb-input pr-10 text-[13.5px]"
                  />
                  <button
                    type="button"
                    aria-label={
                      showNewPw ? "Hide new password" : "Show new password"
                    }
                    onClick={() => setShowNewPw((v) => !v)}
                    className="cb-muted absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 hover:text-[var(--cb-text)]"
                  >
                    {showNewPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </label>

              <label className="grid gap-1.5">
                <span className="cb-muted text-xs font-semibold">
                  Confirm New Password
                </span>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="cb-input text-[13.5px]"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {strengthChecks.map((rule) => (
                <span
                  key={rule.label}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                  style={{
                    background: rule.ok ? "var(--cb-up-soft)" : "var(--cb-well)",
                    color: rule.ok ? "var(--cb-up)" : "var(--cb-faint)",
                  }}
                >
                  {rule.ok && <Check size={11} aria-hidden="true" />}
                  {rule.label}
                </span>
              ))}
            </div>

            <button
              type="submit"
              disabled={changingPassword}
              className="cb-btn cb-btn-ink w-full disabled:opacity-60"
            >
              {changingPassword
                ? "Updating Password..."
                : "Update Password Now"}
            </button>
          </form>

          {/* Email Password Change Request */}
          <div className="cb-well flex flex-wrap items-center justify-between gap-3 rounded-[14px] p-3.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold">
                Forgot or rotating remotely?
              </p>
              <p className="cb-faint truncate text-[11.5px]">
                Queue a single-use reset link to {accountEmail}
              </p>
            </div>
            <button
              type="button"
              disabled={requestingReset}
              onClick={() => void handlePasswordResetEmail()}
              className="cb-btn cb-btn-sm disabled:opacity-60"
            >
              <Mail size={14} aria-hidden="true" />
              {requestingReset ? "Sending..." : "Request Reset Email"}
            </button>
          </div>
        </section>
      </div>

      {/* Active Sessions & Scoped RBAC */}
      <section className="cb-pane grid gap-4 p-5 max-sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-1.5 text-[17px] font-semibold">
              <ShieldCheck size={17} aria-hidden="true" />
              Active Studio Sessions &amp; Scoped Permissions
            </h2>
            <p className="cb-faint text-[13px]">
              Inspect devices signed into your Auditor workspace or revoke
              stale refresh families.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRevokeAll()}
            className="cb-btn cb-btn-sm"
          >
            <LogOut size={14} aria-hidden="true" />
            Sign Out All Devices
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {sessions.map((s, idx) => (
            <div
              key={s.id}
              className="cb-well flex items-center justify-between gap-3 rounded-[14px] p-3.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--cb-glass-2)] text-[var(--cb-primary)]">
                  <Laptop size={16} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">
                    {s.userAgent ?? "Verified Browser Session"}
                    {idx === 0 && (
                      <span className="ml-1.5 rounded-full bg-[var(--cb-up-soft)] px-2 py-px text-[10px] text-[var(--cb-up)]">
                        Current
                      </span>
                    )}
                  </p>
                  <p className="cb-faint truncate text-[11px]">
                    Last active {new Date(s.lastSeenAt).toLocaleString()}
                  </p>
                </div>
              </div>
              {idx > 0 && (
                <button
                  type="button"
                  onClick={() => void handleRevokeSession(s.id)}
                  aria-label="Revoke session"
                  className="cb-btn cb-btn-ghost cb-btn-sm px-2"
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-[var(--cb-line)] pt-3">
          {effectivePerms.map((perm) => (
            <span
              key={perm}
              className="cb-well rounded-full px-3 py-1 font-mono text-xs"
            >
              {perm}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
