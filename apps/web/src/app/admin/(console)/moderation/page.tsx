"use client";

import * as React from "react";
import { ShieldAlert, X } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  BlockButton,
  BlockDrawer,
  IconButton,
  InitialsAvatar,
  focusRing,
} from "@/components/ui/app-dashboard-shell-utils/app-block-kit";
import { useAdminConsole } from "@/components/admin/AdminConsoleContext";
import { apiClient } from "@/lib/api-client";
import { MODERATION_CASES, type ModerationCaseFixture } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const CASE_STATUS_STYLE: Record<
  ModerationCaseFixture["status"],
  { label: string; ink: string; soft: string }
> = {
  PENDING: {
    label: "Pending",
    ink: "var(--blk-warning)",
    soft: "var(--blk-warning-soft)",
  },
  UNDER_REVIEW: {
    label: "Under review",
    ink: "var(--blk-accent-ink)",
    soft: "var(--bjork-accent-soft)",
  },
  APPROVED: {
    label: "Approved",
    ink: "var(--blk-success)",
    soft: "var(--blk-success-soft)",
  },
  RESOLVED: {
    label: "Resolved",
    ink: "var(--blk-success)",
    soft: "var(--blk-success-soft)",
  },
  REJECTED: {
    label: "Rejected",
    ink: "var(--bjork-text-muted)",
    soft: "var(--bjork-surface-active)",
  },
};

export default function AdminModerationPage() {
  const { isAuthenticated } = useAuth();
  const { searchQuery, setOpenModerationCount, notify, registerExport } =
    useAdminConsole();

  const [cases, setCases] =
    React.useState<ModerationCaseFixture[]>(MODERATION_CASES);
  const [statusFilter, setStatusFilter] = React.useState<
    "ALL" | ModerationCaseFixture["status"]
  >("ALL");
  const [selected, setSelected] =
    React.useState<ModerationCaseFixture | null>(null);

  React.useEffect(() => {
    setOpenModerationCount(
      cases.filter((c) => c.status === "PENDING").length,
    );
  }, [cases, setOpenModerationCount]);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    apiClient.admin
      .listModerationCases()
      .then((res) => {
        if (res.data.length > 0) {
          setCases(
            res.data.map((mc) => ({
              id: mc.id,
              reportedUser: mc.reportedUser.name,
              reportedEmail: mc.reportedUser.email,
              reportedByAuditor: mc.reporter.name,
              articleTitle: "Escalated platform report",
              commentSnippet: mc.description,
              reason: mc.reason,
              severity: mc.severity as ModerationCaseFixture["severity"],
              status: mc.status as ModerationCaseFixture["status"],
              createdAt: new Date(mc.createdAt).toLocaleString(),
              evidenceSummary:
                mc.evidence[0]?.summary ?? mc.resolution ?? mc.description,
            })),
          );
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated]);

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cases.filter(
      (mc) =>
        (statusFilter === "ALL" || mc.status === statusFilter) &&
        (!q ||
          mc.reportedUser.toLowerCase().includes(q) ||
          mc.reason.toLowerCase().includes(q) ||
          mc.reportedByAuditor.toLowerCase().includes(q) ||
          mc.id.toLowerCase().includes(q)),
    );
  }, [cases, searchQuery, statusFilter]);

  const counts = React.useMemo(() => {
    const c: Record<string, number> = { ALL: cases.length };
    for (const mc of cases) c[mc.status] = (c[mc.status] ?? 0) + 1;
    return c;
  }, [cases]);

  React.useEffect(() => {
    registerExport(() => {
      const csv = [
        [
          "CaseId",
          "ReportedUser",
          "ReportedByAuditor",
          "Reason",
          "Severity",
          "Status",
        ].join(","),
        ...filtered.map((mc) =>
          [
            mc.id,
            `"${mc.reportedUser}"`,
            `"${mc.reportedByAuditor}"`,
            `"${mc.reason}"`,
            mc.severity,
            mc.status,
          ].join(","),
        ),
      ].join("\n");
      try {
        const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = "trendinglines-moderation-cases.csv";
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        /* ignore blocked download */
      }
      notify(`Exported ${filtered.length} moderation cases`);
    });
    return () => registerExport(null);
  }, [filtered, notify, registerExport]);

  const resolveCase = (
    id: string,
    status: ModerationCaseFixture["status"],
    note: string,
  ) => {
    const target = cases.find((c) => c.id === id);
    setCases((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, status, evidenceSummary: note } : c,
      ),
    );
    setSelected(null);
    if (isAuthenticated && !id.startsWith("mc-") && status !== "PENDING") {
      void apiClient.admin
        .resolveModerationCase(id, {
          status,
          resolution: note,
          notes: note,
        })
        .catch(() => undefined);
    }
    notify(`Case ${target?.id ?? id} marked ${status}`);
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-bjork-display text-[24px] font-bold italic leading-none tracking-[-0.02em] @3xl:text-[28px]">
            Moderation Center
          </h1>
          <p className="mt-2 text-[13px] text-[color:var(--bjork-text-muted)]">
            Inspect auditor escalations, examine flagged comment evidence, and
            enforce suspensions or permanent bans.
          </p>
        </div>
      </div>

      <section
        aria-label="Escalation queue"
        className="min-w-0 rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] shadow-[var(--bjork-shadow-surface)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-4">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[13.5px] font-semibold">Escalation Queue</h2>
            <span className="font-mono text-[11.5px] tabular-nums text-[color:var(--bjork-text-soft)]">
              {filtered.length}
            </span>
          </div>

          <div
            className="hide-scrollbar -mx-1 flex max-w-full items-center gap-1 overflow-x-auto px-1"
            role="group"
            aria-label="Filter moderation cases"
          >
            {(["ALL", "PENDING", "RESOLVED", "REJECTED"] as const).map((s) => (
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
                    style={{ background: CASE_STATUS_STYLE[s].ink }}
                  />
                )}
                {s === "ALL" ? "All" : CASE_STATUS_STYLE[s].label}
                <span className="font-mono text-[11px] tabular-nums text-[color:var(--bjork-text-soft)]">
                  {counts[s] ?? 0}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[color:var(--bjork-border)] border-t border-[color:var(--bjork-border)]">
          {filtered.map((mc) => {
            const highRisk =
              mc.severity === "CRITICAL" || mc.severity === "HIGH";
            return (
              <div
                key={mc.id}
                className="flex flex-col justify-between gap-4 p-4 transition-colors hover:bg-[var(--bjork-surface-hover)] sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11.5px] font-medium text-[color:var(--bjork-text-muted)]">
                      {mc.id}
                    </span>
                    <span
                      className="inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold"
                      style={{
                        background: highRisk
                          ? "var(--blk-error-soft)"
                          : "var(--blk-warning-soft)",
                        color: highRisk
                          ? "var(--blk-error)"
                          : "var(--blk-warning)",
                      }}
                    >
                      {mc.severity}
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium"
                      style={{
                        background: CASE_STATUS_STYLE[mc.status].soft,
                        color: CASE_STATUS_STYLE[mc.status].ink,
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full"
                        style={{ background: CASE_STATUS_STYLE[mc.status].ink }}
                      />
                      {CASE_STATUS_STYLE[mc.status].label}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <InitialsAvatar name={mc.reportedUser} size={24} />
                    <h3 className="truncate text-[14px] font-semibold">
                      {mc.reportedUser} — {mc.reason}
                    </h3>
                  </div>

                  <p className="text-[12px] text-[color:var(--bjork-text-muted)]">
                    Escalated by{" "}
                    <strong className="font-medium text-[color:var(--bjork-text-medium)]">
                      {mc.reportedByAuditor}
                    </strong>{" "}
                    · {mc.createdAt}
                  </p>
                </div>

                <BlockButton
                  variant={mc.status === "PENDING" ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => setSelected(mc)}
                >
                  <ShieldAlert aria-hidden="true" />
                  Inspect Case
                </BlockButton>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="px-4 py-10 text-center text-[13px] text-[color:var(--bjork-text-muted)]">
              No moderation cases match the selected filter.
            </div>
          )}
        </div>
      </section>

      {/* Bjork Right Inspection Drawer */}
      <BlockDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        label={
          selected ? `Inspect moderation case ${selected.id}` : "Inspect case"
        }
        side="right"
      >
        {selected && (
          <div className="flex h-full flex-col justify-between">
            <div className="space-y-5 overflow-y-auto p-5">
              <div className="flex items-start justify-between gap-3 border-b border-[color:var(--bjork-border)] pb-4">
                <div>
                  <span className="font-mono text-[11px] font-medium text-[color:var(--bjork-text-muted)]">
                    {selected.id} · {selected.severity}
                  </span>
                  <h2 className="font-bjork-display mt-1 text-[22px] font-bold italic leading-tight">
                    {selected.reportedUser}
                  </h2>
                  <p className="text-[12px] text-[color:var(--bjork-text-muted)]">
                    {selected.reportedEmail}
                  </p>
                </div>
                <IconButton
                  label="Close drawer"
                  size="sm"
                  onClick={() => setSelected(null)}
                >
                  <X />
                </IconButton>
              </div>

              <div className="space-y-4 text-[13px]">
                <div>
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                    Reason &amp; Article
                  </p>
                  <p className="mt-1 font-medium">{selected.reason}</p>
                  <p className="text-[12px] text-[color:var(--bjork-text-muted)]">
                    {selected.articleTitle}
                  </p>
                </div>

                <div className="rounded-[12px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field-inset)] p-3.5 shadow-[var(--bjork-shadow-inset)]">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                    Flagged Comment Snapshot
                  </p>
                  <p className="mt-1.5 italic leading-relaxed text-[color:var(--bjork-text)]">
                    &ldquo;{selected.commentSnippet}&rdquo;
                  </p>
                </div>

                <div>
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                    Auditor Evidence Summary
                  </p>
                  <p className="mt-1 leading-relaxed text-[color:var(--bjork-text-medium)]">
                    {selected.evidenceSummary}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] p-4">
              <BlockButton
                variant="secondary"
                size="sm"
                onClick={() =>
                  resolveCase(
                    selected.id,
                    "REJECTED",
                    "Escalation dismissed by Super Admin.",
                  )
                }
              >
                Reject Report
              </BlockButton>
              <BlockButton
                variant="primary"
                size="sm"
                onClick={() =>
                  resolveCase(
                    selected.id,
                    "RESOLVED",
                    "User temporarily suspended for 14 days; active sessions revoked.",
                  )
                }
              >
                Suspend Reader
              </BlockButton>
              <BlockButton
                variant="destructive"
                size="sm"
                onClick={() =>
                  resolveCase(
                    selected.id,
                    "RESOLVED",
                    "Permanent ban applied with restricted email hash.",
                  )
                }
              >
                Permanent Ban
              </BlockButton>
            </div>
          </div>
        )}
      </BlockDrawer>
    </>
  );
}
