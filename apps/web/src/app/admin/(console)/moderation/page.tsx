"use client";

import * as React from "react";
import Link from "next/link";
import {
  ExternalLink,
  FileWarning,
  Flag,
  MessageSquareWarning,
  ShieldAlert,
  X,
} from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { triggerNotificationsSync } from "@/components/shared/useNotifications";
import {
  BlockButton,
  BlockDrawer,
  IconButton,
  InitialsAvatar,
  focusRing,
} from "@/components/ui/app-dashboard-shell-utils/app-block-kit";
import { useAdminConsole } from "@/components/admin/AdminConsoleContext";
import {
  apiClient,
  type AdminArticleReportItem,
  type AdminCommentReportItem,
  type AdminModerationCaseItem,
} from "@/lib/api-client";
import { cn } from "@/lib/utils";

type UnifiedQueueKind = "COMMENT_REPORT" | "ARTICLE_REPORT" | "ESCALATION";

interface UnifiedModerationItem {
  id: string;
  kind: UnifiedQueueKind;
  status: string;
  isOpen: boolean;
  severity: string;
  reason: string;
  subjectName: string;
  subjectEmail: string;
  reportedBy: string;
  articleTitle: string;
  articleHref: string | null;
  snippet: string;
  evidenceSummary: string;
  commentStatus?: string;
  articleStatus?: string;
  createdAt: string;
}

const STATUS_BADGE_MAP: Record<string, { label: string; ink: string; soft: string }> = {
  OPEN: {
    label: "Open",
    ink: "var(--blk-warning)",
    soft: "var(--blk-warning-soft)",
  },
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
  DISMISSED: {
    label: "Dismissed",
    ink: "var(--bjork-text-muted)",
    soft: "var(--bjork-surface-active)",
  },
  REJECTED: {
    label: "Rejected",
    ink: "var(--bjork-text-muted)",
    soft: "var(--bjork-surface-active)",
  },
};

function mapCommentReport(r: AdminCommentReportItem): UnifiedModerationItem {
  return {
    id: r.id,
    kind: "COMMENT_REPORT",
    status: r.status,
    isOpen: r.status === "OPEN",
    severity: "HIGH",
    reason: r.reason,
    subjectName: r.comment.user.name,
    subjectEmail: r.comment.user.email,
    reportedBy: `${r.reporter.name} (Reader)`,
    articleTitle: r.comment.article.title,
    articleHref: `/articles/${r.comment.article.primaryCategory.slug}/${r.comment.article.slug}#comments`,
    snippet: r.comment.content,
    evidenceSummary:
      r.details?.trim() ||
      `Reader ${r.reporter.name} reported this comment for "${r.reason}".`,
    commentStatus: r.comment.status,
    createdAt: new Date(r.createdAt).toLocaleString(),
  };
}

function mapArticleReport(r: AdminArticleReportItem): UnifiedModerationItem {
  return {
    id: r.id,
    kind: "ARTICLE_REPORT",
    status: r.status,
    isOpen: r.status === "OPEN",
    severity: "MEDIUM",
    reason: r.reason,
    subjectName: r.article.author.name,
    subjectEmail: r.article.author.email,
    reportedBy: `${r.reporter.name} (Reader)`,
    articleTitle: r.article.title,
    articleHref: `/articles/${r.article.primaryCategory.slug}/${r.article.slug}`,
    snippet: r.article.title,
    evidenceSummary:
      r.description?.trim() ||
      `Reader ${r.reporter.name} reported article "${r.article.title}" for "${r.reason}".`,
    articleStatus: r.article.status,
    createdAt: new Date(r.createdAt).toLocaleString(),
  };
}

function mapModerationCase(mc: AdminModerationCaseItem): UnifiedModerationItem {
  const articleHref = mc.article
    ? `/articles/${mc.article.primaryCategory.slug}/${mc.article.slug}${mc.comment ? "#comments" : ""}`
    : null;
  return {
    id: mc.id,
    kind: "ESCALATION",
    status: mc.status,
    isOpen: mc.status === "PENDING" || mc.status === "UNDER_REVIEW",
    severity: mc.severity,
    reason: mc.reason,
    subjectName: mc.reportedUser.name,
    subjectEmail: mc.reportedUser.email,
    reportedBy: `${mc.reporter.name} (Editor)`,
    articleTitle: mc.article?.title ?? "Direct Account Escalation",
    articleHref,
    snippet: mc.comment?.content ?? mc.description,
    evidenceSummary: mc.evidence[0]?.summary ?? mc.resolution ?? mc.description,
    commentStatus: mc.comment?.status,
    createdAt: new Date(mc.createdAt).toLocaleString(),
  };
}

export default function AdminModerationPage() {
  const { isAuthenticated } = useAuth();
  const { searchQuery, setOpenModerationCount, notify, registerExport } =
    useAdminConsole();

  const [items, setItems] = React.useState<UnifiedModerationItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [kindFilter, setKindFilter] = React.useState<"ALL" | UnifiedQueueKind>("ALL");
  const [statusFilter, setStatusFilter] = React.useState<"ALL" | "OPEN" | "CLOSED">(
    "ALL",
  );
  const [selected, setSelected] = React.useState<UnifiedModerationItem | null>(
    null,
  );
  const [acting, setActing] = React.useState(false);

  const loadAllModerationData = React.useCallback(async () => {
    if (!isAuthenticated) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [reportsRes, casesRes] = await Promise.all([
        apiClient.admin.listReports(),
        apiClient.admin.listModerationCases(),
      ]);

      const combined: UnifiedModerationItem[] = [
        ...reportsRes.commentReports.map(mapCommentReport),
        ...reportsRes.articleReports.map(mapArticleReport),
        ...casesRes.data.map(mapModerationCase),
      ];

      // Put open/pending items first cleanly
      combined.sort((a, b) => Number(b.isOpen) - Number(a.isOpen));
      setItems(combined);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  React.useEffect(() => {
    void loadAllModerationData();
  }, [loadAllModerationData]);

  React.useEffect(() => {
    setOpenModerationCount(items.filter((i) => i.isOpen).length);
  }, [items, setOpenModerationCount]);

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const kindOk = kindFilter === "ALL" || item.kind === kindFilter;
      const statusOk =
        statusFilter === "ALL" ||
        (statusFilter === "OPEN" ? item.isOpen : !item.isOpen);
      const qOk =
        !q ||
        item.subjectName.toLowerCase().includes(q) ||
        item.reason.toLowerCase().includes(q) ||
        item.reportedBy.toLowerCase().includes(q) ||
        item.articleTitle.toLowerCase().includes(q) ||
        item.snippet.toLowerCase().includes(q);
      return kindOk && statusOk && qOk;
    });
  }, [items, kindFilter, statusFilter, searchQuery]);

  const counts = React.useMemo(
    () => ({
      ALL: items.length,
      COMMENT_REPORT: items.filter((i) => i.kind === "COMMENT_REPORT").length,
      ARTICLE_REPORT: items.filter((i) => i.kind === "ARTICLE_REPORT").length,
      ESCALATION: items.filter((i) => i.kind === "ESCALATION").length,
      OPEN: items.filter((i) => i.isOpen).length,
      CLOSED: items.filter((i) => !i.isOpen).length,
    }),
    [items],
  );

  React.useEffect(() => {
    registerExport(() => {
      const csv = [
        [
          "Id",
          "Type",
          "Subject",
          "ReportedBy",
          "Article",
          "Reason",
          "Status",
        ].join(","),
        ...filtered.map((item) =>
          [
            item.id,
            item.kind,
            `"${item.subjectName}"`,
            `"${item.reportedBy}"`,
            `"${item.articleTitle.replace(/"/g, "'")}"`,
            `"${item.reason}"`,
            item.status,
          ].join(","),
        ),
      ].join("\n");
      try {
        const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = "trendinglines-moderation-queue.csv";
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        /* ignore */
      }
      notify(`Exported ${filtered.length} moderation items`);
    });
    return () => registerExport(null);
  }, [filtered, notify, registerExport]);

  const handleResolveCommentReport = async (
    id: string,
    action: "HIDE_COMMENT" | "REMOVE_COMMENT" | "DISMISS",
  ) => {
    setActing(true);
    try {
      await apiClient.admin.resolveCommentReport(id, {
        action,
        notes:
          action === "DISMISS"
            ? "Report reviewed and dismissed by Super Admin."
            : `Comment ${action === "REMOVE_COMMENT" ? "removed" : "hidden"} by Super Admin.`,
      });
      setSelected(null);
      await loadAllModerationData();
      triggerNotificationsSync();
      notify(`Comment report ${action.toLowerCase().replace(/_/g, " ")}`);
    } finally {
      setActing(false);
    }
  };

  const handleResolveArticleReport = async (
    id: string,
    action: "UNPUBLISH_ARTICLE" | "MARK_REVIEWED" | "DISMISS",
  ) => {
    setActing(true);
    try {
      await apiClient.admin.resolveArticleReport(id, {
        action,
        notes:
          action === "UNPUBLISH_ARTICLE"
            ? "Article unpublished pending editorial revision."
            : "Article report reviewed by Super Admin.",
      });
      setSelected(null);
      await loadAllModerationData();
      triggerNotificationsSync();
      notify(`Article report ${action.toLowerCase().replace(/_/g, " ")}`);
    } finally {
      setActing(false);
    }
  };

  const handleResolveCase = async (
    id: string,
    status: "APPROVED" | "REJECTED" | "RESOLVED",
    enforcementAction:
      | "NONE"
      | "HIDE_COMMENT"
      | "REMOVE_COMMENT"
      | "SUSPEND_READER_14D"
      | "BAN_READER",
    note: string,
  ) => {
    setActing(true);
    try {
      await apiClient.admin.resolveModerationCase(id, {
        status,
        resolution: note,
        notes: note,
        enforcementAction,
      });
      setSelected(null);
      await loadAllModerationData();
      triggerNotificationsSync();
      notify(`Escalation case updated (${status})`);
    } finally {
      setActing(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-bjork-display text-[24px] font-bold italic leading-none tracking-[-0.02em] @3xl:text-[28px]">
            Moderation Center
          </h1>
          <p className="mt-2 text-[13px] text-[color:var(--bjork-text-muted)]">
            Review real reader-reported comments, reported articles, and editor
            escalations with verified database links and enforcement actions.
          </p>
        </div>
      </div>

      <section
        aria-label="Moderation and reports queue"
        className="min-w-0 rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] shadow-[var(--bjork-shadow-surface)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-4">
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by report type">
            {(
              [
                { id: "ALL", label: "All Queue" },
                { id: "COMMENT_REPORT", label: "Reported Comments" },
                { id: "ARTICLE_REPORT", label: "Reported Articles" },
                { id: "ESCALATION", label: "Editor Escalations" },
              ] as const
            ).map((k) => (
              <button
                key={k.id}
                type="button"
                aria-pressed={kindFilter === k.id}
                onClick={() => setKindFilter(k.id)}
                className={cn(
                  "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[12px] transition-colors duration-150",
                  kindFilter === k.id
                    ? "border-[color:var(--bjork-border-strong)] bg-[var(--bjork-surface-active)] text-[color:var(--bjork-text)]"
                    : "border-transparent text-[color:var(--bjork-text-muted)] hover:bg-[var(--bjork-surface-hover)] hover:text-[color:var(--bjork-text)]",
                  focusRing,
                )}
              >
                {k.label}
                <span className="font-mono text-[11px] tabular-nums text-[color:var(--bjork-text-soft)]">
                  {counts[k.id]}
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1" role="group" aria-label="Filter by open status">
            {(
              [
                { id: "ALL", label: "Any Status" },
                { id: "OPEN", label: `Needs Review (${counts.OPEN})` },
                { id: "CLOSED", label: `Completed (${counts.CLOSED})` },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={statusFilter === s.id}
                onClick={() => setStatusFilter(s.id)}
                className={cn(
                  "inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full border px-2.5 text-[12px] transition-colors duration-150",
                  statusFilter === s.id
                    ? "border-[color:var(--bjork-border-strong)] bg-[var(--bjork-surface-active)] text-[color:var(--bjork-text)]"
                    : "border-transparent text-[color:var(--bjork-text-muted)] hover:bg-[var(--bjork-surface-hover)]",
                  focusRing,
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[color:var(--bjork-border)] border-t border-[color:var(--bjork-border)]">
          {loading ? (
            <div className="px-4 py-10 text-center text-[13px] text-[color:var(--bjork-text-muted)]">
              Loading real reports &amp; moderation cases...
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-[13px] text-[color:var(--bjork-text-muted)]">
              No reported comments, reported articles, or escalations in this queue.
            </div>
          ) : (
            filtered.map((item) => {
              const badgeStyle = STATUS_BADGE_MAP[item.status] ?? {
                label: item.status,
                ink: "var(--bjork-text-muted)",
                soft: "var(--bjork-surface-active)",
              };
              const kindLabel =
                item.kind === "COMMENT_REPORT"
                  ? "Reported Comment"
                  : item.kind === "ARTICLE_REPORT"
                    ? "Reported Article"
                    : "Editor Escalation";

              return (
                <div
                  key={`${item.kind}-${item.id}`}
                  className="flex flex-col justify-between gap-4 p-4 transition-colors hover:bg-[var(--bjork-surface-hover)] sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bjork-surface-active)] px-2.5 py-0.5 text-[11px] font-semibold text-[color:var(--bjork-text)]">
                        {item.kind === "COMMENT_REPORT" ? (
                          <MessageSquareWarning className="h-3 w-3" aria-hidden="true" />
                        ) : item.kind === "ARTICLE_REPORT" ? (
                          <FileWarning className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Flag className="h-3 w-3" aria-hidden="true" />
                        )}
                        {kindLabel}
                      </span>

                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium"
                        style={{
                          background: badgeStyle.soft,
                          color: badgeStyle.ink,
                        }}
                      >
                        <span
                          aria-hidden="true"
                          className="size-1.5 rounded-full"
                          style={{ background: badgeStyle.ink }}
                        />
                        {badgeStyle.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <InitialsAvatar name={item.subjectName} size={24} />
                      <h3 className="truncate text-[14px] font-semibold">
                        {item.subjectName} — {item.reason}
                      </h3>
                    </div>

                    <p className="line-clamp-1 text-[12px] italic text-[color:var(--bjork-text-medium)]">
                      &ldquo;{item.snippet}&rdquo;
                    </p>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[color:var(--bjork-text-muted)]">
                      <span>
                        Flagged by{" "}
                        <strong className="font-medium text-[color:var(--bjork-text-medium)]">
                          {item.reportedBy}
                        </strong>
                      </span>
                      <span>·</span>
                      {item.articleHref ? (
                        <Link
                          href={item.articleHref}
                          target="_blank"
                          className="inline-flex items-center gap-1 font-medium text-[color:var(--blk-accent-ink)] hover:underline"
                        >
                          {item.articleTitle}
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      ) : (
                        <span>{item.articleTitle}</span>
                      )}
                      <span>· {item.createdAt}</span>
                    </div>
                  </div>

                  <BlockButton
                    variant={item.isOpen ? "primary" : "secondary"}
                    size="sm"
                    onClick={() => setSelected(item)}
                  >
                    <ShieldAlert aria-hidden="true" />
                    Inspect
                  </BlockButton>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Right Inspection Drawer */}
      <BlockDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        label={
          selected ? `Inspect report ${selected.id}` : "Inspect moderation item"
        }
        side="right"
      >
        {selected && (
          <div className="flex h-full flex-col justify-between">
            <div className="space-y-5 overflow-y-auto p-5">
              <div className="flex items-start justify-between gap-3 border-b border-[color:var(--bjork-border)] pb-4">
                <div>
                  <span className="font-mono text-[11px] font-medium text-[color:var(--bjork-text-muted)]">
                    {selected.kind.replace(/_/g, " ")} · {selected.status}
                  </span>
                  <h2 className="font-bjork-display mt-1 text-[22px] font-bold italic leading-tight">
                    {selected.subjectName}
                  </h2>
                  <p className="text-[12px] text-[color:var(--bjork-text-muted)]">
                    {selected.subjectEmail}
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
                    Reason &amp; Real Article Link
                  </p>
                  <p className="mt-1 font-medium">{selected.reason}</p>
                  {selected.articleHref ? (
                    <Link
                      href={selected.articleHref}
                      target="_blank"
                      className="mt-1 inline-flex items-center gap-1 text-[12px] font-semibold text-[color:var(--blk-accent-ink)] hover:underline"
                    >
                      {selected.articleTitle}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  ) : (
                    <p className="mt-1 text-[12px] text-[color:var(--bjork-text-muted)]">
                      {selected.articleTitle}
                    </p>
                  )}
                </div>

                <div className="rounded-[12px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field-inset)] p-3.5 shadow-[var(--bjork-shadow-inset)]">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                    Reported Content Snapshot
                  </p>
                  <p className="mt-1.5 italic leading-relaxed text-[color:var(--bjork-text)]">
                    &ldquo;{selected.snippet}&rdquo;
                  </p>
                </div>

                <div>
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                    Reporter Notes ({selected.reportedBy})
                  </p>
                  <p className="mt-1 leading-relaxed text-[color:var(--bjork-text-medium)]">
                    {selected.evidenceSummary}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] p-4">
              {selected.kind === "COMMENT_REPORT" && (
                <>
                  <BlockButton
                    variant="secondary"
                    size="sm"
                    disabled={acting}
                    onClick={() =>
                      void handleResolveCommentReport(selected.id, "DISMISS")
                    }
                  >
                    Dismiss Report
                  </BlockButton>
                  <BlockButton
                    variant="primary"
                    size="sm"
                    disabled={acting}
                    onClick={() =>
                      void handleResolveCommentReport(selected.id, "HIDE_COMMENT")
                    }
                  >
                    Hide Comment
                  </BlockButton>
                  <BlockButton
                    variant="destructive"
                    size="sm"
                    disabled={acting}
                    onClick={() =>
                      void handleResolveCommentReport(
                        selected.id,
                        "REMOVE_COMMENT",
                      )
                    }
                  >
                    Remove Comment
                  </BlockButton>
                </>
              )}

              {selected.kind === "ARTICLE_REPORT" && (
                <>
                  <BlockButton
                    variant="secondary"
                    size="sm"
                    disabled={acting}
                    onClick={() =>
                      void handleResolveArticleReport(selected.id, "DISMISS")
                    }
                  >
                    Dismiss Report
                  </BlockButton>
                  <BlockButton
                    variant="primary"
                    size="sm"
                    disabled={acting}
                    onClick={() =>
                      void handleResolveArticleReport(
                        selected.id,
                        "MARK_REVIEWED",
                      )
                    }
                  >
                    Mark Reviewed
                  </BlockButton>
                  <BlockButton
                    variant="destructive"
                    size="sm"
                    disabled={acting}
                    onClick={() =>
                      void handleResolveArticleReport(
                        selected.id,
                        "UNPUBLISH_ARTICLE",
                      )
                    }
                  >
                    Unpublish Article
                  </BlockButton>
                </>
              )}

              {selected.kind === "ESCALATION" && (
                <>
                  <BlockButton
                    variant="secondary"
                    size="sm"
                    disabled={acting}
                    onClick={() =>
                      void handleResolveCase(
                        selected.id,
                        "REJECTED",
                        "NONE",
                        "Escalation dismissed by Super Admin.",
                      )
                    }
                  >
                    Reject Escalation
                  </BlockButton>
                  <BlockButton
                    variant="primary"
                    size="sm"
                    disabled={acting}
                    onClick={() =>
                      void handleResolveCase(
                        selected.id,
                        "RESOLVED",
                        "SUSPEND_READER_14D",
                        "User temporarily suspended for 14 days; active sessions revoked.",
                      )
                    }
                  >
                    Suspend Reader (14d)
                  </BlockButton>
                  <BlockButton
                    variant="destructive"
                    size="sm"
                    disabled={acting}
                    onClick={() =>
                      void handleResolveCase(
                        selected.id,
                        "RESOLVED",
                        "BAN_READER",
                        "Permanent ban enforced by Super Admin.",
                      )
                    }
                  >
                    Permanent Ban
                  </BlockButton>
                </>
              )}
            </div>
          </div>
        )}
      </BlockDrawer>
    </>
  );
}
