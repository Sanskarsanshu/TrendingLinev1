"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  InitialsAvatar,
  focusRing,
} from "@/components/ui/app-dashboard-shell-utils/app-block-kit";
import { useAdminConsole } from "@/components/admin/AdminConsoleContext";
import { apiClient } from "@/lib/api-client";
import { AUDIT_LOGS, type AuditLogFixture } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const ROLE_STYLE: Record<
  AuditLogFixture["role"],
  { label: string; ink: string; soft: string }
> = {
  SUPER_ADMIN: {
    label: "Super Admin",
    ink: "var(--blk-error)",
    soft: "var(--blk-error-soft)",
  },
  AUDITOR: {
    label: "Auditor",
    ink: "var(--blk-accent-ink)",
    soft: "var(--bjork-accent-soft)",
  },
  SYSTEM: {
    label: "System",
    ink: "var(--bjork-text-muted)",
    soft: "var(--bjork-surface-active)",
  },
};

export default function AdminAuditLogsPage() {
  const { isAuthenticated } = useAuth();
  const { searchQuery, notify, registerExport } = useAdminConsole();

  const [roleFilter, setRoleFilter] = React.useState<
    "ALL" | AuditLogFixture["role"]
  >("ALL");
  const [allLogs, setAllLogs] = React.useState(AUDIT_LOGS);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    apiClient.admin
      .listAuditLogs()
      .then((res) => {
        if (res.data.length > 0) {
          setAllLogs(
            res.data.map((log) => {
              const mappedRole: AuditLogFixture["role"] =
                log.actor?.role === "SUPER_ADMIN" ||
                log.actor?.role === "AUDITOR"
                  ? log.actor.role
                  : "SYSTEM";
              return {
                id: log.id,
                createdAt: new Date(log.createdAt).toLocaleString(),
                actor: log.actor?.name ?? "System Worker",
                role: mappedRole,
                action: log.action,
                entity: `${log.entityType}${log.entityId ? `:${log.entityId}` : ""}`,
                ipHash: "sha256:redacted",
              };
            }),
          );
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated]);

  const logs = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allLogs.filter(
      (l) =>
        (roleFilter === "ALL" || l.role === roleFilter) &&
        (!q ||
          l.actor.toLowerCase().includes(q) ||
          l.action.toLowerCase().includes(q) ||
          l.entity.toLowerCase().includes(q)),
    );
  }, [allLogs, roleFilter, searchQuery]);

  const counts = React.useMemo(() => {
    const c: Record<string, number> = { ALL: allLogs.length };
    for (const l of allLogs) c[l.role] = (c[l.role] ?? 0) + 1;
    return c;
  }, [allLogs]);

  const handleExportCsv = React.useCallback(() => {
    const csv = [
      ["Timestamp", "Actor", "Role", "Action", "Entity", "IPHash"].join(","),
      ...logs.map((l) =>
        [
          `"${l.createdAt.replaceAll('"', '""')}"`,
          `"${l.actor.replaceAll('"', '""')}"`,
          l.role,
          l.action,
          `"${l.entity.replaceAll('"', '""')}"`,
          l.ipHash,
        ].join(","),
      ),
    ].join("\n");
    try {
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "trendinglines-audit-logs.csv";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      /* ignore blocked download */
    }
    notify(`Exported ${logs.length} audit log records`);
  }, [logs, notify]);

  React.useEffect(() => {
    registerExport(handleExportCsv);
    return () => registerExport(null);
  }, [handleExportCsv, registerExport]);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 min-w-0">
        <div>
          <h1 className="font-bjork-display text-[24px] font-bold italic leading-none tracking-[-0.02em] @3xl:text-[28px]">
            Audit Logs
          </h1>
          <p className="mt-2 text-[13px] text-[color:var(--bjork-text-muted)]">
            Append-only immutable trail of privileged platform actions. Passwords,
            JWTs, and refresh tokens are never recorded.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className={cn(
            "inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[color:var(--bjork-border-strong)] bg-[var(--bjork-surface)] px-3.5 text-[12.5px] font-medium text-[color:var(--bjork-text)] shadow-xs transition-colors hover:bg-[var(--bjork-surface-hover)]",
            focusRing,
          )}
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Export CSV
        </button>
      </div>

      <section
        aria-label="Immutable audit events"
        className="min-w-0 rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] shadow-[var(--bjork-shadow-surface)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-4">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[13.5px] font-semibold">Security Ledger</h2>
            <span className="font-mono text-[11.5px] tabular-nums text-[color:var(--bjork-text-soft)]">
              {logs.length}
            </span>
          </div>

          <div
            className="hide-scrollbar -mx-1 flex max-w-full items-center gap-1 overflow-x-auto px-1"
            role="group"
            aria-label="Filter by actor role"
          >
            {(["ALL", "SUPER_ADMIN", "AUDITOR", "SYSTEM"] as const).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={roleFilter === r}
                onClick={() => setRoleFilter(r)}
                className={cn(
                  "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[12px] transition-colors duration-150",
                  roleFilter === r
                    ? "border-[color:var(--bjork-border-strong)] bg-[var(--bjork-surface-active)] text-[color:var(--bjork-text)]"
                    : "border-transparent text-[color:var(--bjork-text-muted)] hover:bg-[var(--bjork-surface-hover)] hover:text-[color:var(--bjork-text)]",
                  focusRing,
                )}
              >
                {r === "ALL" ? "All Actors" : ROLE_STYLE[r].label}
                <span className="font-mono text-[11px] tabular-nums text-[color:var(--bjork-text-soft)]">
                  {counts[r] ?? 0}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-[13px]">
            <thead>
              <tr className="border-y border-[color:var(--bjork-border)] bg-[var(--bjork-panel)] text-left text-[11px] uppercase tracking-[0.06em] text-[color:var(--bjork-text-soft)]">
                <th className="px-4 py-2.5 font-medium">Timestamp</th>
                <th className="px-3 py-2.5 font-medium">Actor</th>
                <th className="px-3 py-2.5 font-medium">Action</th>
                <th className="px-3 py-2.5 font-medium">Target Entity</th>
                <th className="px-4 py-2.5 text-right font-medium">IP Hash</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr
                  key={log.id}
                  className="border-b border-[color:var(--bjork-border)] transition-colors duration-100 last:border-b-0 hover:bg-[var(--bjork-surface-hover)]"
                >
                  <td className="px-4 py-3 font-mono text-[11.5px] tabular-nums text-[color:var(--bjork-text-muted)]">
                    {log.createdAt}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <InitialsAvatar name={log.actor} size={24} />
                      <span className="font-medium">{log.actor}</span>
                      <span
                        className="rounded-full px-2 py-0.5 font-mono text-[10.5px] font-medium"
                        style={{
                          background: ROLE_STYLE[log.role].soft,
                          color: ROLE_STYLE[log.role].ink,
                        }}
                      >
                        {log.role}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3 font-mono text-[12px] font-semibold text-[color:var(--blk-accent-ink)]">
                    {log.action}
                  </td>
                  <td className="px-3 py-3 font-mono text-[12px] text-[color:var(--bjork-text-medium)]">
                    {log.entity}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-[11.5px] text-[color:var(--bjork-text-muted)]">
                    {log.ipHash}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-[13px] text-[color:var(--bjork-text-muted)]"
                  >
                    No audit records match the active filter.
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
