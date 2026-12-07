"use client";

import * as React from "react";
import {
  AUDITOR_PERMISSIONS,
  type AuditorPermissionKey,
} from "@trendinglines/shared-types";
import { Plus, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  BlockButton,
  InitialsAvatar,
  focusRing,
} from "@/components/ui/app-dashboard-shell-utils/app-block-kit";
import { useAdminConsole } from "@/components/admin/AdminConsoleContext";
import { apiClient } from "@/lib/api-client";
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
  const [showCreate, setShowCreate] = React.useState(false);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [designation, setDesignation] = React.useState("Staff Correspondent");
  const [selectedCats, setSelectedCats] = React.useState<string[]>([
    "Technology",
  ]);
  const [selectedPerms, setSelectedPerms] = React.useState<
    AuditorPermissionKey[]
  >([
    "article:create",
    "article:edit_own",
    "article:publish",
    "analytics:view_own",
  ]);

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
                : "Invite pending",
            })),
          );
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated]);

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

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;

    const categoryIds = categories
      .filter((c) => selectedCats.includes(c.name))
      .map((c) => c.id);

    if (isAuthenticated && categoryIds.length > 0) {
      try {
        const res = await apiClient.admin.createAuditor({
          name: name.trim(),
          email: email.trim(),
          designation,
          categoryIds,
          permissions: selectedPerms,
        });
        setAuditors((prev) => [
          {
            id: res.auditor.id,
            name: res.auditor.name,
            email: res.auditor.email,
            designation,
            status: "PENDING_VERIFICATION",
            assignedCategories: selectedCats,
            permissions: selectedPerms,
            publishedCount: 0,
            lastLogin: "Invite sent (single-use)",
          },
          ...prev,
        ]);
        notify(`Provisioned auditor invite for ${res.auditor.name}`);
        setName("");
        setEmail("");
        setShowCreate(false);
        return;
      } catch {
        /* fallback below when previewing without API session */
      }
    }

    setAuditors((prev) => [
      {
        id: `aud-${Date.now()}`,
        name: name.trim(),
        email: email.trim(),
        designation,
        status: "PENDING_VERIFICATION",
        assignedCategories: selectedCats,
        permissions: selectedPerms,
        publishedCount: 0,
        lastLogin: "Invite sent (single-use)",
      },
      ...prev,
    ]);
    notify(`Invite queued for ${name.trim()}`);
    setName("");
    setEmail("");
    setShowCreate(false);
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
        ["Name", "Email", "Designation", "Categories", "Permissions", "Status"].join(
          ",",
        ),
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
            Provision invite-only editorial accounts with category assignments and
            granular RBAC permissions.
          </p>
        </div>
        <BlockButton
          variant="primary"
          onClick={() => setShowCreate((v) => !v)}
        >
          <Plus aria-hidden="true" />
          {showCreate ? "Close Invite Form" : "Provision Auditor"}
        </BlockButton>
      </div>

      {showCreate && (
        <form
          onSubmit={(e) => void handleProvision(e)}
          className="space-y-5 rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] p-5 shadow-[var(--bjork-shadow-surface)]"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck
              className="size-4 text-[color:var(--blk-accent-ink)]"
              aria-hidden="true"
            />
            <h2 className="text-[13.5px] font-semibold">
              Invite New Scoped Auditor
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] px-3 text-[13px] shadow-[var(--bjork-shadow-soft)] outline-none placeholder:text-[color:var(--bjork-text-soft)] focus-visible:border-[color:var(--bjork-accent)]"
            />
            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-9 rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] px-3 text-[13px] shadow-[var(--bjork-shadow-soft)] outline-none placeholder:text-[color:var(--bjork-text-soft)] focus-visible:border-[color:var(--bjork-accent)]"
            />
            <input
              type="text"
              placeholder="Designation"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              className="h-9 rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] px-3 text-[13px] shadow-[var(--bjork-shadow-soft)] outline-none placeholder:text-[color:var(--bjork-text-soft)] focus-visible:border-[color:var(--bjork-accent)]"
            />
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                Assigned Categories
              </p>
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

            <div className="space-y-2">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                Granular Permissions
              </p>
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
            <BlockButton type="submit" variant="primary">
              Create &amp; Send Invite Link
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
          <table className="w-full min-w-[740px] border-collapse text-[13px]">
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
                        style={{ background: AUDITOR_STATUS_STYLE[aud.status].ink }}
                      />
                      {AUDITOR_STATUS_STYLE[aud.status].label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <BlockButton
                      size="sm"
                      variant={
                        aud.status === "SUSPENDED" ? "secondary" : "destructive"
                      }
                      onClick={() => toggleSuspend(aud.id)}
                    >
                      {aud.status === "SUSPENDED" ? "Reactivate" : "Suspend"}
                    </BlockButton>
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
    </>
  );
}
