"use client";

import * as React from "react";
import { ShieldAlert, X } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { apiClient } from "@/lib/api-client";
import { MODERATION_CASES, type ModerationCaseFixture } from "@/lib/mock-data";

export default function AdminModerationPage() {
  const { isAuthenticated } = useAuth();
  const [cases, setCases] =
    React.useState<ModerationCaseFixture[]>(MODERATION_CASES);
  const [selected, setSelected] =
    React.useState<ModerationCaseFixture | null>(null);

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

  const resolveCase = (
    id: string,
    status: ModerationCaseFixture["status"],
    note: string,
  ) => {
    setCases((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status, evidenceSummary: note } : c)),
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
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-center gap-3">
        <ShieldAlert className="h-6 w-6 text-[var(--brand-crimson)]" aria-hidden="true" />
        <div>
          <h1 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
            Central Moderation Center
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Review auditor escalations, inspect evidence, and enforce suspensions or permanent bans.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {cases.map((mc) => (
          <div
            key={mc.id}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:flex-row sm:items-center"
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-[var(--text-muted)]">
                  {mc.id}
                </span>
                <Badge
                  tone={
                    mc.severity === "CRITICAL" || mc.severity === "HIGH"
                      ? "danger"
                      : "warning"
                  }
                >
                  {mc.severity}
                </Badge>
                <Badge
                  tone={mc.status === "RESOLVED" ? "success" : "teal"}
                >
                  {mc.status}
                </Badge>
              </div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {mc.reportedUser} — {mc.reason}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Escalated by <strong>{mc.reportedByAuditor}</strong> · {mc.createdAt}
              </p>
            </div>

            <Button variant="primary" onClick={() => setSelected(mc)}>
              Inspect Case
            </Button>
          </div>
        ))}
      </div>

      {/* Slide-Over Inspection Drawer (Dashbord2.md Corbel pattern) */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Inspect moderation case ${selected.id}`}
          className="fixed inset-0 z-50 flex justify-end bg-black/55"
        >
          <div className="flex h-full w-full max-w-lg flex-col justify-between overflow-y-auto bg-[var(--bg-surface)] p-6 shadow-2xl">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <span className="font-mono text-xs font-bold text-[var(--text-muted)]">
                    {selected.id}
                  </span>
                  <h2 className="text-xl font-bold text-[var(--text-primary)]">
                    {selected.reportedUser}
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close drawer"
                  onClick={() => setSelected(null)}
                  className="rounded-lg p-2 hover:bg-[var(--bg-surface-muted)]"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-xs font-bold uppercase text-[var(--text-muted)]">
                    Reason &amp; Article
                  </p>
                  <p className="mt-1 font-semibold">{selected.reason}</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {selected.articleTitle}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4">
                  <p className="text-xs font-bold uppercase text-[var(--text-muted)]">
                    Flagged Comment Snapshot
                  </p>
                  <p className="mt-1 text-sm italic text-[var(--text-primary)]">
                    &ldquo;{selected.commentSnippet}&rdquo;
                  </p>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase text-[var(--text-muted)]">
                    Auditor Evidence Summary
                  </p>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">
                    {selected.evidenceSummary}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
              <Button
                variant="outline"
                onClick={() =>
                  resolveCase(
                    selected.id,
                    "REJECTED",
                    "Escalation dismissed by Super Admin.",
                  )
                }
              >
                Reject Report
              </Button>
              <Button
                variant="primary"
                onClick={() =>
                  resolveCase(
                    selected.id,
                    "RESOLVED",
                    "User temporarily suspended for 14 days; active sessions revoked.",
                  )
                }
              >
                Suspend Reader
              </Button>
              <Button
                variant="destructive"
                onClick={() =>
                  resolveCase(
                    selected.id,
                    "RESOLVED",
                    "Permanent ban applied with restricted email hash.",
                  )
                }
              >
                Permanent Ban
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
