"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  ExternalLink,
  EyeOff,
  Flag,
  Heart,
  MessageSquareReply,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { triggerNotificationsSync } from "@/components/shared/useNotifications";
import {
  CorbelAvatar,
  CorbelSegmented,
  CorbelSheet,
} from "@/components/ui/corbel-sales-dashboard";
import { useEditorStudio } from "@/components/editor/EditorStudioContext";
import { apiClient, ApiClientError } from "@/lib/api-client";

interface ScopedCommentRow {
  id: string;
  articleId: string;
  articleTitle: string;
  articleSlug: string;
  categorySlug: string;
  authorId: string;
  authorName: string;
  authorEmail: string;
  authorRole: "READER" | "EDITOR" | "SUPER_ADMIN";
  status: "VISIBLE" | "HIDDEN" | "PENDING" | "REMOVED";
  content: string;
  createdAt: string;
  createdAtIso: string;
  likes: number;
  flags: number;
  parentAuthorName?: string;
  parentContent?: string;
  reports: Array<{
    id: string;
    reason: string;
    details: string | null;
    status: string;
    reporterName: string;
  }>;
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");

const isTodayLocal = (isoDate: string): boolean => {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return false;
  const now = new Date();
  return (
    parsed.getFullYear() === now.getFullYear() &&
    parsed.getMonth() === now.getMonth() &&
    parsed.getDate() === now.getDate()
  );
};

export default function EditorCommentsPage() {
  const { isAuthenticated } = useAuth();
  const { toast, setPendingCommentsCount } = useEditorStudio();

  const [comments, setComments] = React.useState<ScopedCommentRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState<
    "ALL" | "NEW" | "VISIBLE" | "FLAGGED" | "HIDDEN" | "REMOVED"
  >("ALL");
  const [search, setSearch] = React.useState("");
  const [replyOpenId, setReplyOpenId] = React.useState<string | null>(null);
  const [replyText, setReplyText] = React.useState("");
  const [replySubmitting, setReplySubmitting] = React.useState(false);
  const [escalatingFor, setEscalatingFor] =
    React.useState<ScopedCommentRow | null>(null);
  const [escalationReason, setEscalationReason] = React.useState(
    "Repeated malicious links",
  );
  const [submittingEscalation, setSubmittingEscalation] = React.useState(false);

  const loadComments = React.useCallback(async () => {
    if (!isAuthenticated) {
      setComments([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.editor.listComments();
      setComments(
        res.data.map((c) => ({
          id: c.id,
          articleId: c.article.id,
          articleTitle: c.article.title,
          articleSlug: c.article.slug,
          categorySlug: c.article.primaryCategory?.slug ?? "news",
          authorId: c.user.id,
          authorName: c.user.name,
          authorEmail: c.user.email,
          authorRole: c.user.role,
          status: c.status as ScopedCommentRow["status"],
          content: c.content,
          createdAt: new Date(c.createdAt).toLocaleString(),
          createdAtIso: c.createdAt,
          likes: c._count.likes,
          flags: c._count.reports,
          parentAuthorName: c.parent?.user?.name,
          parentContent: c.parent?.content,
          reports: (c.reports ?? []).map((r) => ({
            id: r.id,
            reason: r.reason,
            details: r.details,
            status: r.status,
            reporterName: r.reporter.name,
          })),
        })),
      );
    } catch {
      setComments([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  React.useEffect(() => {
    void loadComments();
  }, [loadComments]);

  React.useEffect(() => {
    setPendingCommentsCount(
      comments.filter((c) => c.status !== "VISIBLE" || c.flags > 0).length,
    );
  }, [comments, setPendingCommentsCount]);

  const filterCounts = React.useMemo(
    () => ({
      ALL: comments.length,
      NEW: comments.filter((c) => isTodayLocal(c.createdAtIso)).length,
      VISIBLE: comments.filter((c) => c.status === "VISIBLE").length,
      FLAGGED: comments.filter((c) => c.flags > 0).length,
      HIDDEN: comments.filter((c) => c.status === "HIDDEN").length,
      REMOVED: comments.filter((c) => c.status === "REMOVED").length,
    }),
    [comments],
  );

  const visibleRows = comments.filter((c) => {
    const statusOk =
      filter === "ALL"
        ? true
        : filter === "NEW"
          ? isTodayLocal(c.createdAtIso)
          : filter === "FLAGGED"
            ? c.flags > 0
            : c.status === filter;
    const searchOk =
      !search.trim() ||
      c.content.toLowerCase().includes(search.toLowerCase()) ||
      c.authorName.toLowerCase().includes(search.toLowerCase()) ||
      c.articleTitle.toLowerCase().includes(search.toLowerCase());
    return statusOk && searchOk;
  });

  const setStatus = async (
    id: string,
    status: "VISIBLE" | "HIDDEN" | "REMOVED",
  ) => {
    try {
      await apiClient.editor.moderateComment(id, {
        status,
        reason:
          status === "HIDDEN"
            ? "Hidden by Editor"
            : status === "REMOVED"
              ? "Removed by Editor"
              : "Approved by Editor",
      });
      setComments((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status } : c)),
      );
      triggerNotificationsSync();
      toast(
        status === "HIDDEN"
          ? "Comment hidden"
          : status === "REMOVED"
            ? "Comment removed"
            : "Comment approved",
      );
    } catch (err) {
      toast(
        err instanceof ApiClientError
          ? err.message
          : "Could not update comment moderation state.",
      );
    }
  };

  const submitReply = async (e: React.FormEvent, cmtId: string) => {
    e.preventDefault();
    const content = replyText.trim();
    if (!content) return;

    setReplySubmitting(true);
    try {
      await apiClient.editor.replyToComment(cmtId, content);
      toast("Editor reply posted & commenter notified");
      setReplyOpenId(null);
      setReplyText("");
      await loadComments();
      triggerNotificationsSync();
    } catch (err) {
      toast(
        err instanceof ApiClientError
          ? err.message
          : "Could not send Editor reply right now.",
      );
    } finally {
      setReplySubmitting(false);
    }
  };

  const submitEscalation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!escalatingFor) return;

    setSubmittingEscalation(true);
    try {
      await apiClient.editor.createModerationCase({
        reportedUserId: escalatingFor.authorId,
        articleId: escalatingFor.articleId,
        commentId: escalatingFor.id,
        reason: escalationReason,
        severity: "HIGH",
        description: `Escalated comment on "${escalatingFor.articleTitle}": "${escalatingFor.content.slice(0, 180)}"`,
        evidenceSummary: escalatingFor.content,
      });
      triggerNotificationsSync();
      toast(
        `Moderation escalation sent to Super Admin for ${escalatingFor.authorName}`,
      );
      setEscalatingFor(null);
    } catch (err) {
      toast(
        err instanceof ApiClientError
          ? err.message
          : "Failed to raise moderation case.",
      );
    } finally {
      setSubmittingEscalation(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CorbelSegmented
          tabs
          label="Comment moderation status"
          items={[
            { id: "ALL", label: "All" },
            { id: "NEW", label: "New" },
            { id: "VISIBLE", label: "Visible" },
            { id: "FLAGGED", label: "Flagged" },
            { id: "HIDDEN", label: "Hidden" },
            { id: "REMOVED", label: "Removed" },
          ]}
          counts={filterCounts}
          value={filter}
          onChange={(f) =>
            setFilter(
              f as "ALL" | "NEW" | "VISIBLE" | "FLAGGED" | "HIDDEN" | "REMOVED",
            )
          }
        />

        <label className="relative w-full sm:max-w-xs">
          <span className="sr-only">Filter comments</span>
          <Search
            size={16}
            className="cb-faint pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter author, article or comment..."
            className="cb-input rounded-full pl-9 text-[13px]"
          />
        </label>
      </div>

      <div className="grid gap-3">
        {loading ? (
          <div className="cb-pane cb-faint p-10 text-center text-sm">
            Loading real comments on your assigned articles...
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="cb-pane cb-faint p-10 text-center text-sm">
            {comments.length === 0
              ? "No comments on your articles yet."
              : filter === "NEW"
                ? "No comments posted today."
                : "No comments match the selected moderation filter."}
          </div>
        ) : (
          visibleRows.map((cmt, idx) => (
            <article key={cmt.id} className="cb-pane grid gap-3.5 p-5 max-sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <CorbelAvatar
                    m={{
                      initials: initialsOf(cmt.authorName) || "R",
                      name: cmt.authorName,
                      hue: (idx * 55 + 170) % 360,
                    }}
                    size={36}
                  />
                  <div>
                    <p className="cb-faint text-xs font-semibold flex flex-wrap items-center gap-1.5">
                      <span>On:</span>
                      <Link
                        href={`/articles/${cmt.categorySlug}/${cmt.articleSlug}#comments`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-[var(--cb-ink)] hover:underline"
                      >
                        {cmt.articleTitle}
                        <ExternalLink size={11} aria-hidden="true" />
                      </Link>
                    </p>
                    <p className="text-[15px] font-semibold flex flex-wrap items-center gap-1.5">
                      <span>{cmt.authorName}</span>
                      <span className="rounded px-1.5 py-0.5 text-[10px] font-bold bg-[var(--cb-well)] cb-muted">
                        {cmt.authorRole}
                      </span>
                      {isTodayLocal(cmt.createdAtIso) && (
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                          style={{
                            background: "var(--cb-up-soft)",
                            color: "var(--cb-up)",
                          }}
                        >
                          NEW · TODAY
                        </span>
                      )}
                      <span className="cb-faint text-xs font-normal">
                        · {cmt.createdAt} ·{" "}
                        <span className="inline-flex items-center gap-1">
                          <Heart size={11} aria-hidden="true" /> {cmt.likes}
                        </span>{" "}
                        · {cmt.flags} reader {cmt.flags === 1 ? "flag" : "flags"}
                      </span>
                    </p>
                  </div>
                </div>

                <span
                  className="rounded-full px-3 py-1 text-xs font-bold"
                  style={{
                    background:
                      cmt.status === "VISIBLE"
                        ? "var(--cb-up-soft)"
                        : cmt.status === "HIDDEN" || cmt.status === "REMOVED"
                          ? "var(--cb-down-soft)"
                          : "var(--cb-warn-soft)",
                    color:
                      cmt.status === "VISIBLE"
                        ? "var(--cb-up)"
                        : cmt.status === "HIDDEN" || cmt.status === "REMOVED"
                          ? "var(--cb-down)"
                          : "var(--cb-warn)",
                  }}
                >
                  {cmt.status}
                </span>
              </div>

              {cmt.parentAuthorName && (
                <div className="cb-well rounded-[10px] px-3 py-2 text-xs cb-muted">
                  In reply to <strong>@{cmt.parentAuthorName}</strong>
                  {cmt.parentContent
                    ? `: "${cmt.parentContent.slice(0, 90)}"`
                    : ""}
                </div>
              )}

              <p className="cb-muted text-[14px] leading-relaxed">
                {cmt.content}
              </p>

              {cmt.reports.length > 0 && (
                <div className="rounded-[10px] border border-[var(--cb-down)]/30 bg-[var(--cb-down-soft)] px-3 py-2 text-xs space-y-1">
                  <p className="font-bold text-[var(--cb-down)]">
                    Reader Flags ({cmt.reports.length})
                  </p>
                  {cmt.reports.map((rep) => (
                    <p key={rep.id} className="cb-muted">
                      <strong>{rep.reporterName}</strong> reported for{" "}
                      <strong>{rep.reason}</strong>
                      {rep.details ? ` — "${rep.details}"` : ""} ({rep.status})
                    </p>
                  ))}
                </div>
              )}

              {replyOpenId === cmt.id && (
                <form
                  onSubmit={(e) => void submitReply(e, cmt.id)}
                  className="cb-well flex flex-wrap items-center gap-2 rounded-[14px] p-2.5"
                >
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Reply to ${cmt.authorName} as Editor...`}
                    className="cb-input flex-1 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={replySubmitting}
                    className="cb-btn cb-btn-ink cb-btn-sm disabled:opacity-60"
                  >
                    <Send size={13} aria-hidden="true" />
                    {replySubmitting ? "Sending..." : "Send Reply"}
                  </button>
                </form>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--cb-line)] pt-3">
                {cmt.status !== "VISIBLE" && (
                  <button
                    type="button"
                    className="cb-btn cb-btn-sm"
                    onClick={() => void setStatus(cmt.id, "VISIBLE")}
                  >
                    <Check size={14} aria-hidden="true" />
                    Approve / Restore
                  </button>
                )}
                {cmt.status !== "HIDDEN" && (
                  <button
                    type="button"
                    className="cb-btn cb-btn-sm"
                    onClick={() => void setStatus(cmt.id, "HIDDEN")}
                  >
                    <EyeOff size={14} aria-hidden="true" />
                    Hide
                  </button>
                )}
                {cmt.status !== "REMOVED" && (
                  <button
                    type="button"
                    className="cb-btn cb-btn-sm"
                    onClick={() => void setStatus(cmt.id, "REMOVED")}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  className="cb-btn cb-btn-ghost cb-btn-sm"
                  onClick={() => {
                    setReplyOpenId((cur) => (cur === cmt.id ? null : cmt.id));
                    setReplyText("");
                  }}
                >
                  <MessageSquareReply size={14} aria-hidden="true" />
                  Reply as Editor
                </button>
                {cmt.authorRole === "READER" && (
                  <button
                    type="button"
                    className="cb-btn cb-btn-ink cb-btn-sm ml-auto"
                    onClick={() => setEscalatingFor(cmt)}
                  >
                    <Flag size={14} aria-hidden="true" />
                    Raise Suspicious User Request
                  </button>
                )}
              </div>
            </article>
          ))
        )}
      </div>

      {/* Corbel Slide-Over Escalation Sheet */}
      <CorbelSheet
        open={Boolean(escalatingFor)}
        onClose={() => setEscalatingFor(null)}
        title="Escalate to Super Admin"
      >
        {escalatingFor && (
          <form onSubmit={(e) => void submitEscalation(e)} className="grid gap-4">
            <div className="cb-well flex items-start gap-2.5 rounded-[14px] p-3.5">
              <AlertTriangle
                size={18}
                className="mt-0.5 shrink-0 text-[var(--cb-down)]"
                aria-hidden="true"
              />
              <p className="text-xs leading-relaxed">
                Reporting <strong>{escalatingFor.authorName}</strong> (
                {escalatingFor.authorEmail}). Editors cannot permanently ban
                accounts; the Super Admin receives a real notification, reviews
                evidence, and enforces suspensions or bans.
              </p>
            </div>

            <label className="grid gap-1.5">
              <span className="cb-muted text-xs font-semibold">
                Escalation Reason
              </span>
              <select
                value={escalationReason}
                onChange={(e) => setEscalationReason(e.target.value)}
                className="cb-input text-[13.5px]"
              >
                <option className="bg-[var(--cb-surface)]">
                  Repeated malicious links
                </option>
                <option className="bg-[var(--cb-surface)]">
                  Coordinated spam
                </option>
                <option className="bg-[var(--cb-surface)]">
                  Harassment / Abusive language
                </option>
                <option className="bg-[var(--cb-surface)]">
                  Fake account / Impersonation
                </option>
              </select>
            </label>

            <div className="cb-well rounded-[14px] p-3.5 text-xs italic">
              &ldquo;{escalatingFor.content}&rdquo;
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                className="cb-btn"
                onClick={() => setEscalatingFor(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingEscalation}
                className="cb-btn cb-btn-ink disabled:opacity-60"
              >
                {submittingEscalation
                  ? "Submitting..."
                  : "Submit Moderation Case"}
              </button>
            </div>
          </form>
        )}
      </CorbelSheet>
    </div>
  );
}
