"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  Camera,
  Check,
  Flag,
  Heart,
  Maximize2,
  MessageSquare,
  Plus,
  Send,
  Share2,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  ArticlePhotoGallery,
  EditorialLightbox,
} from "@/components/reader/ArticlePhotoGallery";
import { EditorialImage } from "@/components/reader/EditorialImage";
import { AdSlot } from "@/components/shared/AdSlot";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  apiClient,
  ApiClientError,
  type PublicArticleItem,
} from "@/lib/api-client";
import { mapPublicArticleToFixture } from "@/lib/article-adapter";
import {
  ARTICLES,
  COMMENTS_FIXTURE,
  CREATORS,
  type ArticleFixture,
  type ArticleImageItem,
  type CommentFixture,
} from "@/lib/mock-data";

export interface ArticleDetailClientProps {
  initialLiveArticle?: PublicArticleItem | null;
}

export function ArticleDetailClient({
  initialLiveArticle,
}: ArticleDetailClientProps) {
  const params = useParams<{ category: string; slug: string }>();
  const { isAuthenticated, user } = useAuth();
  const slug = params?.slug ?? "";
  const fallbackArticle = React.useMemo(
    () => ARTICLES.find((a) => a.slug === slug) ?? ARTICLES[0]!,
    [slug],
  );
  const initialMapped = React.useMemo(
    () =>
      initialLiveArticle
        ? mapPublicArticleToFixture(initialLiveArticle)
        : fallbackArticle,
    [initialLiveArticle, fallbackArticle],
  );

  const [article, setArticle] = React.useState<ArticleFixture>(initialMapped);
  const [related, setRelated] = React.useState<ArticleFixture[]>(
    ARTICLES.filter((a) => a.id !== initialMapped.id).slice(0, 4),
  );
  const [progress, setProgress] = React.useState(0);
  const [fontSize, setFontSize] = React.useState<"sm" | "md" | "lg">("md");
  const [liked, setLiked] = React.useState(
    Boolean(initialLiveArticle?.viewerState?.likedByMe),
  );
  const [likeDelta, setLikeDelta] = React.useState(0);
  const [bookmarked, setBookmarked] = React.useState(
    Boolean(initialLiveArticle?.viewerState?.bookmarkedByMe),
  );
  const [followingAuthor, setFollowingAuthor] = React.useState(
    Boolean(initialLiveArticle?.viewerState?.followingAuthor),
  );
  const [commentText, setCommentText] = React.useState("");
  const [comments, setComments] =
    React.useState<CommentFixture[]>(COMMENTS_FIXTURE);
  const [copied, setCopied] = React.useState(false);
  const [lightboxIndex, setLightboxIndex] = React.useState<number | null>(null);
  const [reportTarget, setReportTarget] = React.useState<{
    kind: "article" | "comment";
    id: string;
    label: string;
  } | null>(null);
  const [reportReason, setReportReason] = React.useState(
    "Misinformation / Factual Error",
  );
  const [reportNotes, setReportNotes] = React.useState("");
  const [reportSubmitting, setReportSubmitting] = React.useState(false);
  const [reportFeedback, setReportFeedback] = React.useState<string | null>(
    null,
  );
  const isLiveArticleRef = React.useRef(Boolean(initialLiveArticle));

  React.useEffect(() => {
    let active = true;
    if (!slug) return;
    apiClient.articles
      .getBySlug(slug)
      .then((live) => {
        if (!active) return;
        isLiveArticleRef.current = true;
        setArticle(mapPublicArticleToFixture(live));
        setLiked(Boolean(live.viewerState?.likedByMe));
        setBookmarked(Boolean(live.viewerState?.bookmarkedByMe));
        setFollowingAuthor(Boolean(live.viewerState?.followingAuthor));
        setLikeDelta(0);
        void apiClient.articles
          .recordView(live.id, { progressPct: 10 })
          .catch(() => undefined);
        void apiClient.comments
          .listForArticle(live.id)
          .then((cmtRes) => {
            if (!active) return;
            setComments(
              cmtRes.data.map((c) => ({
                id: c.id,
                articleId: live.id,
                articleTitle: live.title,
                authorName: c.author.name,
                authorRole: c.author.role,
                status: "VISIBLE",
                content: c.content,
                createdAt: new Date(c.createdAt).toLocaleString(),
                likes: c.likeCount,
                flags: 0,
                replies: c.replies.map((r) => ({
                  id: r.id,
                  articleId: live.id,
                  articleTitle: live.title,
                  authorName: r.author.name,
                  authorRole: r.author.role,
                  status: "VISIBLE",
                  content: r.content,
                  createdAt: new Date(r.createdAt).toLocaleString(),
                  likes: r.likeCount,
                  flags: 0,
                })),
              })),
            );
          })
          .catch(() => undefined);
        void apiClient.articles
          .list({ category: live.primaryCategory.slug, limit: 5 })
          .then((rel) => {
            if (!active) return;
            const mapped = rel.data
              .filter((a) => a.id !== live.id)
              .slice(0, 4)
              .map(mapPublicArticleToFixture);
            if (mapped.length > 0) setRelated(mapped);
          })
          .catch(() => undefined);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [slug]);

  React.useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      setProgress(
        total > 0 ? Math.min(100, Math.round((doc.scrollTop / total) * 100)) : 0,
      );
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const authorCreator = React.useMemo(
    () =>
      CREATORS.find(
        (c) => c.id === article.authorId || c.name === article.authorName,
      ),
    [article.authorId, article.authorName],
  );

  const lightboxImages = React.useMemo<ArticleImageItem[]>(() => {
    const seen = new Set<string>();
    const list: ArticleImageItem[] = [];
    const addItem = (item: ArticleImageItem) => {
      if (!item.url || seen.has(item.url)) return;
      seen.add(item.url);
      list.push(item);
    };

    if (article.coverImage) {
      addItem({
        url: article.coverImage,
        caption: article.coverCaption ?? article.subtitle ?? article.title,
        credit:
          article.coverCredit ??
          `${article.authorName} · TrendingLines Visual Desk`,
        label: "Cover",
      });
    }

    for (const sec of article.sections) {
      if (sec.image) addItem(sec.image);
    }

    if (article.gallery) {
      for (const g of article.gallery) {
        addItem(g);
      }
    }
    return list;
  }, [article]);

  const openLightboxByUrl = (url: string) => {
    const idx = lightboxImages.findIndex((item) => item.url === url);
    setLightboxIndex(idx >= 0 ? idx : 0);
  };

  const handleToggleLike = async () => {
    const next = !liked;
    setLiked(next);
    setLikeDelta((d) => d + (next ? 1 : -1));
    if (isLiveArticleRef.current && isAuthenticated) {
      try {
        const res = await apiClient.articles.toggleLike(article.id);
        setLiked(res.liked);
      } catch {
        setLiked(!next);
        setLikeDelta((d) => d + (next ? -1 : 1));
      }
    }
  };

  const handleToggleBookmark = async () => {
    const next = !bookmarked;
    setBookmarked(next);
    if (isLiveArticleRef.current && isAuthenticated) {
      try {
        const res = await apiClient.articles.toggleBookmark(article.id);
        setBookmarked(res.bookmarked);
      } catch {
        setBookmarked(!next);
      }
    }
  };

  const handleToggleFollowAuthor = async () => {
    const next = !followingAuthor;
    setFollowingAuthor(next);
    if (isLiveArticleRef.current && isAuthenticated) {
      try {
        if (next) {
          await apiClient.reader.subscribeCreator(article.authorId);
        } else {
          await apiClient.reader.unsubscribeCreator(article.authorId);
        }
      } catch {
        setFollowingAuthor(!next);
      }
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = commentText.trim();
    if (!content) return;
    setCommentText("");

    if (isLiveArticleRef.current && isAuthenticated) {
      try {
        await apiClient.comments.create(article.id, content);
      } catch {
        // fallback to optimistic local view
      }
    }

    setComments((prev) => [
      {
        id: `cmt-local-${Date.now()}`,
        articleId: article.id,
        articleTitle: article.title,
        authorName: user?.name ?? "Signed-in Reader",
        authorRole: user?.role ?? "READER",
        status: "VISIBLE",
        content,
        createdAt: "Just now",
        likes: 0,
        flags: 0,
      },
      ...prev,
    ]);
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const openReportDialog = (
    kind: "article" | "comment",
    id: string,
    label: string,
  ) => {
    setReportTarget({ kind, id, label });
    setReportReason("Misinformation / Factual Error");
    setReportNotes("");
    setReportFeedback(null);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    if (!isAuthenticated) {
      setReportFeedback(
        "Please sign in first to submit a verified moderation report.",
      );
      return;
    }

    setReportSubmitting(true);
    setReportFeedback(null);
    try {
      const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          reportTarget.id,
        );
      if (isUuid) {
        if (reportTarget.kind === "article") {
          await apiClient.articles.report(reportTarget.id, {
            reason: reportReason,
            ...(reportNotes.trim() ? { description: reportNotes.trim() } : {}),
          });
        } else {
          await apiClient.comments.report(reportTarget.id, {
            reason: reportReason,
            ...(reportNotes.trim() ? { details: reportNotes.trim() } : {}),
          });
        }
      }
      setReportFeedback("Report submitted to the moderation desk. Thank you.");
      window.setTimeout(() => {
        setReportTarget(null);
        setReportFeedback(null);
      }, 1400);
    } catch (err) {
      setReportFeedback(
        err instanceof ApiClientError
          ? err.message
          : "Could not submit report right now.",
      );
    } finally {
      setReportSubmitting(false);
    }
  };

  const proseSizeClass =
    fontSize === "sm"
      ? "prose-sm"
      : fontSize === "lg"
        ? "prose-lg"
        : "prose-base";

  const galleryPositionIdx =
    article.sections.length > 1 ? 0 : article.sections.length - 1;

  return (
    <>
      <EditorialLightbox
        images={lightboxImages}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onSelect={(idx) => setLightboxIndex(idx)}
      />

      {reportTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Submit moderation report"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setReportTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <Badge tone="crimson">Moderation Desk</Badge>
                <h2 className="mt-2 font-serif text-xl font-semibold text-[var(--text-primary)]">
                  Report {reportTarget.kind === "article" ? "Article" : "Comment"}
                </h2>
                <p className="mt-1 line-clamp-1 text-xs text-[var(--text-muted)]">
                  Target: {reportTarget.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                aria-label="Close report dialog"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitReport} className="space-y-4">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Reason
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "Misinformation / Factual Error",
                    "Harassment or Hate Speech",
                    "Spam or Self-Promotion",
                    "Plagiarism / Copyright",
                    "Other",
                  ].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setReportReason(r)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                        reportReason === r
                          ? "bg-[var(--brand-crimson)] text-white"
                          : "border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="report-notes"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Additional context (optional)
                </label>
                <textarea
                  id="report-notes"
                  rows={3}
                  value={reportNotes}
                  onChange={(e) => setReportNotes(e.target.value)}
                  placeholder="Provide specific details to help our editorial moderation desk..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-primary)] focus:outline-2 focus:outline-[var(--brand-primary)]"
                />
              </div>

              {reportFeedback && (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2 text-xs text-[var(--text-primary)]">
                  <p>{reportFeedback}</p>
                  {!isAuthenticated && (
                    <Link
                      href="/login"
                      className="mt-1 inline-block font-semibold text-[var(--brand-primary)] hover:underline"
                    >
                      Go to Reader Sign In &rarr;
                    </Link>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setReportTarget(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="crimson"
                  size="sm"
                  loading={reportSubmitting}
                >
                  Submit Report
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reading Progress Bar */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-[60] h-1 bg-transparent"
      >
        <div
          className="h-full bg-[var(--brand-crimson)] transition-[width] duration-100"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Homepage
          </Link>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Text size:
            </span>
            {(["sm", "md", "lg"] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFontSize(sz)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold uppercase ${
                  fontSize === sz
                    ? "bg-[var(--brand-primary)] text-white"
                    : "border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        {/* 3-Column Editorial Layout */}
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left Sticky Controls */}
          <aside className="hidden lg:flex lg:col-span-1 flex-col items-center gap-3 sticky top-36 self-start">
            <button
              type="button"
              onClick={() => void handleToggleLike()}
              aria-label="Like article"
              className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                liked
                  ? "border-[var(--brand-crimson)] bg-[var(--brand-crimson)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Heart className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              {Math.max(0, article.likes + likeDelta)}
            </span>

            <button
              type="button"
              onClick={() => void handleToggleBookmark()}
              aria-label="Bookmark article"
              className={`mt-2 flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                bookmarked
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Bookmark className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label="Copy article link"
              className="mt-2 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              ) : (
                <Share2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </aside>

          {/* Center Article Reading Column */}
          <article className="lg:col-span-7 space-y-6">
            <header className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/categories/${article.categorySlug}`}>
                  <Badge tone="crimson">{article.categoryName}</Badge>
                </Link>
                {article.tags.map((tag) => (
                  <Badge key={tag} tone="neutral">
                    {tag}
                  </Badge>
                ))}
              </div>

              <h1 className="font-serif text-3xl font-semibold leading-tight text-[var(--text-primary)] sm:text-4xl">
                {article.title}
              </h1>
              <p className="text-lg leading-relaxed text-[var(--text-secondary)]">
                {article.subtitle}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-4 border-y border-[var(--border-subtle)] py-4">
                <div className="flex items-center gap-3">
                  <span className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--brand-primary)] text-xs font-bold text-white ring-2 ring-[var(--border-subtle)]">
                    {authorCreator?.avatarUrl ? (
                      <img
                        src={authorCreator.avatarUrl}
                        alt={article.authorName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      article.authorName
                        .split(" ")
                        .map((w) => w[0])
                        .join("")
                        .slice(0, 2)
                    )}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[var(--text-primary)]">
                      {article.authorName}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {article.authorRoleLabel} · {article.publishedAt}
                    </p>
                  </div>
                </div>

                <Button
                  size="sm"
                  variant={followingAuthor ? "outline" : "primary"}
                  iconLeft={followingAuthor ? <Check /> : <Plus />}
                  onClick={() => void handleToggleFollowAuthor()}
                >
                  {followingAuthor ? "Following Creator" : "Follow Creator"}
                </Button>
              </div>

              {/* Mobile Quick Actions */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 lg:hidden">
                <button
                  type="button"
                  onClick={() => void handleToggleLike()}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]"
                >
                  <Heart
                    className={`h-4 w-4 ${liked ? "text-[var(--brand-crimson)] fill-current" : ""}`}
                    aria-hidden="true"
                  />
                  {Math.max(0, article.likes + likeDelta)}
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleBookmark()}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]"
                >
                  <Bookmark
                    className={`h-4 w-4 ${bookmarked ? "text-[var(--brand-primary)] fill-current" : ""}`}
                    aria-hidden="true"
                  />
                  {bookmarked ? "Saved" : "Save"}
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {copied ? (
                    <Check
                      className="h-4 w-4 text-emerald-600"
                      aria-hidden="true"
                    />
                  ) : (
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  {copied ? "Copied" : "Share"}
                </button>
              </div>
            </header>

            {/* Featured Hero Photograph */}
            <figure className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm">
              <button
                type="button"
                onClick={() => openLightboxByUrl(article.coverImage)}
                aria-label="Inspect cover photograph in fullscreen"
                className="group relative block w-full text-left"
              >
                <EditorialImage
                  src={article.coverImage}
                  alt={article.coverCaption ?? article.title}
                  fallbackGradient={article.accentGradient}
                  priority
                  className="aspect-[16/9] w-full flex items-end justify-between p-4 sm:p-5 text-white"
                  imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                  <div className="relative z-10 flex w-full items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/50 px-3 py-1.5 text-xs font-medium backdrop-blur-xs">
                      <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                      Editorial Cover · {article.categoryName}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white backdrop-blur-xs group-hover:bg-black/80 transition-colors">
                      <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {lightboxImages.length > 1
                        ? `View All ${lightboxImages.length} Photos`
                        : "Expand Photo"}
                    </span>
                  </div>
                </EditorialImage>
              </button>
              <figcaption className="flex flex-col gap-0.5 px-4 py-3 text-xs text-[var(--text-secondary)] sm:flex-row sm:items-center sm:justify-between">
                <span>
                  {article.coverCaption ??
                    `TrendingLines Visual Desk — ${article.title}`}
                </span>
                <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                  {article.coverCredit ?? `Edition (${article.slug})`}
                </span>
              </figcaption>
            </figure>

            {/* Sanitized Structured Article Content + Inline Figures + Photo Gallery */}
            <div
              className={`prose dark:prose-invert max-w-[68ch] ${proseSizeClass} text-[var(--text-primary)]`}
            >
              {article.sections.map((section, idx) => (
                <React.Fragment key={idx}>
                  {section.heading && <h2>{section.heading}</h2>}
                  {section.paragraphs.map((para, pIdx) => (
                    <p key={pIdx}>{para}</p>
                  ))}
                  {section.bullets && (
                    <ul>
                      {section.bullets.map((b, bIdx) => (
                        <li key={bIdx}>{b}</li>
                      ))}
                    </ul>
                  )}
                  {section.quote && (
                    <blockquote>
                      <p>{section.quote}</p>
                    </blockquote>
                  )}
                  {section.image && (
                    <figure className="not-prose my-7 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                      <button
                        type="button"
                        onClick={() => openLightboxByUrl(section.image!.url)}
                        aria-label={`Expand inline photograph: ${section.image.caption}`}
                        className="group relative block w-full text-left"
                      >
                        <EditorialImage
                          src={section.image.url}
                          alt={section.image.caption}
                          fallbackGradient={article.accentGradient}
                          className="aspect-[16/10] w-full"
                          imgClassName="transition-transform duration-500 group-hover:scale-[1.03]"
                        >
                          <div className="pointer-events-none absolute top-3 right-3 z-10 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 backdrop-blur-xs transition-opacity group-hover:opacity-100">
                            <Maximize2 className="h-3 w-3" aria-hidden="true" />
                            Zoom
                          </div>
                        </EditorialImage>
                      </button>
                      <figcaption className="flex flex-col gap-0.5 px-4 py-2.5 text-xs text-[var(--text-secondary)] sm:flex-row sm:items-center sm:justify-between">
                        <span>{section.image.caption}</span>
                        {section.image.credit && (
                          <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                            {section.image.credit}
                          </span>
                        )}
                      </figcaption>
                    </figure>
                  )}

                  {idx === galleryPositionIdx &&
                    article.gallery &&
                    article.gallery.length > 1 && (
                      <ArticlePhotoGallery
                        images={article.gallery}
                        title={article.title}
                        categoryName={article.categoryName}
                        onOpenLightbox={(galleryIdx) => {
                          const target = article.gallery?.[galleryIdx];
                          if (target) openLightboxByUrl(target.url);
                        }}
                      />
                    )}

                  {idx === 0 && (
                    <div className="not-prose my-6">
                      <AdSlot
                        slot="ARTICLE_INLINE_1"
                        title="SecConf Global 2027 — Sovereign AI & Supply-Chain Security"
                        advertiser="SecConf Global"
                      />
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* Engagement Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
              <div className="flex items-center gap-4 text-sm font-medium text-[var(--text-secondary)]">
                <button
                  type="button"
                  onClick={() => void handleToggleLike()}
                  className="inline-flex items-center gap-1.5 hover:text-[var(--brand-crimson)]"
                >
                  <Heart className="h-4 w-4" aria-hidden="true" />
                  {article.likes + likeDelta} Likes
                </button>
                <a
                  href="#comments"
                  className="inline-flex items-center gap-1.5 hover:text-[var(--brand-primary)]"
                >
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  {comments.length} Comments
                </a>
                <button
                  type="button"
                  onClick={() => void handleToggleBookmark()}
                  className="inline-flex items-center gap-1.5 hover:text-[var(--brand-primary)]"
                >
                  <Bookmark className="h-4 w-4" aria-hidden="true" />
                  {bookmarked ? "Saved" : "Save"}
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  openReportDialog("article", article.id, article.title)
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--status-danger)]"
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" /> Report article
              </button>
            </div>

            {/* Comments & Auditor Reply Distinction */}
            <section id="comments" className="space-y-5 pt-4">
              <h2 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
                Discussion ({comments.length})
              </h2>

              <form onSubmit={handleAddComment} className="flex gap-2">
                <label htmlFor="article-comment-input" className="sr-only">
                  Write a comment
                </label>
                <input
                  id="article-comment-input"
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a thoughtful comment..."
                  className="h-11 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-base sm:text-sm text-[var(--text-primary)] focus:outline-2 focus:outline-[var(--brand-primary)]"
                />
                <Button type="submit" iconRight={<Send />}>
                  Post
                </Button>
              </form>

              <div className="space-y-4">
                {comments
                  .filter((c) => c.status === "VISIBLE")
                  .map((cmt) => (
                    <div
                      key={cmt.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-[var(--text-primary)]">
                            {cmt.authorName}
                          </span>
                          <span className="text-xs text-[var(--text-muted)]">
                            {cmt.createdAt}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            openReportDialog("comment", cmt.id, cmt.authorName)
                          }
                          className="text-xs text-[var(--text-muted)] hover:text-[var(--status-danger)]"
                        >
                          Report
                        </button>
                      </div>
                      <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                        {cmt.content}
                      </p>

                      {cmt.replies?.map((rep) => (
                        <div
                          key={rep.id}
                          className="ml-4 rounded-lg border-l-2 border-[var(--brand-teal)] bg-[var(--bg-surface-muted)] p-3 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-[var(--text-primary)]">
                              {rep.authorName}
                            </span>
                            {rep.authorRole !== "READER" && (
                              <Badge tone="teal">
                                <ShieldCheck
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                Auditor Reply
                              </Badge>
                            )}
                            <span className="text-[11px] text-[var(--text-muted)]">
                              {rep.createdAt}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                            {rep.content}
                          </p>
                        </div>
                      ))}
                    </div>
                  ))}
              </div>
            </section>
          </article>

          {/* Right Share + Related Articles + Ad Rail */}
          <aside className="space-y-6 lg:col-span-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Share this story
              </h3>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={handleShare}>
                  {copied ? "Link Copied" : "Copy Canonical URL"}
                </Button>
                <a
                  href={`https://x.com/intent/tweet?text=${encodeURIComponent(article.title)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="outline" size="sm">
                    Share on X
                  </Button>
                </a>
              </div>
            </div>

            <AdSlot
              slot="ARTICLE_SIDEBAR"
              title="TrendingLines Pro Digest — Curated Policy & Markets Briefs"
              advertiser="Sponsored Partner"
            />

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                Related Articles
              </h3>
              <div className="space-y-3">
                {related.map((item) => (
                  <Link
                    key={item.id}
                    href={`/articles/${item.categorySlug}/${item.slug}`}
                    className="group flex items-start gap-3 rounded-lg p-1.5 hover:bg-[var(--bg-surface-muted)] transition-colors"
                  >
                    <EditorialImage
                      src={item.coverImage}
                      alt={item.title}
                      fallbackGradient={item.accentGradient}
                      className="h-16 w-20 shrink-0 rounded-lg"
                      imgClassName="transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold tracking-wider text-[var(--brand-crimson)] uppercase">
                        {item.categoryName}
                      </span>
                      <p className="line-clamp-2 text-xs font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                        {item.title}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
