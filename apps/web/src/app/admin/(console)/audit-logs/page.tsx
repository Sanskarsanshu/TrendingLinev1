"use client";

import * as React from "react";
import { ScrollText } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { apiClient } from "@/lib/api-client";
import { AUDIT_LOGS, type AuditLogFixture } from "@/lib/mock-data";

export default function AdminAuditLogsPage() {
  const { isAuthenticated } = useAuth();
  const [roleFilter, setRoleFilter] = React.useState("ALL");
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
                log.actor?.role === "SUPER_ADMIN" || log.actor?.role === "AUDITOR"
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

  const logs = allLogs.filter(
    (l) => roleFilter === "ALL" || l.role === roleFilter,
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <ScrollText className="h-6 w-6 text-[var(--brand-primary)]" aria-hidden="true" />
          <div>
            <h1 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
              Append-Only Platform Audit Logs
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Immutable trail of privileged actions. Passwords, JWTs, and refresh tokens are never logged.
            </p>
          </div>
        </div>

        <select
          aria-label="Filter by actor role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
        >
          <option value="ALL">All Actors</option>
          <option value="SUPER_ADMIN">Super Admin</option>
          <option value="AUDITOR">Auditor</option>
          <option value="SYSTEM">System Worker</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <table className="w-full min-w-[740px] text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
            <tr>
              <th className="px-5 py-3.5">Timestamp</th>
              <th className="px-4 py-3.5">Actor</th>
              <th className="px-4 py-3.5">Action</th>
              <th className="px-4 py-3.5">Target Entity</th>
              <th className="px-5 py-3.5 text-right">IP Hash</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {logs.map((log) => (
              <tr key={log.id}>
                <td className="px-5 py-3.5 font-mono text-xs text-[var(--text-muted)]">
                  {log.createdAt}
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {log.actor}
                    </span>
                    <Badge
                      tone={
                        log.role === "SUPER_ADMIN"
                          ? "crimson"
                          : log.role === "AUDITOR"
                            ? "teal"
                            : "neutral"
                      }
                    >
                      {log.role}
                    </Badge>
                  </div>
                </td>
                <td className="px-4 py-3.5 font-mono text-xs font-bold text-[var(--brand-primary)]">
                  {log.action}
                </td>
                <td className="px-4 py-3.5 text-xs text-[var(--text-secondary)]">
                  {log.entity}
                </td>
                <td className="px-5 py-3.5 text-right font-mono text-xs text-[var(--text-muted)]">
                  {log.ipHash}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
