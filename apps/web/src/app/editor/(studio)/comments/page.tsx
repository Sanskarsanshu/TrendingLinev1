"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  EyeOff,
  Flag,
  MessageSquareReply,
  Search,
  Send,
} from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  CorbelAvatar,
  CorbelSegmented,
  CorbelSheet,
} from "@/components/ui/corbel-sales-dashboard";
import { useEditorStudio } from "@/components/editor/EditorStudioContext";
import { apiClient, ApiClientError } from "@/lib/api-client";
import { COMMENTS_FIXTURE, type CommentFixture } from "@/lib/mock-data";

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");

export default function EditorCommentsPage() {
  const { isAuthenticated } = useAuth();
  const { toast, setPendingCommentsCount } = useEditorStudio();

  const [comments, setComments] = React.useState<
    Array<CommentFixture & { authorId?: string }>
  >(COMMENTS_FIXTURE);
  const [filter, setFilter] = React.useState<
    "ALL" | "VISIBLE" | "PENDING" | "HIDDEN"
  >("ALL");
  const [search, setSearch] = React.useState("");
  const [replyOpenId, setReplyOpenId] = React.useState<string | null>(null);
  const [replyText, setReplyText] = React.useState("");
  const [escalatingFor, setEscalatingFor] = React.useState<
    (CommentFixture & { authorId?: string }) | null
  >(null);
  const [escalationReason, setEscalationReason] = React.useState(
    "Repeated malicious links",
  );
  const [submittingEscalation, setSubmittingEscalation] = React.useState(false);

  React.useEffect(() => {
    setPendingCommentsCount(
      comments.filter((c) => c.status !== "VISIBLE").length,
    );
  }, [comments, setPendingCommentsCount]);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    apiClient.editor
      .listComments()
      .then((res) => {
        if (res.data.length > 0) {
          setComments(
            res.data.map((c) => ({
              id: c.id,
              articleId: c.article.id,
              articleTitle: c.article.title,
              authorId: c.user.id,
              authorName: c.user.name,
              authorRole: c.user.role,
              status: c.status as CommentFixture["status"],
              content: c.content,
              createdAt: new Date(c.createdAt).toLocaleString(),
              likes: c._count.likes,
              flags: c._count.reports,
            })),
          );
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated]);

  const filterCounts = React.useMemo(
    () => ({
      ALL: comments.length,
      VISIBLE: comments.filter((c) => c.status === "VISIBLE").length,
      PENDING: comments.filter((c) => c.status === "PENDING").length,
      HIDDEN: comments.filter((c) => c.status === "HIDDEN").length,
    }),
    [comments],
  );

  const visibleRows = comments.filter((c) => {
    const statusOk = filter === "ALL" || c.status === filter;
    const searchOk =
      !search.trim() ||
      c.content.toLowerCase().includes(search.toLowerCase()) ||
      c.authorName.toLowerCase().includes(search.toLowerCase()) ||
      c.articleTitle.toLowerCase().includes(search.toLowerCase());
    return statusOk && searchOk;
  });

  const setStatus = (id: string, status: CommentFixture["status"]) => {
    setComments((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status } : c)),
    );
    if (
      isAuthenticated &&
      !id.startsWith("cmt-") &&
      (status === "VISIBLE" || status === "HIDDEN")
    ) {
      void apiClient.editor
        .moderateComment(id, {
          status,
          reason:
            status === "HIDDEN"
              ? "Hidden by Editor"
              : "Approved by Editor",
        })
        .catch(() => undefined);
    }
    toast(status === "HIDDEN" ? "Comment hidden" : "Comment approved");
  };

  const submitReply = async (e: React.FormEvent, cmtId: string) => {
    e.preventDefault();
    const content = replyText.trim();
    if (!content) return;

    if (isAuthenticated && !cmtId.startsWith("cmt-")) {
      try {
        await apiClient.editor.replyToComment(cmtId, content);
      } catch (err) {
        toast(
          err instanceof ApiClientError
            ? err.message
            : "Could not send Editor reply right now.",
        );
        return;
      }
    }

    toast("Editor reply posted & reader notified");
    setReplyOpenId(null);
    setReplyText("");
  };

  const submitEscalation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!escalatingFor) return;

    setSubmittingEscalation(true);
    try {
      if (isAuthenticated && escalatingFor.authorId) {
        await apiClient.editor.createModerationCase({
          reportedUserId: escalatingFor.authorId,
          articleId: escalatingFor.articleId,
          commentId: escalatingFor.id,
          reason: escalationReason,
          severity: "HIGH",
          description: `Escalated comment: "${escalatingFor.content.slice(0, 180)}"`,
          evidenceSummary: escalatingFor.content,
        });
      }
      toast(
        `Moderation case raised for ${escalatingFor.authorName} (${escalationReason})`,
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
      {/* Status Filter Pills + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CorbelSegmented
          tabs
          label="Comment moderation status"
          items={[
            { id: "ALL", label: "All" },
            { id: "VISIBLE", label: "Visible" },
            { id: "PENDING", label: "Pending" },
            { id: "HIDDEN", label: "Hidden" },
          ]}
          counts={filterCounts}
          value={filter}
          onChange={(f) =>
            setFilter(f as "ALL" | "VISIBLE" | "PENDING" | "HIDDEN")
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

      {/* Moderation Queue Cards */}
      <div className="grid gap-3">
        {visibleRows.length === 0 ? (
          <div className="cb-pane cb-faint p-10 text-center text-sm">
            No comments match the selected moderation filter.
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
                    <p className="cb-faint text-xs font-semibold">
                      On: {cmt.articleTitle}
                    </p>
                    <p className="text-[15px] font-semibold">
                      {cmt.authorName}{" "}
                      <span className="cb-faint text-xs font-normal">
                        · {cmt.createdAt} · {cmt.flags} reader flags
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
                        : cmt.status === "HIDDEN"
                          ? "var(--cb-down-soft)"
                          : "var(--cb-warn-soft)",
                    color:
                      cmt.status === "VISIBLE"
                        ? "var(--cb-up)"
                        : cmt.status === "HIDDEN"
                          ? "var(--cb-down)"
                          : "var(--cb-warn)",
                  }}
                >
                  {cmt.status}
                </span>
              </div>

              <p className="cb-muted text-[14px] leading-relaxed">
                {cmt.content}
              </p>

              {replyOpenId === cmt.id && (
                <form
                  onSubmit={(e) => submitReply(e, cmt.id)}
                  className="cb-well flex flex-wrap items-center gap-2 rounded-[14px] p-2.5"
                >
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Reply to ${cmt.authorName} as Editor...`}
                    className="cb-input flex-1 text-xs"
                  />
                  <button type="submit" className="cb-btn cb-btn-ink cb-btn-sm">
                    <Send size={13} aria-hidden="true" />
                    Send Reply
                  </button>
                </form>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--cb-line)] pt-3">
                <button
                  type="button"
                  className="cb-btn cb-btn-sm"
                  onClick={() => setStatus(cmt.id, "VISIBLE")}
                >
                  <Check size={14} aria-hidden="true" />
                  Approve / Restore
                </button>
                <button
                  type="button"
                  className="cb-btn cb-btn-sm"
                  onClick={() => setStatus(cmt.id, "HIDDEN")}
                >
                  <EyeOff size={14} aria-hidden="true" />
                  Hide
                </button>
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
                <button
                  type="button"
                  className="cb-btn cb-btn-ink cb-btn-sm ml-auto"
                  onClick={() => setEscalatingFor(cmt)}
                >
                  <Flag size={14} aria-hidden="true" />
                  Raise Suspicious User Request
                </button>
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
                Reporting <strong>{escalatingFor.authorName}</strong>. Editors
                cannot permanently ban accounts; the Super Admin reviews
                evidence and enforces suspensions or bans.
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
