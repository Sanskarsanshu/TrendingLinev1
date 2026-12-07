"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  EyeOff,
  Flag,
  MessageSquareReply,
  Search,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/components/shared/AuthProvider";
import { apiClient } from "@/lib/api-client";
import { COMMENTS_FIXTURE, type CommentFixture } from "@/lib/mock-data";

export default function AuditorCommentsPage() {
  const { isAuthenticated } = useAuth();
  const [comments, setComments] = React.useState<
    Array<CommentFixture & { authorId?: string }>
  >(COMMENTS_FIXTURE);
  const [filter, setFilter] = React.useState<"ALL" | "VISIBLE" | "PENDING" | "HIDDEN">(
    "ALL",
  );
  const [search, setSearch] = React.useState("");
  const [escalatingFor, setEscalatingFor] = React.useState<
    (CommentFixture & { authorId?: string }) | null
  >(null);
  const [escalationReason, setEscalationReason] = React.useState(
    "Repeated malicious links",
  );
  const [escalatedBanner, setEscalatedBanner] = React.useState<string | null>(
    null,
  );

  React.useEffect(() => {
    if (!isAuthenticated) return;
    apiClient.auditor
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

  const visibleRows = comments.filter((c) => {
    const statusOk = filter === "ALL" || c.status === filter;
    const searchOk =
      !search.trim() ||
      c.content.toLowerCase().includes(search.toLowerCase()) ||
      c.authorName.toLowerCase().includes(search.toLowerCase());
    return statusOk && searchOk;
  });

  const setStatus = (id: string, status: CommentFixture["status"]) => {
    setComments((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status } : c)),
    );
    if (isAuthenticated && (status === "VISIBLE" || status === "HIDDEN")) {
      void apiClient.auditor
        .moderateComment(id, {
          status,
          reason: status === "HIDDEN" ? "Hidden by Auditor" : "Approved by Auditor",
        })
        .catch(() => undefined);
    }
  };

  const submitEscalation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!escalatingFor) return;
    if (isAuthenticated && escalatingFor.authorId) {
      void apiClient.auditor
        .createModerationCase({
          reportedUserId: escalatingFor.authorId,
          articleId: escalatingFor.articleId,
          commentId: escalatingFor.id,
          reason: escalationReason,
          severity: "HIGH",
          description: `Escalated comment: "${escalatingFor.content.slice(0, 180)}"`,
          evidenceSummary: escalatingFor.content,
        })
        .catch(() => undefined);
    }
    setEscalatedBanner(
      `Moderation case raised to Super Admin for ${escalatingFor.authorName} (${escalationReason}).`,
    );
    setEscalatingFor(null);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
          Comment Moderation &amp; Escalations
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Moderate discussions on your scoped articles or escalate suspicious users to the Super Admin.
        </p>
      </div>

      {escalatedBanner && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-800 dark:text-amber-300">
          {escalatedBanner}
        </div>
      )}

      {/* Status Filter Pills + Search (Comment management & Style.jpg) */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          {(["ALL", "VISIBLE", "PENDING", "HIDDEN"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                filter === st
                  ? "bg-[#175a67] text-white"
                  : "bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter user or comment..."
            className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-9 pr-3 text-sm"
          />
        </div>
      </div>

      {/* Moderation Cards */}
      <div className="space-y-4">
        {visibleRows.map((cmt) => (
          <div
            key={cmt.id}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
          >
            <p className="text-xs font-semibold text-[var(--brand-primary)]">
              On: {cmt.articleTitle}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-surface-muted)] text-xs font-bold">
                  {cmt.authorName[0]}
                </span>
                <div>
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    {cmt.authorName}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {cmt.createdAt} · {cmt.flags} reader flags
                  </p>
                </div>
              </div>
              <Badge
                tone={
                  cmt.status === "VISIBLE"
                    ? "success"
                    : cmt.status === "PENDING"
                      ? "warning"
                      : "danger"
                }
              >
                {cmt.status}
              </Badge>
            </div>

            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {cmt.content}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <Button
                size="sm"
                variant="outline"
                iconLeft={<Check />}
                onClick={() => setStatus(cmt.id, "VISIBLE")}
              >
                Approve / Restore
              </Button>
              <Button
                size="sm"
                variant="outline"
                iconLeft={<EyeOff />}
                onClick={() => setStatus(cmt.id, "HIDDEN")}
              >
                Hide
              </Button>
              <Button
                size="sm"
                variant="ghost"
                iconLeft={<MessageSquareReply />}
              >
                Reply as Auditor
              </Button>
              <Button
                size="sm"
                variant="destructive"
                className="ml-auto"
                iconLeft={<Flag />}
                onClick={() => setEscalatingFor(cmt)}
              >
                Raise Suspicious User Request
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Escalation Modal */}
      {escalatingFor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Escalate suspicious user to Super Admin"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <form
            onSubmit={submitEscalation}
            className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center gap-2 text-[var(--status-danger)]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Escalate to Super Admin
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Reporting user <strong>{escalatingFor.authorName}</strong>. Auditors cannot permanently ban accounts; the Super Admin reviews evidence and enforces suspensions or bans.
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="esc-reason"
                className="block text-xs font-semibold"
              >
                Escalation Reason
              </label>
              <select
                id="esc-reason"
                value={escalationReason}
                onChange={(e) => setEscalationReason(e.target.value)}
                className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
              >
                <option>Repeated malicious links</option>
                <option>Coordinated spam</option>
                <option>Harassment / Abusive language</option>
                <option>Fake account / Impersonation</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => setEscalatingFor(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="destructive">
                Submit Moderation Case
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
