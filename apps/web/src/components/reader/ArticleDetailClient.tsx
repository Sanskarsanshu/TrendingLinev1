"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  CornerDownRight,
  Eye,
  Flag,
  Heart,
  Maximize2,
  MessageCircle,
  MessageSquare,
  Plus,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Video,
  X,
} from "lucide-react";
import {
  ArticlePhotoGallery,
  EditorialLightbox,
} from "@/components/reader/ArticlePhotoGallery";
import { EditorialImage } from "@/components/reader/EditorialImage";
import { AdSlot } from "@/components/shared/AdSlot";
import { ArticleVideoPlayer } from "@/components/shared/ArticleVideoPlayer";
import { useAuth } from "@/components/shared/AuthProvider";
import { triggerNotificationsSync } from "@/components/shared/useNotifications";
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
  CREATORS,
  type ArticleFixture,
  type ArticleImageItem,
  type CommentFixture,
} from "@/lib/mock-data";

export interface ArticleDetailClientProps {
  initialLiveArticle?: PublicArticleItem | null;
}

interface RawCommentNode {
  id: string;
  content: string;
  depth: number;
  createdAt: string;
  likeCount: number;
  likedByMe?: boolean;
  author: {
    id: string;
    name: string;
    role: "READER" | "EDITOR" | "SUPER_ADMIN";
  };
  replies?: RawCommentNode[];
}

function flattenThreadReplies(
  nodes: RawCommentNode[] | undefined,
  articleId: string,
  articleTitle: string,
  parentAuthorName?: string,
): CommentFixture[] {
  if (!nodes || nodes.length === 0) return [];
  const flat: CommentFixture[] = [];
  for (const node of nodes) {
    flat.push({
      id: node.id,
      articleId,
      articleTitle,
      authorId: node.author.id,
      authorName: node.author.name,
      authorRole: node.author.role,
      status: "VISIBLE",
      content: node.content,
      createdAt: new Date(node.createdAt).toLocaleString(),
      likes: node.likeCount,
      likedByMe: Boolean(node.likedByMe),
      flags: 0,
      ...(parentAuthorName ? { replyToName: parentAuthorName } : {}),
    });
    if (node.replies && node.replies.length > 0) {
      flat.push(
        ...flattenThreadReplies(
          node.replies,
          articleId,
          articleTitle,
          node.author.name,
        ),
      );
    }
  }
  return flat;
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
  const [trending, setTrending] = React.useState<ArticleFixture[]>(() =>
    [...ARTICLES].sort((a, b) => b.views - a.views).slice(0, 5),
  );
  const [progress, setProgress] = React.useState(0);
  const [fontSize, setFontSize] = React.useState<"sm" | "md" | "lg">("md");
  const [focusMode, setFocusMode] = React.useState(false);
  const [shareUrl, setShareUrl] = React.useState("");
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
  const [postingComment, setPostingComment] = React.useState(false);
  const [replyTarget, setReplyTarget] = React.useState<{
    rootCommentId: string;
    targetCommentId: string;
    targetAuthorName: string;
  } | null>(null);
  const [replyText, setReplyText] = React.useState("");
  const [postingReply, setPostingReply] = React.useState(false);
  const [expandedThreads, setExpandedThreads] = React.useState<
    Record<string, boolean>
  >({});
  const [actionToast, setActionToast] = React.useState<{
    text: string;
    actionHref?: string;
    actionLabel?: string;
  } | null>(null);
  const toastTimerRef = React.useRef<number | null>(null);
  const [comments, setComments] = React.useState<CommentFixture[]>([]);
  const [editingCommentId, setEditingCommentId] = React.useState<string | null>(
    null,
  );
  const [editingCommentText, setEditingCommentText] = React.useState("");
  const [savingCommentEdit, setSavingCommentEdit] = React.useState(false);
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
  const recordedSlugRef = React.useRef<string | null>(null);

  const showToast = React.useCallback(
    (text: string, actionHref?: string, actionLabel?: string) => {
      setActionToast({ text, actionHref, actionLabel });
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setActionToast(null);
      }, 3600);
    },
    [],
  );

  const loadCommentsForArticle = React.useCallback(
    async (articleId: string, articleTitle: string) => {
      const cmtRes = await apiClient.comments.listForArticle(articleId, 1);
      setComments(
        cmtRes.data.map((c) => ({
          id: c.id,
          articleId,
          articleTitle,
          authorId: c.author.id,
          authorName: c.author.name,
          authorRole: c.author.role,
          status: "VISIBLE",
          content: c.content,
          createdAt: new Date(c.createdAt).toLocaleString(),
          likes: c.likeCount,
          likedByMe: Boolean(c.likedByMe),
          flags: 0,
          replies: flattenThreadReplies(
            c.replies as unknown as RawCommentNode[],
            articleId,
            articleTitle,
          ),
        })),
      );
    },
    [],
  );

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

        if (recordedSlugRef.current !== live.slug) {
          recordedSlugRef.current = live.slug;
          void apiClient.articles
            .recordView(live.id, { progressPct: 10 })
            .catch(() => undefined);
        }

        void loadCommentsForArticle(live.id, live.title).catch(() => undefined);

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
  }, [slug, isAuthenticated, loadCommentsForArticle]);

  React.useEffect(() => {
    setShareUrl(window.location.href);
    apiClient.articles
      .trending(5)
      .then((items) => {
        if (items.length > 0) {
          setTrending(items.map(mapPublicArticleToFixture));
        }
      })
      .catch(() => undefined);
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

  const mainLeadVideo = article.leadVideo ?? article.videos?.[0] ?? null;
  const [heroMediaTab, setHeroMediaTab] = React.useState<"video" | "photo">("video");
  React.useEffect(() => {
    setHeroMediaTab(mainLeadVideo ? "video" : "photo");
  }, [article.id, Boolean(mainLeadVideo)]);

  const openLightboxByUrl = (url: string) => {
    const idx = lightboxImages.findIndex((item) => item.url === url);
    setLightboxIndex(idx >= 0 ? idx : 0);
  };

  const loginNextHref = `/login?next=${encodeURIComponent(
    `/articles/${article.categorySlug}/${article.slug}`,
  )}`;

  const handleToggleLike = async () => {
    if (isLiveArticleRef.current && !isAuthenticated) {
      showToast("Sign in to like stories and track favorites.", loginNextHref, "Sign In");
      return;
    }

    const next = !liked;
    setLiked(next);
    setLikeDelta((d) => d + (next ? 1 : -1));
    if (isLiveArticleRef.current && isAuthenticated) {
      try {
        const res = await apiClient.articles.toggleLike(article.id);
        setLiked(res.liked);
        setArticle((prev) => ({ ...prev, likes: res.likeCount }));
        setLikeDelta(0);
        showToast(res.liked ? "Liked story" : "Like removed");
      } catch {
        setLiked(!next);
        setLikeDelta((d) => d + (next ? -1 : 1));
        showToast("Could not update like right now.");
      }
    }
  };

  const handleToggleBookmark = async () => {
    const next = !bookmarked;
    setBookmarked(next);

    try {
      const raw = window.localStorage.getItem("tl_saved_articles");
      const current: string[] = raw ? JSON.parse(raw) : [];
      const updated = next
        ? Array.from(new Set([...current, article.id]))
        : current.filter((id) => id !== article.id);
      window.localStorage.setItem("tl_saved_articles", JSON.stringify(updated));
    } catch {
      /* ignore localStorage error */
    }

    if (isLiveArticleRef.current && isAuthenticated) {
      try {
        const res = await apiClient.articles.toggleBookmark(article.id);
        setBookmarked(res.bookmarked);
        showToast(
          res.bookmarked
            ? "Saved to your reading list"
            : "Removed from saved stories",
          "/account",
          "Reading List",
        );
      } catch {
        setBookmarked(!next);
        showToast("Could not update bookmark right now.");
      }
    } else if (next) {
      showToast(
        "Saved on this device — sign in to sync across devices",
        loginNextHref,
        "Sign In",
      );
    } else {
      showToast("Removed from saved stories");
    }
  };

  const handleToggleFollowAuthor = async () => {
    if (isLiveArticleRef.current && !isAuthenticated) {
      showToast(
        `Sign in to follow ${article.authorName} and get article alerts.`,
        loginNextHref,
        "Sign In",
      );
      return;
    }

    const next = !followingAuthor;
    setFollowingAuthor(next);
    if (isLiveArticleRef.current && isAuthenticated) {
      try {
        if (next) {
          await apiClient.reader.subscribeCreator(article.authorId);
          showToast(`Following ${article.authorName}`);
        } else {
          await apiClient.reader.unsubscribeCreator(article.authorId);
          showToast(`Unfollowed ${article.authorName}`);
        }
      } catch {
        setFollowingAuthor(!next);
        showToast("Could not update follow status.");
      }
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = commentText.trim();
    if (!content) return;

    if (isLiveArticleRef.current && !isAuthenticated) {
      showToast("Sign in to post a comment on this story.", loginNextHref, "Sign In");
      return;
    }

    if (isLiveArticleRef.current && isAuthenticated) {
      setPostingComment(true);
      try {
        await apiClient.comments.create(article.id, content);
        setCommentText("");
        await loadCommentsForArticle(article.id, article.title);
        triggerNotificationsSync();
        showToast("Comment posted! Author & Editors notified.");
      } catch (err) {
        showToast(
          err instanceof ApiClientError
            ? err.message
            : "Could not post your comment right now.",
        );
      } finally {
        setPostingComment(false);
      }
      return;
    }

    setCommentText("");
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
        likedByMe: false,
        flags: 0,
      },
      ...prev,
    ]);
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget) return;
    const content = replyText.trim();
    if (!content) return;

    if (isLiveArticleRef.current && !isAuthenticated) {
      showToast("Sign in to reply to this comment.", loginNextHref, "Sign In");
      return;
    }

    const { rootCommentId, targetCommentId } = replyTarget;

    if (isLiveArticleRef.current && isAuthenticated && !targetCommentId.startsWith("cmt-")) {
      setPostingReply(true);
      try {
        await apiClient.comments.reply(targetCommentId, content);
        setReplyText("");
        setReplyTarget(null);
        setExpandedThreads((prev) => ({ ...prev, [rootCommentId]: true }));
        await loadCommentsForArticle(article.id, article.title);
        triggerNotificationsSync();
        showToast("Reply posted!");
      } catch (err) {
        showToast(
          err instanceof ApiClientError
            ? err.message
            : "Could not submit reply right now.",
        );
      } finally {
        setPostingReply(false);
      }
      return;
    }

    const newReply: CommentFixture = {
      id: `cmt-local-${Date.now()}`,
      articleId: article.id,
      articleTitle: article.title,
      authorName: user?.name ?? "Signed-in Reader",
      authorRole: user?.role ?? "READER",
      status: "VISIBLE",
      content,
      createdAt: "Just now",
      likes: 0,
      likedByMe: false,
      flags: 0,
      replyToName: replyTarget.targetAuthorName,
    };

    setComments((prev) =>
      prev.map((c) =>
        c.id === rootCommentId
          ? { ...c, replies: [...(c.replies ?? []), newReply] }
          : c,
      ),
    );
    setExpandedThreads((prev) => ({ ...prev, [rootCommentId]: true }));
    setReplyText("");
    setReplyTarget(null);
  };

  const handleToggleCommentLike = async (commentId: string) => {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        commentId,
      );

    if (isUuid && !isAuthenticated) {
      showToast("Sign in to like comments.", loginNextHref, "Sign In");
      return;
    }

    const applyUpdate = (likedState: boolean, countVal?: number) => {
      setComments((prev) =>
        prev.map((c) => {
          if (c.id === commentId) {
            return {
              ...c,
              likedByMe: likedState,
              likes: countVal ?? Math.max(0, c.likes + (likedState ? 1 : -1)),
            };
          }
          if (c.replies?.some((r) => r.id === commentId)) {
            return {
              ...c,
              replies: c.replies.map((r) =>
                r.id === commentId
                  ? {
                      ...r,
                      likedByMe: likedState,
                      likes:
                        countVal ??
                        Math.max(0, r.likes + (likedState ? 1 : -1)),
                    }
                  : r,
              ),
            };
          }
          return c;
        }),
      );
    };

    let currentlyLiked = false;
    for (const c of comments) {
      if (c.id === commentId) currentlyLiked = Boolean(c.likedByMe);
      else {
        const hit = c.replies?.find((r) => r.id === commentId);
        if (hit) currentlyLiked = Boolean(hit.likedByMe);
      }
    }

    applyUpdate(!currentlyLiked);

    if (isLiveArticleRef.current && isAuthenticated) {
      try {
        const res = await apiClient.comments.toggleLike(commentId);
        applyUpdate(res.liked, res.likeCount);
        triggerNotificationsSync();
      } catch {
        applyUpdate(currentlyLiked);
        showToast("Could not update comment like.");
      }
    }
  };

  const handleSaveCommentEdit = async (e: React.FormEvent, commentId: string) => {
    e.preventDefault();
    const content = editingCommentText.trim();
    if (!content) return;
    setSavingCommentEdit(true);
    try {
      await apiClient.comments.update(commentId, content);
      setEditingCommentId(null);
      setEditingCommentText("");
      await loadCommentsForArticle(article.id, article.title);
      showToast("Comment updated.");
    } catch (err) {
      showToast(
        err instanceof ApiClientError
          ? err.message
          : "Only comments posted within the last 15 minutes can be edited.",
      );
    } finally {
      setSavingCommentEdit(false);
    }
  };

  const handleDeleteOwnComment = async (commentId: string) => {
    try {
      await apiClient.comments.remove(commentId);
      await loadCommentsForArticle(article.id, article.title);
      showToast("Comment deleted.");
    } catch (err) {
      showToast(
        err instanceof ApiClientError
          ? err.message
          : "Could not delete comment right now.",
      );
    }
  };

  const handleCopyLink = async () => {
    const targetUrl =
      typeof window !== "undefined" ? window.location.href : shareUrl;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(targetUrl);
      } else {
        throw new Error("Clipboard API unavailable");
      }
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = targetUrl;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        /* ignore copy fallback error */
      }
    }
    setCopied(true);
    showToast("Article link copied to clipboard!");
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleShare = async () => {
    const targetUrl =
      typeof window !== "undefined" ? window.location.href : shareUrl;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: article.title,
          text: article.subtitle,
          url: targetUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }
    await handleCopyLink();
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
      triggerNotificationsSync();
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

  const keyHighlights = React.useMemo(() => {
    const points: string[] = [];
    for (const sec of article.sections) {
      if (sec.bullets) {
        for (const b of sec.bullets) {
          if (points.length < 4 && b.trim()) points.push(b.trim());
        }
      }
      if (points.length < 3 && sec.heading?.trim()) {
        points.push(sec.heading.trim());
      }
    }
    if (points.length === 0 && article.subtitle) {
      points.push(article.subtitle);
    }
    return points.slice(0, 4);
  }, [article]);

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
            className="w-full max-w-md rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4"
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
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
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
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
                  className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-primary)] focus:outline-2 focus:outline-[var(--brand-primary)]"
                />
              </div>

              {reportFeedback && (
                <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2 text-xs text-[var(--text-primary)]">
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

      <div className="mx-auto max-w-7xl px-4 py-6 pb-20 sm:px-6 lg:pb-10">
        {/* NDTV-Style Breadcrumb + Reader Controls Bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] min-w-0"
          >
            <Link
              href="/"
              className="inline-flex items-center gap-1 font-semibold text-[var(--text-secondary)] hover:text-[var(--brand-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <Link
              href={`/categories/${article.categorySlug}`}
              className="font-bold text-[var(--brand-crimson)] hover:underline"
            >
              {article.categoryName}
            </Link>
            <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="max-w-[260px] truncate text-[var(--text-secondary)] sm:max-w-md">
              {article.title}
            </span>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFocusMode((prev) => !prev)}
              aria-pressed={focusMode}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                focusMode
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              {focusMode ? "Exit Focus" : "Focus Mode"}
            </button>

            <span className="hidden sm:inline text-xs font-medium text-[var(--text-muted)]">
              Text:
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
          {!focusMode && (
            <aside className="hidden lg:flex lg:col-span-1 flex-col items-center gap-2.5 sticky top-44 self-start">
              <button
                type="button"
                onClick={() => void handleToggleLike()}
                aria-label="Like article"
                title="Like story"
                className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                  liked
                    ? "border-[var(--brand-crimson)] bg-[var(--brand-crimson)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Heart
                  className={`h-4 w-4 ${liked ? "fill-current" : ""}`}
                  aria-hidden="true"
                />
              </button>
              <span className="text-[11px] font-bold text-[var(--text-muted)]">
                {Math.max(0, article.likes + likeDelta)}
              </span>

              <a
                href="#comments"
                aria-label="Jump to comments"
                title="Jump to comments"
                className="mt-1 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] transition-colors"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
              </a>
              <span className="text-[11px] font-bold text-[var(--text-muted)]">
                {comments.length}
              </span>

              <button
                type="button"
                onClick={() => void handleToggleBookmark()}
                aria-label="Bookmark article"
                title={bookmarked ? "Saved" : "Save story"}
                className={`mt-1 flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                  bookmarked
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Bookmark
                  className={`h-4 w-4 ${bookmarked ? "fill-current" : ""}`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={handleShare}
                aria-label="Copy article link"
                title="Copy link"
                className="mt-1 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {copied ? (
                  <Check
                    className="h-4 w-4 text-emerald-600"
                    aria-hidden="true"
                  />
                ) : (
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `${article.title}${shareUrl ? ` ${shareUrl}` : ""}`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Share on WhatsApp"
                title="Share on WhatsApp"
                className="mt-1 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10"
              >
                WA
              </a>
            </aside>
          )}

          {/* Center Article Reading Column */}
          <article
            className={`space-y-6 ${
              focusMode ? "lg:col-span-8 lg:col-start-3" : "lg:col-span-7"
            }`}
          >
            <header className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/categories/${article.categorySlug}`}>
                  <Badge tone="crimson">{article.categoryName}</Badge>
                </Link>
                {article.isBreaking && (
                  <Badge tone="danger">Breaking Dispatch</Badge>
                )}
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {article.readTimeMinutes} min read
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)]">
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  {article.views.toLocaleString()} views
                </span>
              </div>

              <h1 className="font-serif text-3xl font-bold leading-[1.15] tracking-tight text-[var(--text-primary)] sm:text-[2.35rem]">
                {article.title}
              </h1>
              <p className="text-base sm:text-lg leading-relaxed text-[var(--text-secondary)]">
                {article.subtitle}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-4 border-y border-[var(--border-subtle)] py-3.5">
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
                      {article.authorRoleLabel} · Updated {article.publishedAt}
                    </p>
                  </div>
                </div>

                <Button
                  size="sm"
                  variant={followingAuthor ? "outline" : "primary"}
                  iconLeft={followingAuthor ? <Check /> : <Plus />}
                  onClick={() => void handleToggleFollowAuthor()}
                >
                  {followingAuthor ? "Following" : "Follow Author"}
                </Button>
              </div>
            </header>

            {/* Featured Hero Media (Video Dispatch &/or Cover Photograph) */}
            {mainLeadVideo && (
              <div className="space-y-2.5">
                {article.coverImage && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--brand-crimson)]">
                      <Video className="h-3.5 w-3.5" aria-hidden="true" />
                      Lead Story Media
                    </span>
                    <div className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setHeroMediaTab("video")}
                        className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 transition-colors ${
                          heroMediaTab === "video"
                            ? "bg-[#c81e2b] text-white"
                            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <Video className="h-3.5 w-3.5" aria-hidden="true" />
                        Video
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeroMediaTab("photo")}
                        className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 transition-colors ${
                          heroMediaTab === "photo"
                            ? "bg-[#0b192c] text-white"
                            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                        Cover Photo
                      </button>
                    </div>
                  </div>
                )}

                {heroMediaTab === "video" && (
                  <ArticleVideoPlayer
                    video={mainLeadVideo}
                    noMargin
                    posterUrl={article.coverImage}
                  />
                )}
              </div>
            )}

            {(!mainLeadVideo || heroMediaTab === "photo") && (
              <figure className="overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm">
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
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-black/50 px-3 py-1.5 text-xs font-medium backdrop-blur-xs">
                        <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                        {article.categoryName} Visual Desk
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
            )}

            {/* NDTV-Style Story Highlights Card */}
            {keyHighlights.length > 0 && (
              <div className="rounded-md border border-[var(--border-subtle)] border-l-4 border-l-[var(--brand-crimson)] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-xs">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[var(--brand-crimson)]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Key Highlights
                </div>
                <ul className="mt-2.5 space-y-2">
                  {keyHighlights.map((point, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 text-sm leading-relaxed text-[var(--text-primary)]"
                    >
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand-crimson)]" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Sanitized Structured Article Content + Inline Figures + Read Also Box */}
            <div
              className={`prose dark:prose-invert max-w-[68ch] prose-headings:font-serif prose-headings:font-semibold prose-blockquote:border-l-[var(--brand-crimson)] leading-[1.8] ${proseSizeClass} text-[var(--text-primary)]`}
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
                    <figure className="not-prose my-7 overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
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

                  {section.video && <ArticleVideoPlayer video={section.video} />}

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

                  {idx === 1 && related[0] && (
                    <div className="not-prose my-6">
                      <Link
                        href={`/articles/${related[0].categorySlug}/${related[0].slug}`}
                        className="group flex items-center gap-3.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-3.5 hover:border-[var(--brand-crimson)]/50 transition-colors"
                      >
                        <EditorialImage
                          src={related[0].coverImage}
                          alt={related[0].title}
                          fallbackGradient={related[0].accentGradient}
                          className="h-14 w-20 shrink-0 rounded-md"
                        />
                        <div className="min-w-0">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--brand-crimson)]">
                            Read Also
                          </span>
                          <p className="mt-0.5 line-clamp-2 text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                            {related[0].title}
                          </p>
                        </div>
                      </Link>
                    </div>
                  )}
                </React.Fragment>
              ))}

              {(() => {
                const inlineVideoUrls = new Set(
                  article.sections
                    .map((s) => s.video?.url)
                    .filter((u): u is string => Boolean(u)),
                );
                if (mainLeadVideo?.url) {
                  inlineVideoUrls.add(mainLeadVideo.url);
                }
                const extraVideos = (article.videos ?? []).filter(
                  (v) => !inlineVideoUrls.has(v.url),
                );
                if (extraVideos.length === 0) return null;
                return (
                  <div className="not-prose my-8 space-y-4">
                    <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
                      <span className="h-2 w-2 rounded-full bg-[#c81e2b]" />
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                        Video {extraVideos.length === 1 ? "Report" : "Reports"}
                      </h3>
                    </div>
                    <div className="space-y-4">
                      {extraVideos.map((vid, vIdx) => (
                        <ArticleVideoPlayer key={`${vid.url}-${vIdx}`} video={vid} compact />
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Clickable Story Topics / Tags */}
            {article.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Topics:
                </span>
                {article.tags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/search?q=${encodeURIComponent(tag)}`}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] transition-colors"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}

            {/* Engagement Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
              <div className="flex flex-wrap items-center gap-4 text-sm font-semibold text-[var(--text-secondary)]">
                <button
                  type="button"
                  onClick={() => void handleToggleLike()}
                  className={`inline-flex items-center gap-1.5 transition-colors hover:text-[var(--brand-crimson)] ${
                    liked ? "text-[var(--brand-crimson)]" : ""
                  }`}
                >
                  <Heart
                    className={`h-4 w-4 ${liked ? "fill-current" : ""}`}
                    aria-hidden="true"
                  />
                  {Math.max(0, article.likes + likeDelta)} Likes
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
                  className={`inline-flex items-center gap-1.5 transition-colors hover:text-[var(--brand-primary)] ${
                    bookmarked ? "text-[var(--brand-primary)]" : ""
                  }`}
                >
                  <Bookmark
                    className={`h-4 w-4 ${bookmarked ? "fill-current" : ""}`}
                    aria-hidden="true"
                  />
                  {bookmarked ? "Saved" : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="inline-flex items-center gap-1.5 hover:text-[var(--brand-primary)]"
                >
                  {copied ? (
                    <Check
                      className="h-4 w-4 text-emerald-600"
                      aria-hidden="true"
                    />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `${article.title}\n${shareUrl || ""}`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  WhatsApp
                </a>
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

            {/* Instagram / YouTube-Style Discussion Thread with Highlighted Editor Replies */}
            <section id="comments" className="space-y-5 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
                  Discussion ({comments.length})
                </h2>
                {!isAuthenticated && (
                  <Link
                    href={loginNextHref}
                    className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                  >
                    Sign in to comment, reply, or like &rarr;
                  </Link>
                )}
              </div>

              <form onSubmit={handleAddComment} className="flex gap-2">
                <label htmlFor="article-comment-input" className="sr-only">
                  Write a comment
                </label>
                <input
                  id="article-comment-input"
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={
                    isAuthenticated
                      ? "Write a thoughtful comment..."
                      : "Sign in to join the discussion..."
                  }
                  className="h-11 flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-base sm:text-sm text-[var(--text-primary)] focus:outline-2 focus:outline-[var(--brand-primary)]"
                />
                <Button
                  type="submit"
                  loading={postingComment}
                  iconRight={<Send />}
                >
                  Post
                </Button>
              </form>

              <div className="space-y-4">
                {comments.filter((c) => c.status === "VISIBLE").length === 0 ? (
                  <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-muted)]">
                    No comments yet. Be the first reader to start the discussion on this story.
                  </div>
                ) : (
                  comments
                  .filter((c) => c.status === "VISIBLE")
                  .map((cmt) => {
                    const allReplies = cmt.replies ?? [];
                    const editorReplies = allReplies.filter(
                      (r) => r.authorRole !== "READER",
                    );
                    const readerReplies = allReplies.filter(
                      (r) => r.authorRole === "READER",
                    );
                    const isExpanded = Boolean(expandedThreads[cmt.id]);
                    const isReplyingHere = replyTarget?.rootCommentId === cmt.id;

                    return (
                      <div
                        key={cmt.id}
                        className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--brand-primary)]/12 text-[11px] font-bold text-[var(--brand-primary)]">
                              {cmt.authorName.slice(0, 2).toUpperCase()}
                            </span>
                            <span className="text-sm font-bold text-[var(--text-primary)]">
                              {cmt.authorName}
                            </span>
                            {cmt.authorRole !== "READER" && (
                              <Badge tone="teal">
                                <ShieldCheck
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                Editor
                              </Badge>
                            )}
                            <span className="text-xs text-[var(--text-muted)]">
                              {cmt.createdAt}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            {user?.id && cmt.authorId === user.id && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCommentId(cmt.id);
                                    setEditingCommentText(cmt.content);
                                  }}
                                  className="text-xs text-[var(--text-muted)] hover:text-[var(--brand-primary)]"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteOwnComment(cmt.id)}
                                  className="text-xs text-[var(--text-muted)] hover:text-[var(--status-danger)]"
                                >
                                  Delete
                                </button>
                              </>
                            )}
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
                        </div>

                        {editingCommentId === cmt.id ? (
                          <form
                            onSubmit={(e) => void handleSaveCommentEdit(e, cmt.id)}
                            className="flex gap-2 pt-1"
                          >
                            <input
                              type="text"
                              value={editingCommentText}
                              onChange={(e) => setEditingCommentText(e.target.value)}
                              className="h-9 flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)]"
                            />
                            <Button
                              type="submit"
                              size="sm"
                              disabled={savingCommentEdit}
                            >
                              Save
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditingCommentId(null)}
                            >
                              Cancel
                            </Button>
                          </form>
                        ) : (
                          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                            {cmt.content}
                          </p>
                        )}

                        {/* Comment Actions: Like + Reply */}
                        <div className="flex flex-wrap items-center gap-4 pt-0.5 text-xs font-semibold text-[var(--text-muted)]">
                          <button
                            type="button"
                            onClick={() => void handleToggleCommentLike(cmt.id)}
                            aria-pressed={Boolean(cmt.likedByMe)}
                            className={`inline-flex items-center gap-1.5 transition-colors hover:text-[var(--brand-crimson)] ${
                              cmt.likedByMe ? "text-[var(--brand-crimson)]" : ""
                            }`}
                          >
                            <Heart
                              className={`h-3.5 w-3.5 ${
                                cmt.likedByMe ? "fill-current" : ""
                              }`}
                              aria-hidden="true"
                            />
                            <span>{cmt.likes}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setReplyTarget(
                                replyTarget?.targetCommentId === cmt.id
                                  ? null
                                  : {
                                      rootCommentId: cmt.id,
                                      targetCommentId: cmt.id,
                                      targetAuthorName: cmt.authorName,
                                    },
                              );
                              setReplyText("");
                            }}
                            className="inline-flex items-center gap-1 hover:text-[var(--brand-primary)] transition-colors"
                          >
                            <CornerDownRight
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Reply
                          </button>
                        </div>

                        {/* Highlighted Official Editor Replies — Always visible OUTSIDE collapsed user replies */}
                        {editorReplies.length > 0 && (
                          <div className="space-y-2 pt-1">
                            {editorReplies.map((rep) => (
                              <div
                                key={rep.id}
                                className="rounded-md border border-[var(--brand-teal)]/35 border-l-4 border-l-[var(--brand-teal)] bg-[var(--brand-teal)]/8 p-3.5 space-y-2"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-bold text-[var(--text-primary)]">
                                      {rep.authorName}
                                    </span>
                                    <Badge tone="teal">
                                      <ShieldCheck
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                      Editor Reply
                                    </Badge>
                                    {rep.replyToName && (
                                      <span className="text-[11px] font-medium text-[var(--text-muted)]">
                                        &rarr; @{rep.replyToName}
                                      </span>
                                    )}
                                    <span className="text-[11px] text-[var(--text-muted)]">
                                      {rep.createdAt}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openReportDialog(
                                        "comment",
                                        rep.id,
                                        rep.authorName,
                                      )
                                    }
                                    className="text-[11px] text-[var(--text-muted)] hover:text-[var(--status-danger)]"
                                  >
                                    Report
                                  </button>
                                </div>
                                <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--text-primary)]">
                                  {rep.content}
                                </p>
                                <div className="flex items-center gap-4 text-[11px] font-semibold text-[var(--text-muted)]">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleToggleCommentLike(rep.id)
                                    }
                                    className={`inline-flex items-center gap-1 hover:text-[var(--brand-crimson)] ${
                                      rep.likedByMe
                                        ? "text-[var(--brand-crimson)]"
                                        : ""
                                    }`}
                                  >
                                    <Heart
                                      className={`h-3 w-3 ${
                                        rep.likedByMe ? "fill-current" : ""
                                      }`}
                                      aria-hidden="true"
                                    />
                                    {rep.likes}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReplyTarget({
                                        rootCommentId: cmt.id,
                                        targetCommentId: rep.id,
                                        targetAuthorName: rep.authorName,
                                      });
                                      setReplyText("");
                                    }}
                                    className="inline-flex items-center gap-1 hover:text-[var(--brand-primary)]"
                                  >
                                    <CornerDownRight
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    Reply
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Collapsible Reader / Other-User Replies Count Button ("14 Replies") */}
                        {readerReplies.length > 0 && (
                          <div className="pt-1 space-y-2.5">
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              onClick={() =>
                                setExpandedThreads((prev) => ({
                                  ...prev,
                                  [cmt.id]: !isExpanded,
                                }))
                              }
                              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-bold text-[var(--brand-primary)] hover:bg-[var(--brand-primary)]/8 transition-colors"
                            >
                              {isExpanded ? (
                                <ChevronUp
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              ) : (
                                <ChevronDown
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )}
                              {isExpanded
                                ? `Hide ${readerReplies.length === 1 ? "reply" : `${readerReplies.length} replies`}`
                                : `View ${readerReplies.length} ${readerReplies.length === 1 ? "Reply" : "Replies"}`}
                            </button>

                            {isExpanded && (
                              <div className="ml-3 space-y-2.5 border-l-2 border-[var(--border-subtle)] pl-4">
                                {readerReplies.map((rep) => (
                                  <div
                                    key={rep.id}
                                    className="rounded-md bg-[var(--bg-surface-muted)]/60 p-3 space-y-1.5"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-xs font-bold text-[var(--text-primary)]">
                                          {rep.authorName}
                                        </span>
                                        {rep.replyToName && (
                                          <span className="text-[11px] font-medium text-[var(--brand-primary)]">
                                            @{rep.replyToName}
                                          </span>
                                        )}
                                        <span className="text-[11px] text-[var(--text-muted)]">
                                          {rep.createdAt}
                                        </span>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openReportDialog(
                                            "comment",
                                            rep.id,
                                            rep.authorName,
                                          )
                                        }
                                        className="text-[11px] text-[var(--text-muted)] hover:text-[var(--status-danger)]"
                                      >
                                        Report
                                      </button>
                                    </div>
                                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                                      {rep.content}
                                    </p>
                                    <div className="flex items-center gap-4 text-[11px] font-semibold text-[var(--text-muted)]">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleToggleCommentLike(rep.id)
                                        }
                                        className={`inline-flex items-center gap-1 hover:text-[var(--brand-crimson)] ${
                                          rep.likedByMe
                                            ? "text-[var(--brand-crimson)]"
                                            : ""
                                        }`}
                                      >
                                        <Heart
                                          className={`h-3 w-3 ${
                                            rep.likedByMe ? "fill-current" : ""
                                          }`}
                                          aria-hidden="true"
                                        />
                                        {rep.likes}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setReplyTarget({
                                            rootCommentId: cmt.id,
                                            targetCommentId: rep.id,
                                            targetAuthorName: rep.authorName,
                                          });
                                          setReplyText("");
                                        }}
                                        className="inline-flex items-center gap-1 hover:text-[var(--brand-primary)]"
                                      >
                                        <CornerDownRight
                                          className="h-3 w-3"
                                          aria-hidden="true"
                                        />
                                        Reply
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Inline Reply Composer for Comment or Reply */}
                        {isReplyingHere && replyTarget && (
                          <form
                            onSubmit={(e) => void handleSubmitReply(e)}
                            className="ml-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
                              <span>
                                Replying to{" "}
                                <strong className="text-[var(--text-primary)]">
                                  @{replyTarget.targetAuthorName}
                                </strong>
                              </span>
                              <button
                                type="button"
                                onClick={() => setReplyTarget(null)}
                                className="hover:text-[var(--text-primary)]"
                              >
                                Cancel
                              </button>
                            </div>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                autoFocus
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                placeholder={`Write a reply to ${replyTarget.targetAuthorName}...`}
                                className="h-9 flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] focus:outline-2 focus:outline-[var(--brand-primary)]"
                              />
                              <Button
                                type="submit"
                                size="sm"
                                loading={postingReply}
                                iconRight={<Send />}
                              >
                                Reply
                              </Button>
                            </div>
                          </form>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </article>

          {/* Right Share + Related News + Ad + Trending Rail */}
          {!focusMode && (
            <aside className="space-y-6 lg:col-span-4 lg:sticky lg:top-44 lg:self-start">
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                  Share this story
                </h3>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleCopyLink()}
                  >
                    {copied ? "Link Copied" : "Copy Link"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleShare()}
                  >
                    Share
                  </Button>
                  <a
                    href={`https://x.com/intent/tweet?text=${encodeURIComponent(article.title)}${
                      shareUrl ? `&url=${encodeURIComponent(shareUrl)}` : ""
                    }`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button variant="outline" size="sm">
                      Share on X
                    </Button>
                  </a>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `${article.title}${shareUrl ? `\n${shareUrl}` : ""}`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button variant="outline" size="sm">
                      WhatsApp
                    </Button>
                  </a>
                </div>
              </div>

              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
                <div className="border-b-2 border-[var(--brand-primary)] pb-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                    Related News
                  </h3>
                </div>
                <div className="divide-y divide-[var(--border-subtle)]">
                  {related.map((item) => (
                    <Link
                      key={item.id}
                      href={`/articles/${item.categorySlug}/${item.slug}`}
                      className="group flex items-start gap-3 py-3 first:pt-2 last:pb-0 transition-colors"
                    >
                      <EditorialImage
                        src={item.coverImage}
                        alt={item.title}
                        fallbackGradient={item.accentGradient}
                        className="h-16 w-20 shrink-0 rounded-md"
                        imgClassName="transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold tracking-wider text-[var(--brand-crimson)] uppercase">
                          {item.categoryName}
                        </span>
                        <p className="mt-0.5 line-clamp-2 text-xs font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                          {item.title}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>

              <AdSlot
                slot="ARTICLE_SIDEBAR"
                title="TrendingLines Pro Digest — Curated Policy & Markets Briefs"
                advertiser="Sponsored Partner"
              />

              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
                <div className="flex items-center justify-between border-b-2 border-[var(--brand-crimson)] pb-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                    <TrendingUp
                      className="h-3.5 w-3.5 text-[var(--brand-crimson)]"
                      aria-hidden="true"
                    />
                    Trending Now
                  </h3>
                </div>
                <ol className="divide-y divide-[var(--border-subtle)]">
                  {trending.slice(0, 5).map((item, idx) => (
                    <li
                      key={`art-trnd-${item.id}`}
                      className="py-2.5 first:pt-1.5 last:pb-0"
                    >
                      <Link
                        href={`/articles/${item.categorySlug}/${item.slug}`}
                        className="group flex items-start gap-2.5"
                      >
                        <span className="font-mono text-base font-extrabold leading-none text-[var(--brand-crimson)]/80 pt-0.5 w-4 shrink-0">
                          {idx + 1}
                        </span>
                        <span className="line-clamp-2 text-xs font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                          {item.title}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Sticky Mobile Action Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-4 py-2.5 shadow-lg lg:hidden">
        <div className="mx-auto flex max-w-md items-center justify-around text-xs font-semibold text-[var(--text-secondary)]">
          <button
            type="button"
            onClick={() => void handleToggleLike()}
            className={`inline-flex items-center gap-1.5 ${
              liked ? "text-[var(--brand-crimson)]" : ""
            }`}
          >
            <Heart
              className={`h-4 w-4 ${liked ? "fill-current" : ""}`}
              aria-hidden="true"
            />
            {Math.max(0, article.likes + likeDelta)}
          </button>
          <a href="#comments" className="inline-flex items-center gap-1.5">
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            {comments.length}
          </a>
          <button
            type="button"
            onClick={() => void handleToggleBookmark()}
            className={`inline-flex items-center gap-1.5 ${
              bookmarked ? "text-[var(--brand-primary)]" : ""
            }`}
          >
            <Bookmark
              className={`h-4 w-4 ${bookmarked ? "fill-current" : ""}`}
              aria-hidden="true"
            />
            {bookmarked ? "Saved" : "Save"}
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex items-center gap-1.5"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            ) : (
              <Share2 className="h-4 w-4" aria-hidden="true" />
            )}
            {copied ? "Copied" : "Share"}
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(
              `${article.title}${shareUrl ? `\n${shareUrl}` : ""}`,
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400"
          >
            WA
          </a>
        </div>
      </div>

      {actionToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-16 lg:bottom-6 z-[80] flex items-center gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-brand-navy)] px-4 py-2.5 text-xs font-medium text-white shadow-xl"
        >
          <span>{actionToast.text}</span>
          {actionToast.actionHref && actionToast.actionLabel && (
            <Link
              href={actionToast.actionHref}
              className="rounded bg-[var(--brand-crimson)] px-2 py-0.5 font-bold text-white hover:opacity-90"
            >
              {actionToast.actionLabel}
            </Link>
          )}
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setActionToast(null)}
            className="text-slate-300 hover:text-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );
}
