"use client";

import * as React from "react";
import {
  AUDITOR_PERMISSIONS,
  type AuditorPermissionKey,
} from "@trendinglines/shared-types";
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  BlockButton,
  BlockDrawer,
  IconButton,
  InitialsAvatar,
  focusRing,
} from "@/components/ui/app-dashboard-shell-utils/app-block-kit";
import { useAdminConsole } from "@/components/admin/AdminConsoleContext";
import { apiClient, ApiClientError } from "@/lib/api-client";
import {
  AUDITOR_ACCOUNTS,
  CATEGORIES,
  type AuditorAccountFixture,
} from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const AUDITOR_STATUS_STYLE: Record<
  AuditorAccountFixture["status"],
  { label: string; ink: string; soft: string }
> = {
  ACTIVE: {
    label: "Active",
    ink: "var(--blk-success)",
    soft: "var(--blk-success-soft)",
  },
  PENDING_VERIFICATION: {
    label: "Pending",
    ink: "var(--blk-warning)",
    soft: "var(--blk-warning-soft)",
  },
  SUSPENDED: {
    label: "Suspended",
    ink: "var(--blk-error)",
    soft: "var(--blk-error-soft)",
  },
  BANNED: {
    label: "Banned",
    ink: "var(--blk-error)",
    soft: "var(--blk-error-soft)",
  },
  DELETED: {
    label: "Deleted",
    ink: "var(--bjork-text-muted)",
    soft: "var(--bjork-surface-active)",
  },
};

const DEFAULT_EDITORIAL_PERMS: AuditorPermissionKey[] = [
  "article:create",
  "article:edit_own",
  "article:publish",
  "article:schedule",
  "comment:moderate_assigned",
  "analytics:view_own",
];

function generateStrongPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%^&*-_";
  const all = upper + lower + digits + symbols;
  const pick = (pool: string) =>
    pool[Math.floor(Math.random() * pool.length)] ?? "A";
  const chars = [
    pick(upper),
    pick(upper),
    pick(lower),
    pick(lower),
    pick(digits),
    pick(digits),
    pick(symbols),
    pick(symbols),
    ...Array.from({ length: 8 }, () => pick(all)),
  ];
  return chars.sort(() => Math.random() - 0.5).join("");
}

export default function AdminAuditorsPage() {
  const { isAuthenticated } = useAuth();
  const { searchQuery, setAuditorCount, notify, registerExport } =
    useAdminConsole();

  const [auditors, setAuditors] =
    React.useState<AuditorAccountFixture[]>(AUDITOR_ACCOUNTS);
  const [categories, setCategories] = React.useState<
    Array<{ id: string; name: string }>
  >(CATEGORIES.map((c) => ({ id: c.id, name: c.name })));
  const [statusFilter, setStatusFilter] = React.useState<
    "ALL" | AuditorAccountFixture["status"]
  >("ALL");

  // Create Auditor Credentials Form State
  const [showCreate, setShowCreate] = React.useState(false);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [designation, setDesignation] = React.useState("Staff Correspondent");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPw, setShowPw] = React.useState(false);
  const [requirePasswordChange, setRequirePasswordChange] =
    React.useState(false);
  const [selectedCats, setSelectedCats] = React.useState<string[]>([
    "Technology",
  ]);
  const [selectedPerms, setSelectedPerms] = React.useState<
    AuditorPermissionKey[]
  >(DEFAULT_EDITORIAL_PERMS);
  const [creating, setCreating] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  // Scope Editor Drawer State
  const [editingAuditor, setEditingAuditor] =
    React.useState<AuditorAccountFixture | null>(null);
  const [editCats, setEditCats] = React.useState<string[]>([]);
  const [editPerms, setEditPerms] = React.useState<AuditorPermissionKey[]>([]);
  const [savingScope, setSavingScope] = React.useState(false);

  React.useEffect(() => {
    setAuditorCount(auditors.length);
  }, [auditors.length, setAuditorCount]);

  React.useEffect(() => {
    apiClient.categories
      .list()
      .then((cats) => {
        if (cats.length > 0) {
          setCategories(cats.map((c) => ({ id: c.id, name: c.name })));
        }
      })
      .catch(() => undefined);

    if (!isAuthenticated) return;
    apiClient.admin
      .listAuditors()
      .then((list) => {
        if (list.length > 0) {
          setAuditors(
            list.map((a) => ({
              id: a.id,
              name: a.name,
              email: a.email,
              designation: a.designation ?? "Editorial Auditor",
              status: a.status as AuditorAccountFixture["status"],
              assignedCategories: a.auditorCategoryAssignments.map(
                (c) => c.category.name,
              ),
              permissions: a.auditorPermissions.map((p) => p.permission),
              publishedCount: 0,
              lastLogin: a.lastLoginAt
                ? new Date(a.lastLoginAt).toLocaleString()
                : "Credentials ready",
            })),
          );
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated]);

  const strengthChecks = React.useMemo(
    () => [
      { label: "12+ chars", ok: password.length >= 12 },
      {
        label: "Upper & lower",
        ok: /[a-z]/.test(password) && /[A-Z]/.test(password),
      },
      { label: "Number", ok: /\d/.test(password) },
      { label: "Symbol", ok: /[^A-Za-z0-9]/.test(password) },
    ],
    [password],
  );

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;

  const toggleCat = (catName: string) => {
    setSelectedCats((prev) =>
      prev.includes(catName)
        ? prev.filter((c) => c !== catName)
        : [...prev, catName],
    );
  };

  const togglePerm = (perm: AuditorPermissionKey) => {
    setSelectedPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const handleGenerate = () => {
    const pwd = generateStrongPassword();
    setPassword(pwd);
    setConfirmPassword(pwd);
    setShowPw(true);
    notify("Generated 16-character strong Auditor password");
  };

  const handleCopyPassword = () => {
    if (!password) return;
    navigator.clipboard?.writeText(password).catch(() => undefined);
    notify("Copied Auditor password to clipboard");
  };

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim() || !email.trim()) {
      setFormError("Actual Auditor name and email address are required.");
      return;
    }
    if (password.length < 12) {
      setFormError("Auditor password must be at least 12 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setFormError("Password and Confirm Password do not match.");
      return;
    }
    if (selectedCats.length === 0) {
      setFormError("Assign at least one editorial category.");
      return;
    }
    if (selectedPerms.length === 0) {
      setFormError("Select at least one granular permission.");
      return;
    }

    const categoryIds = categories
      .filter((c) => selectedCats.includes(c.name))
      .map((c) => c.id);

    setCreating(true);
    try {
      if (isAuthenticated && categoryIds.length > 0) {
        const res = await apiClient.admin.createAuditor({
          name: name.trim(),
          email: email.trim(),
          designation: designation.trim() || "Editorial Auditor",
          password,
          confirmPassword,
          requirePasswordChange,
          categoryIds,
          permissions: selectedPerms,
        });
        setAuditors((prev) => [
          {
            id: res.auditor.id,
            name: res.auditor.name,
            email: res.auditor.email,
            designation: designation.trim() || "Editorial Auditor",
            status: res.auditor.status as AuditorAccountFixture["status"],
            assignedCategories: selectedCats,
            permissions: selectedPerms,
            publishedCount: 0,
            lastLogin: "Ready at /auditor/login",
          },
          ...prev,
        ]);
        notify(
          `Credentials created for ${res.auditor.name} — active at /auditor/login`,
        );
      } else {
        setAuditors((prev) => [
          {
            id: `aud-${Date.now()}`,
            name: name.trim(),
            email: email.trim(),
            designation: designation.trim() || "Editorial Auditor",
            status: "ACTIVE",
            assignedCategories: selectedCats,
            permissions: selectedPerms,
            publishedCount: 0,
            lastLogin: "Credentials ready (preview mode)",
          },
          ...prev,
        ]);
        notify(`Auditor ${name.trim()} created (preview mode)`);
      }

      setName("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      setRequirePasswordChange(false);
      setShowCreate(false);
    } catch (err) {
      setFormError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to create Auditor credentials.",
      );
    } finally {
      setCreating(false);
    }
  };

  const openScopeEditor = (aud: AuditorAccountFixture) => {
    setEditingAuditor(aud);
    setEditCats([...aud.assignedCategories]);
    setEditPerms([...aud.permissions]);
  };

  const handleSaveScope = async () => {
    if (!editingAuditor) return;
    if (editCats.length === 0 || editPerms.length === 0) {
      notify("Select at least one category and one permission.");
      return;
    }

    const categoryIds = categories
      .filter((c) => editCats.includes(c.name))
      .map((c) => c.id);

    setSavingScope(true);
    try {
      if (
        isAuthenticated &&
        !editingAuditor.id.startsWith("aud-") &&
        categoryIds.length > 0
      ) {
        await apiClient.admin.updateAuditorPermissions(editingAuditor.id, {
          categoryIds,
          permissions: editPerms,
        });
      }
      setAuditors((prev) =>
        prev.map((a) =>
          a.id === editingAuditor.id
            ? { ...a, assignedCategories: editCats, permissions: editPerms }
            : a,
        ),
      );
      notify(`Updated scope & permissions for ${editingAuditor.name}`);
      setEditingAuditor(null);
    } catch (err) {
      notify(
        err instanceof ApiClientError
          ? err.message
          : "Failed to update auditor scope.",
      );
    } finally {
      setSavingScope(false);
    }
  };

  const toggleSuspend = (id: string) => {
    const target = auditors.find((a) => a.id === id);
    const nextStatus = target?.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    setAuditors((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: nextStatus } : a)),
    );
    if (isAuthenticated && !id.startsWith("aud-")) {
      void apiClient.admin.suspendAuditor(id).catch(() => undefined);
    }
    notify(
      nextStatus === "SUSPENDED"
        ? `Suspended ${target?.name ?? "auditor"}`
        : `Reactivated ${target?.name ?? "auditor"}`,
    );
  };

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return auditors.filter(
      (a) =>
        (statusFilter === "ALL" || a.status === statusFilter) &&
        (!q ||
          a.name.toLowerCase().includes(q) ||
          a.email.toLowerCase().includes(q) ||
          a.assignedCategories.some((c) => c.toLowerCase().includes(q))),
    );
  }, [auditors, searchQuery, statusFilter]);

  const counts = React.useMemo(() => {
    const c: Record<string, number> = { ALL: auditors.length };
    for (const a of auditors) c[a.status] = (c[a.status] ?? 0) + 1;
    return c;
  }, [auditors]);

  React.useEffect(() => {
    registerExport(() => {
      const csv = [
        [
          "Name",
          "Email",
          "Designation",
          "Categories",
          "Permissions",
          "Status",
        ].join(","),
        ...filtered.map((a) =>
          [
            `"${a.name}"`,
            a.email,
            `"${a.designation}"`,
            `"${a.assignedCategories.join("; ")}"`,
            a.permissions.length,
            a.status,
          ].join(","),
        ),
      ].join("\n");
      try {
        const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = "trendinglines-auditors.csv";
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        /* ignore blocked download */
      }
      notify(`Exported ${filtered.length} auditor accounts`);
    });
    return () => registerExport(null);
  }, [filtered, notify, registerExport]);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-bjork-display text-[24px] font-bold italic leading-none tracking-[-0.02em] @3xl:text-[28px]">
            Auditor Management
          </h1>
          <p className="mt-2 text-[13px] text-[color:var(--bjork-text-muted)]">
            Create Auditor credentials with Name, Email, Password, Assigned
            Categories, and Granular Permissions so they can sign in directly at
            /auditor/login.
          </p>
        </div>
        <BlockButton
          variant="primary"
          onClick={() => {
            setFormError(null);
            setShowCreate((v) => !v);
          }}
        >
          <Plus aria-hidden="true" />
          {showCreate ? "Close Form" : "Create Auditor Credentials"}
        </BlockButton>
      </div>

      {showCreate && (
        <form
          onSubmit={(e) => void handleProvision(e)}
          className="space-y-5 rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] p-5 shadow-[var(--bjork-shadow-surface)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className="size-4 text-[color:var(--blk-accent-ink)]"
                aria-hidden="true"
              />
              <h2 className="text-[14px] font-semibold">
                Create New Auditor Account &amp; Credentials
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <BlockButton
                size="sm"
                variant="secondary"
                onClick={handleGenerate}
              >
                <RefreshCw aria-hidden="true" />
                Generate Password
              </BlockButton>
              {password && (
                <BlockButton
                  size="sm"
                  variant="ghost"
                  onClick={handleCopyPassword}
                >
                  <Copy aria-hidden="true" />
                  Copy
                </BlockButton>
              )}
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-[10px] border border-[color:var(--blk-error)]/30 bg-[var(--blk-error-soft)] px-3.5 py-2.5 text-[12.5px] font-medium text-[color:var(--blk-error)]"
            >
              {formError}
            </div>
          )}

          {/* Row 1: Identity Details */}
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="grid gap-1.5">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                Actual Auditor Name *
              </span>
              <input
                type="text"
                required
                placeholder="e.g. Sanskar Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-9 rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] px-3 text-[13px] shadow-[var(--bjork-shadow-soft)] outline-none placeholder:text-[color:var(--bjork-text-soft)] focus-visible:border-[color:var(--bjork-accent)]"
              />
            </label>

            <label className="grid gap-1.5">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                Auditor Email *
              </span>
              <input
                type="email"
                required
                placeholder="auditor@trendinglines.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-9 rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] px-3 text-[13px] shadow-[var(--bjork-shadow-soft)] outline-none placeholder:text-[color:var(--bjork-text-soft)] focus-visible:border-[color:var(--bjork-accent)]"
              />
            </label>

            <label className="grid gap-1.5">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                Designation
              </span>
              <input
                type="text"
                placeholder="Staff Correspondent"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="h-9 rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] px-3 text-[13px] shadow-[var(--bjork-shadow-soft)] outline-none placeholder:text-[color:var(--bjork-text-soft)] focus-visible:border-[color:var(--bjork-accent)]"
              />
            </label>
          </div>

          {/* Row 2: Direct Password & Confirm Password */}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                Password (12+ chars) *
              </span>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  required
                  minLength={12}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter strong password"
                  className="h-9 w-full rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] pl-3 pr-9 text-[13px] shadow-[var(--bjork-shadow-soft)] outline-none placeholder:text-[color:var(--bjork-text-soft)] focus-visible:border-[color:var(--bjork-accent)]"
                />
                <button
                  type="button"
                  aria-label={showPw ? "Hide password" : "Show password"}
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[color:var(--bjork-text-muted)] hover:text-[color:var(--bjork-text)]"
                >
                  {showPw ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </label>

            <label className="grid gap-1.5">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                Confirm Password *
              </span>
              <input
                type={showPw ? "text" : "password"}
                required
                minLength={12}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                className="h-9 rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] px-3 text-[13px] shadow-[var(--bjork-shadow-soft)] outline-none placeholder:text-[color:var(--bjork-text-soft)] focus-visible:border-[color:var(--bjork-accent)]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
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
              {confirmPassword.length > 0 && (
                <span
                  className="inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 font-mono text-[11px]"
                  style={{
                    background: passwordsMatch
                      ? "var(--blk-success-soft)"
                      : "var(--blk-error-soft)",
                    color: passwordsMatch
                      ? "var(--blk-success)"
                      : "var(--blk-error)",
                  }}
                >
                  {passwordsMatch ? "Passwords match" : "Mismatch"}
                </span>
              )}
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-[12px] text-[color:var(--bjork-text-medium)]">
              <input
                type="checkbox"
                checked={requirePasswordChange}
                onChange={(e) => setRequirePasswordChange(e.target.checked)}
              />
              Require password change on first login
            </label>
          </div>

          {/* Row 3: Categories & Granular Permissions */}
          <div className="grid gap-5 border-t border-[color:var(--bjork-border)] pt-4 md:grid-cols-2">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                  Assigned Categories ({selectedCats.length} selected)
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedCats(categories.map((c) => c.name))
                  }
                  className="text-[11px] font-medium text-[color:var(--blk-accent-ink)] hover:underline"
                >
                  Select All
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {categories.map((c) => {
                  const active = selectedCats.includes(c.name);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCat(c.name)}
                      className={cn(
                        "cursor-pointer rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors",
                        active
                          ? "border-[color:var(--bjork-accent)] bg-[var(--bjork-accent-soft)] text-[color:var(--blk-accent-ink)]"
                          : "border-[color:var(--bjork-border)] text-[color:var(--bjork-text-muted)] hover:bg-[var(--bjork-surface-hover)]",
                        focusRing,
                      )}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                  Granular Permissions ({selectedPerms.length} granted)
                </p>
                <div className="flex items-center gap-2.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSelectedPerms(DEFAULT_EDITORIAL_PERMS)}
                    className="font-medium text-[color:var(--bjork-text-muted)] hover:text-[color:var(--bjork-text)] hover:underline"
                  >
                    Default Editorial
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPerms([...AUDITOR_PERMISSIONS])}
                    className="font-medium text-[color:var(--blk-accent-ink)] hover:underline"
                  >
                    Grant All
                  </button>
                </div>
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {AUDITOR_PERMISSIONS.map((perm) => (
                  <label
                    key={perm}
                    className="flex cursor-pointer items-center gap-2 font-mono text-[11.5px] text-[color:var(--bjork-text-medium)]"
                  >
                    <input
                      type="checkbox"
                      checked={selectedPerms.includes(perm)}
                      onChange={() => togglePerm(perm)}
                    />
                    {perm}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[color:var(--bjork-border)] pt-4">
            <BlockButton
              variant="secondary"
              onClick={() => setShowCreate(false)}
            >
              Cancel
            </BlockButton>
            <BlockButton type="submit" variant="primary" loading={creating}>
              Create Auditor Credentials
            </BlockButton>
          </div>
        </form>
      )}

      <section
        aria-label="Auditor directory"
        className="min-w-0 rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] shadow-[var(--bjork-shadow-surface)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-4">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[13.5px] font-semibold">Scoped Auditors</h2>
            <span className="font-mono text-[11.5px] tabular-nums text-[color:var(--bjork-text-soft)]">
              {filtered.length}
            </span>
          </div>

          <div
            className="hide-scrollbar -mx-1 flex max-w-full items-center gap-1 overflow-x-auto px-1"
            role="group"
            aria-label="Filter auditors by status"
          >
            {(
              ["ALL", "ACTIVE", "PENDING_VERIFICATION", "SUSPENDED"] as const
            ).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={statusFilter === s}
                onClick={() => setStatusFilter(s)}
                className={cn(
                  "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[12px] transition-colors duration-150",
                  statusFilter === s
                    ? "border-[color:var(--bjork-border-strong)] bg-[var(--bjork-surface-active)] text-[color:var(--bjork-text)]"
                    : "border-transparent text-[color:var(--bjork-text-muted)] hover:bg-[var(--bjork-surface-hover)] hover:text-[color:var(--bjork-text)]",
                  focusRing,
                )}
              >
                {s !== "ALL" && (
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full"
                    style={{ background: AUDITOR_STATUS_STYLE[s].ink }}
                  />
                )}
                {s === "ALL" ? "All" : AUDITOR_STATUS_STYLE[s].label}
                <span className="font-mono text-[11px] tabular-nums text-[color:var(--bjork-text-soft)]">
                  {counts[s] ?? 0}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-[13px]">
            <thead>
              <tr className="border-y border-[color:var(--bjork-border)] bg-[var(--bjork-panel)] text-left text-[11px] uppercase tracking-[0.06em] text-[color:var(--bjork-text-soft)]">
                <th className="px-4 py-2.5 font-medium">Auditor</th>
                <th className="px-3 py-2.5 font-medium">Assigned Categories</th>
                <th className="px-3 py-2.5 font-medium">Permissions</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((aud) => (
                <tr
                  key={aud.id}
                  className="border-b border-[color:var(--bjork-border)] transition-colors duration-100 last:border-b-0 hover:bg-[var(--bjork-surface-hover)]"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <InitialsAvatar name={aud.name} size={28} />
                      <div className="min-w-0">
                        <p className="font-medium leading-tight">{aud.name}</p>
                        <p className="text-[11.5px] text-[color:var(--bjork-text-muted)]">
                          {aud.email} · {aud.designation}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {aud.assignedCategories.map((c) => (
                        <span
                          key={c}
                          className="rounded-[6px] bg-[var(--bjork-surface-active)] px-2 py-0.5 font-mono text-[11px] text-[color:var(--bjork-text-medium)]"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-3 font-mono text-[12px] text-[color:var(--bjork-text-muted)]">
                    {aud.permissions.length} granted
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2 py-[3px] text-[11.5px] font-medium"
                      style={{
                        background: AUDITOR_STATUS_STYLE[aud.status].soft,
                        color: AUDITOR_STATUS_STYLE[aud.status].ink,
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full"
                        style={{
                          background: AUDITOR_STATUS_STYLE[aud.status].ink,
                        }}
                      />
                      {AUDITOR_STATUS_STYLE[aud.status].label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <BlockButton
                        size="sm"
                        variant="secondary"
                        onClick={() => openScopeEditor(aud)}
                      >
                        <SlidersHorizontal aria-hidden="true" />
                        Edit Scope
                      </BlockButton>
                      <BlockButton
                        size="sm"
                        variant={
                          aud.status === "SUSPENDED"
                            ? "secondary"
                            : "destructive"
                        }
                        onClick={() => toggleSuspend(aud.id)}
                      >
                        {aud.status === "SUSPENDED" ? "Reactivate" : "Suspend"}
                      </BlockButton>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-[13px] text-[color:var(--bjork-text-muted)]"
                  >
                    No auditor accounts match the active filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Slide-Over Scope & Granular Permissions Drawer */}
      <BlockDrawer
        open={Boolean(editingAuditor)}
        onClose={() => setEditingAuditor(null)}
        label={
          editingAuditor
            ? `Edit scope for ${editingAuditor.name}`
            : "Edit Auditor scope"
        }
        side="right"
      >
        {editingAuditor && (
          <div className="flex h-full flex-col justify-between">
            <div className="space-y-5 overflow-y-auto p-5">
              <div className="flex items-start justify-between gap-3 border-b border-[color:var(--bjork-border)] pb-4">
                <div>
                  <span className="font-mono text-[11px] text-[color:var(--bjork-text-muted)]">
                    AUDITOR SCOPE &amp; RBAC
                  </span>
                  <h2 className="font-bjork-display mt-1 text-[22px] font-bold italic leading-tight">
                    {editingAuditor.name}
                  </h2>
                  <p className="text-[12px] text-[color:var(--bjork-text-muted)]">
                    {editingAuditor.email}
                  </p>
                </div>
                <IconButton
                  label="Close drawer"
                  size="sm"
                  onClick={() => setEditingAuditor(null)}
                >
                  <X />
                </IconButton>
              </div>

              <div className="space-y-2.5">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                  Assigned Categories ({editCats.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((c) => {
                    const on = editCats.includes(c.name);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() =>
                          setEditCats((prev) =>
                            prev.includes(c.name)
                              ? prev.filter((x) => x !== c.name)
                              : [...prev, c.name],
                          )
                        }
                        className={cn(
                          "cursor-pointer rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors",
                          on
                            ? "border-[color:var(--bjork-accent)] bg-[var(--bjork-accent-soft)] text-[color:var(--blk-accent-ink)]"
                            : "border-[color:var(--bjork-border)] text-[color:var(--bjork-text-muted)] hover:bg-[var(--bjork-surface-hover)]",
                          focusRing,
                        )}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5 border-t border-[color:var(--bjork-border)] pt-4">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                  Granular Permissions ({editPerms.length})
                </p>
                <div className="grid gap-2">
                  {AUDITOR_PERMISSIONS.map((perm) => (
                    <label
                      key={perm}
                      className="flex cursor-pointer items-center gap-2.5 rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] px-3 py-2 font-mono text-[12px]"
                    >
                      <input
                        type="checkbox"
                        checked={editPerms.includes(perm)}
                        onChange={() =>
                          setEditPerms((prev) =>
                            prev.includes(perm)
                              ? prev.filter((x) => x !== perm)
                              : [...prev, perm],
                          )
                        }
                      />
                      {perm}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] p-4">
              <BlockButton
                size="sm"
                variant="secondary"
                onClick={() => setEditingAuditor(null)}
              >
                Cancel
              </BlockButton>
              <BlockButton
                size="sm"
                variant="primary"
                loading={savingScope}
                onClick={() => void handleSaveScope()}
              >
                Save Scope &amp; Permissions
              </BlockButton>
            </div>
          </div>
        )}
      </BlockDrawer>
    </>
  );
}
