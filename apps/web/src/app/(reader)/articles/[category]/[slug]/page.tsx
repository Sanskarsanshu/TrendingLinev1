"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  Check,
  Flag,
  Heart,
  MessageSquare,
  Plus,
  Send,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { AdSlot } from "@/components/shared/AdSlot";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { apiClient } from "@/lib/api-client";
import { mapPublicArticleToFixture } from "@/lib/article-adapter";
import {
  ARTICLES,
  COMMENTS_FIXTURE,
  type ArticleFixture,
  type CommentFixture,
} from "@/lib/mock-data";

export default function ArticleDetailPage() {
  const params = useParams<{ category: string; slug: string }>();
  const { isAuthenticated, user } = useAuth();
  const slug = params?.slug ?? "";
  const fallbackArticle = ARTICLES.find((a) => a.slug === slug) ?? ARTICLES[0]!;

  const [article, setArticle] = React.useState<ArticleFixture>(fallbackArticle);
  const [related, setRelated] = React.useState<ArticleFixture[]>(
    ARTICLES.filter((a) => a.id !== fallbackArticle.id).slice(0, 4),
  );
  const [progress, setProgress] = React.useState(0);
  const [fontSize, setFontSize] = React.useState<"sm" | "md" | "lg">("md");
  const [liked, setLiked] = React.useState(false);
  const [likeDelta, setLikeDelta] = React.useState(0);
  const [bookmarked, setBookmarked] = React.useState(false);
  const [followingAuthor, setFollowingAuthor] = React.useState(false);
  const [commentText, setCommentText] = React.useState("");
  const [comments, setComments] = React.useState<CommentFixture[]>(COMMENTS_FIXTURE);
  const [copied, setCopied] = React.useState(false);
  const isLiveArticleRef = React.useRef(false);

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
        void apiClient.articles.recordView(live.id, { progressPct: 10 }).catch(() => undefined);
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
      setProgress(total > 0 ? Math.min(100, Math.round((doc.scrollTop / total) * 100)) : 0);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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

  const proseSizeClass =
    fontSize === "sm"
      ? "prose-sm"
      : fontSize === "lg"
        ? "prose-lg"
        : "prose-base";

  return (
    <>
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

        {/* 3-Column Editorial Layout (Article reading page.jpg) */}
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
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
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
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand-primary)] text-xs font-bold text-white">
                    {article.authorName
                      .split(" ")
                      .map((w) => w[0])
                      .join("")
                      .slice(0, 2)}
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
            </header>

            {/* Featured Media */}
            <figure className="overflow-hidden rounded-2xl border border-[var(--border-subtle)]">
              <div
                className={`aspect-[16/9] w-full bg-gradient-to-br ${article.accentGradient} p-6 flex items-end justify-between text-white`}
              >
                <span className="rounded-lg bg-black/40 px-3 py-1.5 text-xs font-medium backdrop-blur-xs">
                  Editorial Cover · {article.categoryName}
                </span>
              </div>
              <figcaption className="bg-[var(--bg-surface)] px-4 py-2.5 text-xs text-[var(--text-muted)]">
                TrendingLines Visual Desk — Canonical edition ({article.slug})
              </figcaption>
            </figure>

            {/* Sanitized Structured Article Content */}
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
                                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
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
                    className="group flex items-start gap-3 rounded-lg p-1.5 hover:bg-[var(--bg-surface-muted)]"
                  >
                    <div
                      className={`h-14 w-16 shrink-0 rounded-lg bg-gradient-to-br ${item.accentGradient}`}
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
