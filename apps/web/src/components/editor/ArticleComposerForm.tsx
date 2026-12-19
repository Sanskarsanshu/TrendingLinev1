"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bold,
  Calendar,
  Eye,
  EyeOff,
  Film,
  Heading2,
  ImagePlus,
  Images,
  Italic,
  Link2,
  List,
  Loader2,
  Plus,
  Quote,
  Save,
  Send,
  Trash2,
  Video,
} from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { ArticleVideoPlayer } from "@/components/shared/ArticleVideoPlayer";
import { CorbelSheet } from "@/components/ui/corbel-sales-dashboard";
import { useEditorStudio } from "@/components/editor/EditorStudioContext";
import { apiClient, ApiClientError, resolveMediaUrl } from "@/lib/api-client";
import {
  CATEGORIES,
  type ArticleFixture,
  type ArticleImageItem,
  type ArticleVideoItem,
} from "@/lib/mock-data";

export interface ArticleComposerFormProps {
  mode: "create" | "edit";
  articleId?: string;
}

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

type AllowedMime = (typeof ALLOWED_IMAGE_TYPES)[number];

interface GallerySlideDraft extends ArticleImageItem {
  id: string;
  sizeKb?: number;
}

interface VideoClipDraft extends ArticleVideoItem {
  id: string;
  sizeMb?: string;
}

const ALLOWED_VIDEO_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string" && reader.result) {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read image file."));
      }
    };
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
}

function parseBodyToSections(bodyText: string): ArticleFixture["sections"] {
  const blocks = bodyText
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const sections: ArticleFixture["sections"] = [];
  let current: ArticleFixture["sections"][number] = { paragraphs: [] };

  const flushIfNonEmpty = () => {
    if (
      current.heading ||
      current.paragraphs.length > 0 ||
      (current.bullets && current.bullets.length > 0) ||
      current.quote ||
      current.image ||
      current.video
    ) {
      sections.push(current);
      current = { paragraphs: [] };
    }
  };

  for (const block of blocks) {
    if (block.startsWith("## ")) {
      flushIfNonEmpty();
      current.heading = block.slice(3).trim();
      continue;
    }

    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length > 0 && lines.every((l) => l.startsWith("- "))) {
      current.bullets = [
        ...(current.bullets ?? []),
        ...lines.map((l) => l.slice(2).trim()),
      ];
      continue;
    }

    if (block.startsWith("> ")) {
      current.quote = block
        .split("\n")
        .map((l) => l.replace(/^>\s?/, "").trim())
        .join(" ");
      continue;
    }

    const vidMatch = block.match(/^!\[video:(.*?)\]\((.+?)\)$/);
    if (vidMatch) {
      const caption = (vidMatch[1] ?? "").trim() || "Editorial video dispatch";
      const url = (vidMatch[2] ?? "").trim();
      if (url) {
        if (current.video) {
          flushIfNonEmpty();
        }
        current.video = { url, caption };
      }
      continue;
    }

    const imgMatch = block.match(/^!\[(.*?)\]\((.+?)\)$/);
    if (imgMatch) {
      const caption = (imgMatch[1] ?? "").trim() || "Editorial photograph";
      const url = (imgMatch[2] ?? "").trim();
      if (url) {
        if (current.image) {
          flushIfNonEmpty();
        }
        current.image = { url, caption };
      }
      continue;
    }

    current.paragraphs.push(block);
  }

  flushIfNonEmpty();
  return sections;
}

function reconstructRawMarkdown(contentJson: unknown): string {
  if (!contentJson || typeof contentJson !== "object") return "";
  const obj = contentJson as {
    rawMarkdown?: unknown;
    sections?: ArticleFixture["sections"];
    content?: Array<{
      type?: string;
      text?: string;
      content?: Array<{ text?: string }>;
    }>;
  };

  if (typeof obj.rawMarkdown === "string" && obj.rawMarkdown.trim()) {
    return obj.rawMarkdown;
  }

  if (Array.isArray(obj.sections) && obj.sections.length > 0) {
    const parts: string[] = [];
    for (const sec of obj.sections) {
      if (sec.heading) parts.push(`## ${sec.heading}`);
      for (const p of sec.paragraphs ?? []) parts.push(p);
      if (sec.bullets && sec.bullets.length > 0) {
        parts.push(sec.bullets.map((b) => `- ${b}`).join("\n"));
      }
      if (sec.quote) parts.push(`> ${sec.quote}`);
      if (sec.image?.url) {
        parts.push(`![${sec.image.caption || "Photo"}](${sec.image.url})`);
      }
      if (sec.video?.url) {
        parts.push(
          `![video:${sec.video.caption || sec.video.title || "Video"}](${sec.video.url})`,
        );
      }
    }
    return parts.join("\n\n");
  }

  if (Array.isArray(obj.content)) {
    const lines: string[] = [];
    for (const node of obj.content) {
      if (typeof node.text === "string" && node.text.trim()) {
        lines.push(node.text.trim());
      } else if (Array.isArray(node.content)) {
        const line = node.content.map((c) => c.text ?? "").join("").trim();
        if (line) lines.push(line);
      }
    }
    return lines.join("\n\n");
  }

  return "";
}

export function ArticleComposerForm({
  mode,
  articleId,
}: ArticleComposerFormProps) {
  const router = useRouter();
  const { assignedCategories, isAuthenticated } = useAuth();
  const { toast, setArticles } = useEditorStudio();
  const bodyRef = React.useRef<HTMLTextAreaElement>(null);

  const [loadingArticle, setLoadingArticle] = React.useState(mode === "edit");
  const [articleStatus, setArticleStatus] = React.useState<string>("DRAFT");
  const [articleSlug, setArticleSlug] = React.useState<string>("");

  const [title, setTitle] = React.useState(
    mode === "create"
      ? "Zero-Trust API Gateways for Multi-Portal Newsrooms"
      : "",
  );
  const [subtitle, setSubtitle] = React.useState(
    mode === "create"
      ? "How server-side RBAC, rotating refresh families, and transactional outboxes eliminate editorial security drift."
      : "",
  );
  const [category, setCategory] = React.useState("technology");
  const [body, setBody] = React.useState(
    mode === "create"
      ? "Modern publishing platforms require strict isolation between public reader traffic, editorial studios, and platform administration.\n\n## Architecture Highlights\n\nBy enforcing category-scoped permissions on every API route and validating structured rich-text JSON, teams protect both reader trust and newsroom velocity.\n\n- Scoped permissions enforced across every editor endpoint\n- Server-side WebP optimization with automatic EXIF stripping\n\n> Editorial velocity only scales when security boundaries live on the server."
      : "",
  );
  const [seoTitle, setSeoTitle] = React.useState("");
  const [metaDesc, setMetaDesc] = React.useState(
    mode === "create"
      ? "Architecture patterns for secure multi-portal newsroom publishing with NestJS, PostgreSQL, and Next.js."
      : "",
  );
  const [scheduleAt, setScheduleAt] = React.useState("");
  const [format, setFormat] = React.useState<
    "standard" | "feature" | "photo-essay"
  >("standard");
  const [submitting, setSubmitting] = React.useState(false);

  const [featuredImageId, setFeaturedImageId] = React.useState<string | null>(
    null,
  );
  const [coverPreviewUrl, setCoverPreviewUrl] = React.useState<string | null>(
    null,
  );
  const [coverUrlInput, setCoverUrlInput] = React.useState("");
  const [coverCaption, setCoverCaption] = React.useState("");
  const [coverCredit, setCoverCredit] = React.useState("");
  const [uploadingCover, setUploadingCover] = React.useState(false);

  const [leadVideo, setLeadVideo] = React.useState<ArticleVideoItem | null>(
    null,
  );
  const [leadVideoUrlInput, setLeadVideoUrlInput] = React.useState("");
  const [uploadingLeadVideo, setUploadingLeadVideo] = React.useState(false);

  const [gallery, setGallery] = React.useState<GallerySlideDraft[]>([]);
  const [uploadingGallery, setUploadingGallery] = React.useState(false);
  const [galleryUrlInput, setGalleryUrlInput] = React.useState("");

  const [videos, setVideos] = React.useState<VideoClipDraft[]>([]);
  const [uploadingVideos, setUploadingVideos] = React.useState(false);
  const [videoUrlInput, setVideoUrlInput] = React.useState("");

  const [previewOpen, setPreviewOpen] = React.useState(false);

  const selectableCategories =
    assignedCategories.length > 0
      ? assignedCategories
      : CATEGORIES.map((c) => ({ id: c.id, name: c.name, slug: c.slug }));

  React.useEffect(() => {
    if (
      mode === "create" &&
      assignedCategories.length > 0 &&
      !assignedCategories.some((c) => c.slug === category)
    ) {
      setCategory(assignedCategories[0]!.slug);
    }
  }, [assignedCategories, category, mode]);

  React.useEffect(() => {
    if (mode !== "edit" || !articleId || !isAuthenticated) {
      setLoadingArticle(false);
      return;
    }
    let active = true;
    setLoadingArticle(true);
    apiClient.editor
      .getArticle(articleId)
      .then((art) => {
        if (!active) return;
        setTitle(art.title);
        setSubtitle(art.subtitle ?? "");
        setCategory(art.primaryCategory.slug);
        setArticleStatus(art.status);
        setArticleSlug(art.slug);
        setSeoTitle(art.seoTitle ?? "");
        setMetaDesc(art.metaDescription ?? art.excerpt ?? "");
        setFeaturedImageId(art.featuredImageId);

        const cJson = (art.contentJson ?? {}) as {
          format?: "standard" | "feature" | "photo-essay";
          coverImage?: string;
          coverCaption?: string;
          coverCredit?: string;
          leadVideo?: ArticleVideoItem;
          gallery?: ArticleImageItem[];
          videos?: ArticleVideoItem[];
        };

        const resolvedCover =
          resolveMediaUrl(art.featuredImage?.publicUrl) ??
          resolveMediaUrl(cJson.coverImage) ??
          null;
        setCoverPreviewUrl(resolvedCover);
        setCoverCaption(
          cJson.coverCaption ??
            art.featuredImage?.caption ??
            art.featuredImage?.altText ??
            "",
        );
        setCoverCredit(cJson.coverCredit ?? "");
        if (
          cJson.format === "standard" ||
          cJson.format === "feature" ||
          cJson.format === "photo-essay"
        ) {
          setFormat(cJson.format);
        }
        if (Array.isArray(cJson.gallery)) {
          setGallery(
            cJson.gallery
              .filter((g) => g && typeof g.url === "string" && g.url.trim())
              .map((g, idx) => ({
                id: `slide-${idx}-${Date.now()}`,
                url: resolveMediaUrl(g.url) ?? g.url,
                caption: g.caption ?? "",
                ...(g.credit ? { credit: g.credit } : {}),
                ...(g.label ? { label: g.label } : {}),
              })),
          );
        }
        if (cJson.leadVideo && typeof cJson.leadVideo.url === "string" && cJson.leadVideo.url.trim()) {
          setLeadVideo({
            url: resolveMediaUrl(cJson.leadVideo.url) ?? cJson.leadVideo.url,
            caption: cJson.leadVideo.caption ?? "",
            ...(cJson.leadVideo.title ? { title: cJson.leadVideo.title } : {}),
            ...(cJson.leadVideo.credit ? { credit: cJson.leadVideo.credit } : {}),
            ...(cJson.leadVideo.mimeType ? { mimeType: cJson.leadVideo.mimeType } : {}),
          });
        }
        if (Array.isArray(cJson.videos)) {
          setVideos(
            cJson.videos
              .filter((v) => v && typeof v.url === "string" && v.url.trim())
              .map((v, idx) => ({
                id: `video-${idx}-${Date.now()}`,
                url: resolveMediaUrl(v.url) ?? v.url,
                caption: v.caption ?? "",
                ...(v.title ? { title: v.title } : {}),
                ...(v.credit ? { credit: v.credit } : {}),
                ...(v.mimeType ? { mimeType: v.mimeType } : {}),
              })),
          );
        }
        setBody(reconstructRawMarkdown(art.contentJson));
      })
      .catch((err) => {
        if (!active) return;
        toast(
          err instanceof ApiClientError
            ? err.message
            : "Could not load article for editing.",
        );
      })
      .finally(() => {
        if (active) setLoadingArticle(false);
      });

    return () => {
      active = false;
    };
  }, [mode, articleId, isAuthenticated, toast]);

  const computedSlug =
    articleSlug ||
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-");

  const wordCount = React.useMemo(
    () => body.trim().split(/\s+/).filter(Boolean).length,
    [body],
  );

  const previewSections = React.useMemo(() => parseBodyToSections(body), [body]);

  const buildContentJson = () => {
    const sections = parseBodyToSections(body);
    const cleanedGallery: ArticleImageItem[] = gallery
      .filter((item) => item.url.trim())
      .map((item, idx) => ({
        url: item.url.trim(),
        caption: item.caption.trim() || `Photo ${idx + 1} — ${title}`,
        ...(item.label?.trim() ? { label: item.label.trim() } : {}),
        ...(item.credit?.trim() ? { credit: item.credit.trim() } : {}),
      }));

    const cleanedVideos: ArticleVideoItem[] = videos
      .filter((item) => item.url.trim())
      .map((item, idx) => ({
        url: item.url.trim(),
        caption: item.caption.trim() || `Video clip ${idx + 1} — ${title}`,
        ...(item.title?.trim() ? { title: item.title.trim() } : {}),
        ...(item.credit?.trim() ? { credit: item.credit.trim() } : {}),
        ...(item.mimeType?.trim() ? { mimeType: item.mimeType.trim() } : {}),
      }));

    return {
      type: "doc",
      format,
      rawMarkdown: body,
      ...(coverPreviewUrl ? { coverImage: coverPreviewUrl } : {}),
      ...(coverCaption.trim() ? { coverCaption: coverCaption.trim() } : {}),
      ...(coverCredit.trim() ? { coverCredit: coverCredit.trim() } : {}),
      ...(leadVideo?.url?.trim()
        ? {
            leadVideo: {
              url: leadVideo.url.trim(),
              caption: leadVideo.caption.trim() || title || "Lead Story Video",
              ...(leadVideo.title?.trim() ? { title: leadVideo.title.trim() } : {}),
              ...(leadVideo.credit?.trim() ? { credit: leadVideo.credit.trim() } : {}),
              ...(leadVideo.mimeType?.trim()
                ? { mimeType: leadVideo.mimeType.trim() }
                : {}),
            },
          }
        : {}),
      ...(cleanedGallery.length > 0 ? { gallery: cleanedGallery } : {}),
      ...(cleanedVideos.length > 0 ? { videos: cleanedVideos } : {}),
      ...(sections.length > 0 ? { sections } : {}),
      content: body
        .split(/\n\n+/)
        .filter((p) => p.trim())
        .map((para) => ({
          type: "paragraph",
          content: [{ type: "text", text: para.trim() }],
        })),
    };
  };

  const insertSnippet = (snippet: string, label: string) => {
    const el = bodyRef.current;
    if (!el) {
      setBody((prev) => `${prev}${prev.endsWith("\n") ? "" : "\n\n"}${snippet}`);
      toast(`${label} inserted`);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = `${body.slice(0, start)}${snippet}${body.slice(end)}`;
    setBody(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const caret = start + snippet.length;
      el.setSelectionRange(caret, caret);
    });
    toast(`${label} inserted`);
  };

  const handleSaveOrPublish = async (action: "draft" | "publish" | "update") => {
    const chosenCat = selectableCategories.find((c) => c.slug === category);
    const catName = chosenCat?.name ?? "Technology";

    if (!isAuthenticated) {
      const nextStatus =
        action === "draft" ? "DRAFT" : scheduleAt ? "SCHEDULED" : "PUBLISHED";
      setArticles((prev) => [
        {
          id: `local-${Date.now()}`,
          title: title.trim() || "Untitled Story",
          slug: computedSlug || "untitled",
          categorySlug: category,
          categoryName: catName,
          status: nextStatus,
          views: 0,
          wordCount,
          updatedLabel: "Just now",
          scheduledLabel: scheduleAt
            ? new Date(scheduleAt).toLocaleString()
            : undefined,
        },
        ...prev,
      ]);
      toast(
        action === "draft"
          ? "Draft saved to Studio queue (preview mode)"
          : "Saved in Studio queue (preview mode)",
      );
      return;
    }

    if (!chosenCat) {
      toast("No assigned category selected");
      return;
    }
    if (title.trim().length < 5) {
      toast("Headline must be at least 5 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const contentJson = buildContentJson();

      if (mode === "edit" && articleId) {
        const updated = await apiClient.editor.updateArticle(articleId, {
          title,
          subtitle: subtitle || null,
          excerpt: metaDesc || null,
          contentJson,
          primaryCategoryId: chosenCat.id,
          ...(featuredImageId ? { featuredImageId } : {}),
          seoTitle: seoTitle || null,
          metaDescription: metaDesc || null,
          changeNote: "Updated via Editor Studio Composer",
        });

        let finalStatus = updated.status;
        if (action === "publish") {
          if (scheduleAt) {
            await apiClient.editor.scheduleArticle(
              articleId,
              new Date(scheduleAt).toISOString(),
            );
            finalStatus = "SCHEDULED";
            toast(`Scheduled (${updated.slug})`);
          } else {
            await apiClient.editor.publishArticle(articleId);
            finalStatus = "PUBLISHED";
            toast("Article updated & published live");
          }
        } else {
          toast(`Changes saved (${updated.slug})`);
        }
        setArticleStatus(finalStatus);
        setArticleSlug(updated.slug);
        setArticles((prev) =>
          prev.map((a) =>
            a.id === articleId
              ? {
                  ...a,
                  title,
                  slug: updated.slug,
                  categorySlug: chosenCat.slug,
                  categoryName: chosenCat.name,
                  status: finalStatus as typeof a.status,
                  wordCount,
                  updatedLabel: "Just now",
                }
              : a,
          ),
        );
        return;
      }

      const created = await apiClient.editor.createArticle({
        title,
        subtitle,
        excerpt: metaDesc,
        contentJson,
        primaryCategoryId: chosenCat.id,
        ...(featuredImageId ? { featuredImageId } : {}),
        seoTitle: seoTitle || undefined,
        metaDescription: metaDesc || undefined,
      });

      let finalStatus: "DRAFT" | "SCHEDULED" | "PUBLISHED" = "DRAFT";
      if (action === "publish") {
        if (scheduleAt) {
          await apiClient.editor.scheduleArticle(
            created.id,
            new Date(scheduleAt).toISOString(),
          );
          finalStatus = "SCHEDULED";
          toast(`Scheduled (${created.slug})`);
        } else {
          await apiClient.editor.publishArticle(created.id);
          finalStatus = "PUBLISHED";
          toast("Published live & subscriber notifications queued");
        }
      } else {
        toast(`Draft saved + Revision #1 recorded (${created.slug})`);
      }

      setArticles((prev) => [
        {
          id: created.id,
          title,
          slug: created.slug,
          categorySlug: chosenCat.slug,
          categoryName: chosenCat.name,
          status: finalStatus,
          views: 0,
          wordCount,
          updatedLabel: "Just now",
          scheduledLabel: scheduleAt
            ? new Date(scheduleAt).toLocaleString()
            : undefined,
        },
        ...prev,
      ]);

      router.replace(`/editor/articles/${created.id}/edit`);
    } catch (err) {
      toast(
        err instanceof ApiClientError
          ? err.message
          : "Failed to save article.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnpublish = async () => {
    if (mode !== "edit" || !articleId || !isAuthenticated) return;
    setSubmitting(true);
    try {
      await apiClient.editor.unpublishArticle(articleId);
      setArticleStatus("UNPUBLISHED");
      toast("Article unpublished and removed from public feeds.");
    } catch (err) {
      toast(
        err instanceof ApiClientError
          ? err.message
          : "Could not unpublish article.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const validateImageFile = (file: File): file is File & { type: AllowedMime } => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type as AllowedMime)) {
      toast(`${file.name}: Only JPEG, PNG, WEBP, or GIF images are allowed.`);
      return false;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast(`${file.name}: Image must be 5 MB or smaller.`);
      return false;
    }
    return true;
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !validateImageFile(file)) return;

    setUploadingCover(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      setCoverPreviewUrl(dataUrl);

      if (!isAuthenticated) {
        toast("Cover preview loaded locally");
        return;
      }

      const asset = await apiClient.editor.uploadMediaFile({
        filename: file.name,
        mimeType: file.type,
        dataBase64: dataUrl,
        altText: coverCaption.trim() || title,
        caption: coverCaption.trim() || undefined,
      });
      setFeaturedImageId(asset.id);
      setCoverPreviewUrl(resolveMediaUrl(asset.publicUrl) ?? dataUrl);
      toast(
        `Cover optimized to WebP (${Math.max(1, Math.round(asset.sizeBytes / 1024))} KB)`,
      );
    } catch (err) {
      toast(
        err instanceof ApiClientError ? err.message : "Image upload failed.",
      );
    } finally {
      setUploadingCover(false);
    }
  };

  const handleGalleryFilesUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    setUploadingGallery(true);
    let addedCount = 0;
    try {
      for (const file of files) {
        if (!validateImageFile(file)) continue;
        const dataUrl = await fileToDataUrl(file);
        let storedUrl = dataUrl;
        let sizeKb = Math.max(1, Math.round(file.size / 1024));

        if (isAuthenticated) {
          const asset = await apiClient.editor.uploadMediaFile({
            filename: file.name,
            mimeType: file.type,
            dataBase64: dataUrl,
            altText: file.name.replace(/\.[^.]+$/, ""),
          });
          storedUrl = resolveMediaUrl(asset.publicUrl) ?? dataUrl;
          sizeKb = Math.max(1, Math.round(asset.sizeBytes / 1024));
        }

        const baseLabel = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
        setGallery((prev) => [
          ...prev,
          {
            id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            url: storedUrl,
            label: baseLabel.slice(0, 40),
            caption: baseLabel,
            credit: "TrendingLines Visual Desk",
            sizeKb,
          },
        ]);
        addedCount += 1;
      }
      if (addedCount > 0) {
        toast(
          `${addedCount} gallery ${addedCount === 1 ? "photo" : "photos"} added & optimized`,
        );
      }
    } catch (err) {
      toast(
        err instanceof ApiClientError
          ? err.message
          : "Gallery upload encountered an error.",
      );
    } finally {
      setUploadingGallery(false);
    }
  };

  const handleAddGalleryUrl = () => {
    const trimmed = galleryUrlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith("/")) {
      toast("Enter a valid https:// image URL.");
      return;
    }
    setGallery((prev) => [
      ...prev,
      {
        id: `slide-${Date.now()}`,
        url: resolveMediaUrl(trimmed) ?? trimmed,
        label: `Plate ${prev.length + 1}`,
        caption: title || "Editorial photograph",
        credit: "External Visual Credit",
      },
    ]);
    setGalleryUrlInput("");
    toast("Photo slide added to gallery");
  };

  const handleApplyCoverUrl = () => {
    const trimmed = coverUrlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith("/")) {
      toast("Enter a valid https:// cover URL.");
      return;
    }
    setCoverPreviewUrl(resolveMediaUrl(trimmed) ?? trimmed);
    setFeaturedImageId(null);
    setCoverUrlInput("");
    toast("Cover image URL applied");
  };

  const moveGallerySlide = (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= gallery.length) return;
    setGallery((prev) => {
      const next = [...prev];
      const itemA = next[index];
      const itemB = next[targetIdx];
      if (!itemA || !itemB) return prev;
      next[index] = itemB;
      next[targetIdx] = itemA;
      return next;
    });
  };

  const validateVideoFile = (file: File): boolean => {
    const lower = file.name.toLowerCase();
    const extAllowed =
      lower.endsWith(".mp4") || lower.endsWith(".webm") || lower.endsWith(".mov");
    const mimeAllowed = (ALLOWED_VIDEO_TYPES as readonly string[]).includes(
      file.type,
    );
    if (!mimeAllowed && !extAllowed) {
      toast(`${file.name}: Only MP4, WebM, or MOV video files are allowed.`);
      return false;
    }
    if (file.size > 50 * 1024 * 1024) {
      toast(`${file.name}: Video must be 50 MB or smaller.`);
      return false;
    }
    return true;
  };

  const handleVideoFilesUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    setUploadingVideos(true);
    let addedCount = 0;
    try {
      for (const file of files) {
        if (!validateVideoFile(file)) continue;
        const baseLabel = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
        let storedUrl = URL.createObjectURL(file);
        let mimeType = file.type || "video/mp4";
        let sizeBytes = file.size;

        if (isAuthenticated) {
          const asset = await apiClient.editor.uploadVideoFile(file, {
            altText: baseLabel.slice(0, 140),
            caption: baseLabel,
          });
          storedUrl = resolveMediaUrl(asset.publicUrl) ?? storedUrl;
          mimeType = asset.mimeType || mimeType;
          sizeBytes = asset.sizeBytes || sizeBytes;
        }

        const sizeMb = (sizeBytes / (1024 * 1024)).toFixed(1);
        const draftItem: VideoClipDraft = {
          id: `video-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url: storedUrl,
          title: baseLabel.slice(0, 60),
          caption: baseLabel,
          credit: "TrendingLines Video Desk",
          mimeType,
          sizeMb,
        };
        setVideos((prev) => [...prev, draftItem]);
        setLeadVideo((currentLead) => currentLead ?? draftItem);
        addedCount += 1;
      }
      if (addedCount > 0) {
        toast(
          `${addedCount} ${addedCount === 1 ? "video" : "videos"} uploaded & set in story`,
        );
      }
    } catch (err) {
      toast(
        err instanceof ApiClientError
          ? err.message
          : "Video upload encountered an error.",
      );
    } finally {
      setUploadingVideos(false);
    }
  };

  const handleAddVideoUrl = () => {
    const trimmed = videoUrlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith("/")) {
      toast(
        "Enter a valid https:// video URL (YouTube, Vimeo, Dailymotion, Instagram, Drive, or MP4).",
      );
      return;
    }
    const newItem: VideoClipDraft = {
      id: `video-${Date.now()}`,
      url: resolveMediaUrl(trimmed) ?? trimmed,
      title: `Video Report ${videos.length + 1}`,
      caption: title || "Editorial video briefing",
      credit: "TrendingLines Broadcast Desk",
    };
    setVideos((prev) => [...prev, newItem]);
    setLeadVideo((currentLead) => currentLead ?? newItem);
    setVideoUrlInput("");
    toast("Video added to story & main lead slot");
  };

  const handleLeadVideoFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !validateVideoFile(file)) return;

    setUploadingLeadVideo(true);
    try {
      const baseLabel = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
      let storedUrl = URL.createObjectURL(file);
      let mimeType = file.type || "video/mp4";

      if (isAuthenticated) {
        const asset = await apiClient.editor.uploadVideoFile(file, {
          altText: baseLabel.slice(0, 140),
          caption: coverCaption.trim() || baseLabel,
        });
        storedUrl = resolveMediaUrl(asset.publicUrl) ?? storedUrl;
        mimeType = asset.mimeType || mimeType;
      }

      setLeadVideo({
        url: storedUrl,
        title: title.trim() || baseLabel.slice(0, 60),
        caption: coverCaption.trim() || baseLabel,
        credit: coverCredit.trim() || "TrendingLines Video Desk",
        mimeType,
      });
      toast("Main lead video uploaded & attached");
    } catch (err) {
      toast(
        err instanceof ApiClientError ? err.message : "Lead video upload failed.",
      );
    } finally {
      setUploadingLeadVideo(false);
    }
  };

  const handleApplyLeadVideoUrl = () => {
    const trimmed = leadVideoUrlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith("/")) {
      toast(
        "Enter a valid https:// video link (YouTube, Vimeo, Dailymotion, Google Drive, Instagram, Facebook, or MP4).",
      );
      return;
    }
    setLeadVideo({
      url: resolveMediaUrl(trimmed) ?? trimmed,
      title: title.trim() || "Lead Video Report",
      caption: coverCaption.trim() || title || "Editorial video briefing",
      credit: coverCredit.trim() || "Video Desk",
    });
    setLeadVideoUrlInput("");
    toast("Main lead video URL applied");
  };

  const moveVideoItem = (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= videos.length) return;
    setVideos((prev) => {
      const next = [...prev];
      const itemA = next[index];
      const itemB = next[targetIdx];
      if (!itemA || !itemB) return prev;
      next[index] = itemB;
      next[targetIdx] = itemA;
      return next;
    });
  };

  if (loadingArticle) {
    return (
      <div className="cb-pane flex min-h-[280px] flex-col items-center justify-center gap-3 p-8 text-center">
        <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
        <p className="text-sm font-semibold">Loading article into Composer&hellip;</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/editor/articles"
          className="cb-btn cb-btn-ghost cb-btn-sm"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          All Articles
        </Link>
        {mode === "edit" && (
          <div className="flex items-center gap-2 text-xs">
            <span className="cb-well rounded-full px-3 py-1 font-semibold">
              Status: {articleStatus}
            </span>
            {articleStatus === "PUBLISHED" && (
              <Link
                href={`/articles/${category}/${computedSlug}`}
                className="cb-btn cb-btn-sm"
              >
                <Eye size={13} aria-hidden="true" />
                View Live Story
              </Link>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left Main Editor */}
        <div className="space-y-4 lg:col-span-8">
          <section className="cb-pane space-y-4 p-5 max-sm:p-4">
            <div className="space-y-1.5">
              <label
                htmlFor="composer-title"
                className="cb-faint block text-[11px] font-bold uppercase tracking-wider"
              >
                Headline
              </label>
              <input
                id="composer-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="cb-input !h-12 font-serif !text-xl font-semibold"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="composer-subtitle"
                className="cb-faint block text-[11px] font-bold uppercase tracking-wider"
              >
                Subtitle / Standfirst
              </label>
              <input
                id="composer-subtitle"
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="cb-input text-[13.5px]"
              />
            </div>

            {/* Editor Toolbar */}
            <div className="cb-well flex flex-wrap items-center gap-1 rounded-[14px] p-1.5">
              {[
                { label: "Heading 2", icon: Heading2, snippet: "\n\n## Section Heading\n" },
                { label: "Bold", icon: Bold, snippet: " **key point**" },
                { label: "Italic", icon: Italic, snippet: " *emphasis*" },
                { label: "Bullet List", icon: List, snippet: "\n- Key takeaway" },
                { label: "Blockquote", icon: Quote, snippet: "\n\n> Editorial quote\n" },
                {
                  label: "Insert Link",
                  icon: Link2,
                  snippet: " [source](https://trendinglines.com)",
                },
              ].map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.label}
                    type="button"
                    aria-label={tool.label}
                    title={tool.label}
                    onClick={() => insertSnippet(tool.snippet, tool.label)}
                    className="cb-muted inline-flex h-8 w-8 items-center justify-center rounded-[10px] transition-colors hover:bg-[var(--cb-glass-3)] hover:text-[var(--cb-text)]"
                  >
                    <Icon size={15} aria-hidden="true" />
                  </button>
                );
              })}
              <span className="cb-faint ml-auto px-2.5 text-[11px] font-semibold">
                {wordCount} words · Structured JSON + Markdown
              </span>
            </div>

            <label htmlFor="composer-body" className="sr-only">
              Article body
            </label>
            <textarea
              ref={bodyRef}
              id="composer-body"
              rows={12}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write paragraphs separated by blank lines. Use ## for headings, - for bullets, > for quotes, or click 'Insert Inline' on any gallery photo below."
              className="w-full rounded-[16px] bg-[var(--cb-glass-2)] p-4 text-[15px] leading-relaxed text-[var(--cb-text)] shadow-[inset_0_0_0_1px_var(--cb-line-2)] placeholder:text-[var(--cb-faint)] focus:outline-none focus:shadow-[inset_0_0_0_1.5px_var(--cb-text)]"
            />
          </section>

          {/* Multi-Photo Visual Dossier / Gallery Builder */}
          <section className="cb-pane space-y-4 p-5 max-sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                  <Images size={16} aria-hidden="true" />
                  Multi-Photo Article Gallery (Visual Dossier)
                </h2>
                <p className="cb-faint mt-0.5 text-xs">
                  Add multiple photographs to enable the interactive Slide Essay, Contact Sheet, and Fullscreen Lightbox on the Reader page.
                </p>
              </div>
              <label className="cb-btn cb-btn-sm cursor-pointer">
                <ImagePlus size={14} aria-hidden="true" />
                <span>
                  {uploadingGallery ? "Optimizing WebP..." : "Upload Photos"}
                </span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => void handleGalleryFilesUpload(e)}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="url"
                aria-label="Add gallery photo by URL"
                value={galleryUrlInput}
                onChange={(e) => setGalleryUrlInput(e.target.value)}
                placeholder="Or paste https://... image URL"
                className="cb-input flex-1 text-xs"
              />
              <button
                type="button"
                onClick={handleAddGalleryUrl}
                className="cb-btn cb-btn-sm shrink-0"
              >
                <Plus size={14} aria-hidden="true" />
                Add URL Slide
              </button>
            </div>

            {gallery.length === 0 ? (
              <div className="cb-well rounded-[14px] border border-dashed border-[var(--cb-line-2)] p-6 text-center text-xs cb-faint">
                No gallery slides attached yet. Upload 2 or more photographs to publish a multi-photo Visual Dossier.
              </div>
            ) : (
              <div className="space-y-3">
                {gallery.map((slide, idx) => (
                  <div
                    key={slide.id}
                    className="cb-well grid gap-3 rounded-[16px] p-3.5 sm:grid-cols-[120px_1fr]"
                  >
                    <div className="relative aspect-[16/10] overflow-hidden rounded-[10px] border border-[var(--cb-line)] sm:aspect-[4/3]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={slide.url}
                        alt={slide.caption || `Gallery slide ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute top-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          aria-label={`Slide ${idx + 1} label`}
                          value={slide.label ?? ""}
                          onChange={(e) =>
                            setGallery((prev) =>
                              prev.map((s) =>
                                s.id === slide.id
                                  ? { ...s, label: e.target.value }
                                  : s,
                              ),
                            )
                          }
                          placeholder="Short plate label (e.g. Lab Bench)"
                          className="cb-input !h-8 text-xs"
                        />
                        <input
                          type="text"
                          aria-label={`Slide ${idx + 1} credit`}
                          value={slide.credit ?? ""}
                          onChange={(e) =>
                            setGallery((prev) =>
                              prev.map((s) =>
                                s.id === slide.id
                                  ? { ...s, credit: e.target.value }
                                  : s,
                              ),
                            )
                          }
                          placeholder="Photo credit"
                          className="cb-input !h-8 text-xs"
                        />
                      </div>
                      <input
                        type="text"
                        aria-label={`Slide ${idx + 1} caption`}
                        value={slide.caption}
                        onChange={(e) =>
                          setGallery((prev) =>
                            prev.map((s) =>
                              s.id === slide.id
                                ? { ...s, caption: e.target.value }
                                : s,
                            ),
                          )
                        }
                        placeholder="Editorial photograph caption"
                        className="cb-input !h-8 text-xs"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveGallerySlide(idx, -1)}
                            aria-label="Move slide up"
                            className="cb-btn cb-btn-sm disabled:opacity-40"
                          >
                            <ArrowUp size={12} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === gallery.length - 1}
                            onClick={() => moveGallerySlide(idx, 1)}
                            aria-label="Move slide down"
                            className="cb-btn cb-btn-sm disabled:opacity-40"
                          >
                            <ArrowDown size={12} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              insertSnippet(
                                `\n\n![${slide.caption || slide.label || "Editorial photo"}](${slide.url})\n`,
                                "Inline photo",
                              )
                            }
                            className="cb-btn cb-btn-sm"
                          >
                            Insert Inline
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          {slide.sizeKb && (
                            <span className="cb-faint font-mono text-[10px]">
                              {slide.sizeKb} KB WebP
                            </span>
                          )}
                          <button
                            type="button"
                            aria-label="Remove slide"
                            onClick={() =>
                              setGallery((prev) =>
                                prev.filter((s) => s.id !== slide.id),
                              )
                            }
                            className="cb-btn cb-btn-ghost cb-btn-sm text-red-500"
                          >
                            <Trash2 size={13} aria-hidden="true" />
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Video Reports & Clips Uploader */}
          <section className="cb-pane space-y-4 p-5 max-sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                  <Film size={16} aria-hidden="true" />
                  Article Videos &amp; Clips (MP4, WebM, MOV)
                </h2>
                <p className="cb-faint mt-0.5 text-xs">
                  Upload newsroom video reports (up to 50 MB each) or attach YouTube/Vimeo/MP4 URLs. Insert clips inline or attach below the lead.
                </p>
              </div>
              <label className="cb-btn cb-btn-sm cursor-pointer">
                <Video size={14} aria-hidden="true" />
                <span>
                  {uploadingVideos ? "Uploading Video..." : "Upload Video"}
                </span>
                <input
                  type="file"
                  multiple
                  accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                  onChange={(e) => void handleVideoFilesUpload(e)}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="url"
                aria-label="Add video by URL"
                value={videoUrlInput}
                onChange={(e) => setVideoUrlInput(e.target.value)}
                placeholder="Or paste https://... (.mp4, .webm, YouTube, or Vimeo URL)"
                className="cb-input flex-1 text-xs"
              />
              <button
                type="button"
                onClick={handleAddVideoUrl}
                className="cb-btn cb-btn-sm shrink-0"
              >
                <Plus size={14} aria-hidden="true" />
                Add Video URL
              </button>
            </div>

            {videos.length === 0 ? (
              <div className="cb-well rounded-[14px] border border-dashed border-[var(--cb-line-2)] p-6 text-center text-xs cb-faint">
                No videos attached yet. Upload an MP4/WebM/MOV clip or paste a video link to embed in the story.
              </div>
            ) : (
              <div className="space-y-3">
                {videos.map((vid, idx) => (
                  <div
                    key={vid.id}
                    className="cb-well grid gap-3 rounded-[16px] p-3.5 sm:grid-cols-[200px_1fr]"
                  >
                    <div className="overflow-hidden rounded-[10px] border border-[var(--cb-line)] bg-black">
                      <ArticleVideoPlayer video={vid} compact />
                    </div>

                    <div className="space-y-2">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          aria-label={`Video ${idx + 1} title`}
                          value={vid.title ?? ""}
                          onChange={(e) =>
                            setVideos((prev) =>
                              prev.map((v) =>
                                v.id === vid.id ? { ...v, title: e.target.value } : v,
                              ),
                            )
                          }
                          placeholder="Video headline / label"
                          className="cb-input !h-8 text-xs"
                        />
                        <input
                          type="text"
                          aria-label={`Video ${idx + 1} credit`}
                          value={vid.credit ?? ""}
                          onChange={(e) =>
                            setVideos((prev) =>
                              prev.map((v) =>
                                v.id === vid.id ? { ...v, credit: e.target.value } : v,
                              ),
                            )
                          }
                          placeholder="Video credit (e.g. Bureau Camera)"
                          className="cb-input !h-8 text-xs"
                        />
                      </div>
                      <input
                        type="text"
                        aria-label={`Video ${idx + 1} caption`}
                        value={vid.caption}
                        onChange={(e) =>
                          setVideos((prev) =>
                            prev.map((v) =>
                              v.id === vid.id ? { ...v, caption: e.target.value } : v,
                            ),
                          )
                        }
                        placeholder="Video description / caption"
                        className="cb-input !h-8 text-xs"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveVideoItem(idx, -1)}
                            aria-label="Move video up"
                            className="cb-btn cb-btn-sm disabled:opacity-40"
                          >
                            <ArrowUp size={12} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === videos.length - 1}
                            onClick={() => moveVideoItem(idx, 1)}
                            aria-label="Move video down"
                            className="cb-btn cb-btn-sm disabled:opacity-40"
                          >
                            <ArrowDown size={12} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setLeadVideo({
                                url: vid.url,
                                title: vid.title,
                                caption: vid.caption,
                                credit: vid.credit,
                                mimeType: vid.mimeType,
                              });
                              toast("Set as main story hero video");
                            }}
                            className={`cb-btn cb-btn-sm ${
                              leadVideo?.url === vid.url
                                ? "bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)] font-semibold"
                                : ""
                            }`}
                          >
                            {leadVideo?.url === vid.url ? "Main Hero Video" : "Set as Main Video"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              insertSnippet(
                                `\n\n![video:${vid.caption || vid.title || "Video report"}](${vid.url})\n`,
                                "Inline video",
                              )
                            }
                            className="cb-btn cb-btn-sm"
                          >
                            Insert Inline
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          {vid.sizeMb && (
                            <span className="cb-faint font-mono text-[10px]">
                              {vid.sizeMb} MB Video
                            </span>
                          )}
                          <button
                            type="button"
                            aria-label="Remove video"
                            onClick={() =>
                              setVideos((prev) =>
                                prev.filter((v) => v.id !== vid.id),
                              )
                            }
                            className="cb-btn cb-btn-ghost cb-btn-sm text-red-500"
                          >
                            <Trash2 size={13} aria-hidden="true" />
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Live Google SERP Preview */}
          <section className="cb-pane space-y-4 p-5 max-sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold">
                SEO Metadata &amp; Google SERP Preview
              </h2>
              <span className="cb-faint font-mono text-xs">
                {(seoTitle || title).length}/60 chars
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                aria-label="SEO Title"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder="Custom SEO title (optional)"
                className="cb-input text-[13.5px]"
              />
              <input
                type="text"
                aria-label="Canonical slug preview"
                readOnly
                value={`/${category}/${computedSlug || "untitled"}`}
                className="cb-input cb-well cb-muted font-mono !text-xs"
              />
            </div>

            <textarea
              rows={2}
              aria-label="Meta description"
              value={metaDesc}
              onChange={(e) => setMetaDesc(e.target.value)}
              className="w-full rounded-[14px] bg-[var(--cb-glass-2)] p-3 text-xs leading-relaxed text-[var(--cb-muted)] shadow-[inset_0_0_0_1px_var(--cb-line-2)] focus:outline-none focus:shadow-[inset_0_0_0_1.5px_var(--cb-text)]"
            />

            <div className="cb-well space-y-1 rounded-[16px] p-4">
              <p className="text-xs font-medium text-[var(--cb-up)]">
                https://trendinglines.com/{category}/{computedSlug || "untitled"}
              </p>
              <p className="text-[15px] font-semibold text-[var(--cb-primary-ink)]">
                {seoTitle || title}
              </p>
              <p className="cb-muted text-xs leading-relaxed">{metaDesc}</p>
            </div>
          </section>
        </div>

        {/* Right Publish & Attributes Sidebar */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="cb-pane space-y-4 p-5 max-sm:p-4">
            <h2 className="cb-faint text-xs font-bold uppercase tracking-wider">
              Publish Controls
            </h2>
            <div className="cb-well space-y-1.5 rounded-[14px] p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="cb-faint">Status</span>
                <strong>{articleStatus}</strong>
              </div>
              <div className="flex justify-between">
                <span className="cb-faint">Media Attached</span>
                <strong>
                  {(coverPreviewUrl ? 1 : 0) + gallery.length} photos ·{" "}
                  {(leadVideo ? 1 : 0) +
                    videos.filter((v) => v.url !== leadVideo?.url).length}{" "}
                  videos
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="cb-faint">Outbox</span>
                <strong className="text-[var(--cb-primary-ink)]">
                  Deduplicated async queue
                </strong>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="schedule-at"
                className="cb-muted flex items-center gap-1.5 text-xs font-semibold"
              >
                <Calendar size={14} aria-hidden="true" />
                Schedule Publication (Optional)
              </label>
              <input
                id="schedule-at"
                type="datetime-local"
                value={scheduleAt}
                onChange={(e) => setScheduleAt(e.target.value)}
                className="cb-input text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  void handleSaveOrPublish(mode === "edit" ? "update" : "draft")
                }
                className="cb-btn disabled:opacity-60"
              >
                <Save size={15} aria-hidden="true" />
                {mode === "edit" ? "Save Changes" : "Save Draft"}
              </button>
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="cb-btn"
              >
                <Eye size={15} aria-hidden="true" />
                Preview
              </button>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSaveOrPublish("publish")}
              className="cb-btn cb-btn-ink w-full disabled:opacity-60"
            >
              <Send size={15} aria-hidden="true" />
              {submitting
                ? "Submitting..."
                : scheduleAt
                  ? "Schedule Article"
                  : mode === "edit" && articleStatus === "PUBLISHED"
                    ? "Update & Re-publish"
                    : "Publish Now"}
            </button>

            {mode === "edit" && articleStatus === "PUBLISHED" && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleUnpublish()}
                className="cb-btn w-full disabled:opacity-60"
              >
                <EyeOff size={15} aria-hidden="true" />
                Unpublish Story
              </button>
            )}
          </div>

          <div className="cb-pane space-y-3 p-5 max-sm:p-4">
            <h2 className="cb-faint text-xs font-bold uppercase tracking-wider">
              Assigned Category Scope
            </h2>
            <select
              aria-label="Primary category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="cb-input text-[13.5px]"
            >
              {selectableCategories.map((c) => (
                <option
                  key={c.id}
                  value={c.slug}
                  className="bg-[var(--cb-surface)]"
                >
                  {c.name}
                </option>
              ))}
            </select>
            <p className="cb-faint text-[11.5px]">
              Articles must match a category assigned to your Editor scope.
            </p>
          </div>

          <div className="cb-pane space-y-3 p-5 max-sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="cb-faint text-xs font-bold uppercase tracking-wider">
                Featured Lead Media (Photo &amp; Video)
              </h2>
              {leadVideo && (
                <span className="rounded px-1.5 py-0.5 text-[10px] font-bold bg-[var(--cb-up-soft)] text-[var(--cb-up)]">
                  VIDEO HERO ACTIVE
                </span>
              )}
            </div>

            {coverPreviewUrl && (
              <div className="overflow-hidden rounded-[14px] border border-[var(--cb-line)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coverPreviewUrl}
                  alt="Selected article cover preview"
                  className="aspect-[16/9] w-full object-cover"
                />
              </div>
            )}
            <label className="cb-well flex cursor-pointer items-center justify-center gap-2 rounded-[14px] border border-dashed border-[var(--cb-line-2)] px-4 py-3 text-center text-xs font-semibold transition-colors hover:bg-[var(--cb-glass-2)]">
              <ImagePlus size={16} aria-hidden="true" />
              <span>
                {uploadingCover
                  ? "Optimizing WebP & uploading..."
                  : featuredImageId || coverPreviewUrl
                    ? "Replace cover photo"
                    : "Upload cover photo (JPEG, PNG, WEBP <= 5 MB)"}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => void handleCoverUpload(e)}
                className="sr-only"
              />
            </label>

            <div className="flex gap-1.5">
              <input
                type="url"
                aria-label="Cover image URL"
                value={coverUrlInput}
                onChange={(e) => setCoverUrlInput(e.target.value)}
                placeholder="Or paste cover photo URL"
                className="cb-input !h-8 flex-1 text-xs"
              />
              <button
                type="button"
                onClick={handleApplyCoverUrl}
                className="cb-btn cb-btn-sm shrink-0"
              >
                Use URL
              </button>
            </div>

            <div className="space-y-2.5 border-t border-[var(--cb-line)] pt-3">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold">
                  <Film size={14} aria-hidden="true" />
                  Main Lead Video (YouTube, Vimeo, MP4, Any Link)
                </p>
                {leadVideo && (
                  <button
                    type="button"
                    onClick={() => setLeadVideo(null)}
                    className="text-[11px] font-semibold text-red-500 hover:underline"
                  >
                    Remove Video
                  </button>
                )}
              </div>

              {leadVideo && (
                <ArticleVideoPlayer
                  video={leadVideo}
                  compact
                  posterUrl={coverPreviewUrl ?? undefined}
                />
              )}

              <label className="cb-well flex cursor-pointer items-center justify-center gap-2 rounded-[14px] border border-dashed border-[var(--cb-line-2)] px-4 py-2.5 text-center text-xs font-semibold transition-colors hover:bg-[var(--cb-glass-2)]">
                <Video size={15} aria-hidden="true" />
                <span>
                  {uploadingLeadVideo
                    ? "Uploading lead video..."
                    : leadVideo
                      ? "Replace lead video (MP4/WebM/MOV <= 50 MB)"
                      : "Upload lead video (MP4/WebM/MOV <= 50 MB)"}
                </span>
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                  onChange={(e) => void handleLeadVideoFileUpload(e)}
                  className="sr-only"
                />
              </label>

              <div className="flex gap-1.5">
                <input
                  type="url"
                  aria-label="Main lead video URL"
                  value={leadVideoUrlInput}
                  onChange={(e) => setLeadVideoUrlInput(e.target.value)}
                  placeholder="YouTube, Shorts, Vimeo, Drive, Reel, or MP4 URL"
                  className="cb-input !h-8 flex-1 text-xs"
                />
                <button
                  type="button"
                  onClick={handleApplyLeadVideoUrl}
                  className="cb-btn cb-btn-sm shrink-0"
                >
                  Use Video
                </button>
              </div>
            </div>

            <input
              type="text"
              aria-label="Cover caption"
              value={coverCaption}
              onChange={(e) => setCoverCaption(e.target.value)}
              placeholder="Lead photo/video caption"
              className="cb-input !h-8 text-xs"
            />
            <input
              type="text"
              aria-label="Cover photo credit"
              value={coverCredit}
              onChange={(e) => setCoverCredit(e.target.value)}
              placeholder="Visual credit (e.g. Visual / Video Desk)"
              className="cb-input !h-8 text-xs"
            />
          </div>

          <div className="cb-pane space-y-3 p-5 max-sm:p-4">
            <h2 className="cb-faint text-xs font-bold uppercase tracking-wider">
              Editorial Format
            </h2>
            <div className="space-y-2 text-[13px]">
              {(
                [
                  { id: "standard", label: "Standard News Report" },
                  { id: "feature", label: "Magazine Longform Feature" },
                  { id: "photo-essay", label: "Scroll Photo Essay" },
                ] as const
              ).map((f) => (
                <label
                  key={f.id}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-[12px] px-3 py-2.5 transition-colors ${
                    format === f.id
                      ? "bg-[var(--cb-primary-soft)] font-semibold text-[var(--cb-primary-ink)]"
                      : "cb-well hover:bg-[var(--cb-glass-2)]"
                  }`}
                >
                  <input
                    type="radio"
                    name="format"
                    checked={format === f.id}
                    onChange={() => setFormat(f.id)}
                  />
                  <span>{f.label}</span>
                </label>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Live Article Preview Sheet */}
      <CorbelSheet
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Article Preview"
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <span className="cb-faint text-xs">
              {wordCount} words · {gallery.length} photos · {videos.length} videos · {format}
            </span>
            <button
              type="button"
              className="cb-btn cb-btn-ink"
              onClick={() => setPreviewOpen(false)}
            >
              Back to Editor
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[var(--cb-primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--cb-primary-ink)]">
              {selectableCategories.find((c) => c.slug === category)?.name ??
                "Technology"}
            </span>
            <span className="cb-faint font-mono text-xs">
              /{category}/{computedSlug || "untitled"}
            </span>
          </div>
          {leadVideo ? (
            <ArticleVideoPlayer
              video={leadVideo}
              compact
              posterUrl={coverPreviewUrl ?? undefined}
            />
          ) : (
            coverPreviewUrl && (
              <figure className="overflow-hidden rounded-[14px] border border-[var(--cb-line)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coverPreviewUrl}
                  alt="Cover preview"
                  className="aspect-[16/9] w-full object-cover"
                />
                {(coverCaption || coverCredit) && (
                  <figcaption className="cb-muted px-3 py-2 text-[11px]">
                    {coverCaption} {coverCredit ? `· ${coverCredit}` : ""}
                  </figcaption>
                )}
              </figure>
            )
          )}
          <h3 className="font-serif text-xl font-bold leading-snug">
            {title || "Untitled Story"}
          </h3>
          {subtitle && <p className="cb-muted text-sm">{subtitle}</p>}
          <div className="space-y-3 border-t border-[var(--cb-line)] pt-3 text-sm leading-relaxed">
            {previewSections.map((sec, idx) => (
              <div key={idx} className="space-y-2.5">
                {sec.heading && (
                  <h4 className="font-serif text-base font-bold">{sec.heading}</h4>
                )}
                {sec.paragraphs.map((para, pIdx) => (
                  <p key={pIdx}>{para}</p>
                ))}
                {sec.bullets && (
                  <ul className="list-disc pl-5 space-y-1">
                    {sec.bullets.map((b, bIdx) => (
                      <li key={bIdx}>{b}</li>
                    ))}
                  </ul>
                )}
                {sec.quote && (
                  <blockquote className="border-l-2 border-[var(--cb-primary)] pl-3 italic cb-muted">
                    {sec.quote}
                  </blockquote>
                )}
                {sec.image && (
                  <figure className="overflow-hidden rounded-[12px] border border-[var(--cb-line)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={sec.image.url}
                      alt={sec.image.caption}
                      className="aspect-[16/10] w-full object-cover"
                    />
                  </figure>
                )}
                {sec.video && <ArticleVideoPlayer video={sec.video} compact />}
              </div>
            ))}
          </div>
          {videos.length > 0 && (
            <div className="space-y-2 border-t border-[var(--cb-line)] pt-3">
              <p className="cb-faint text-xs font-bold uppercase tracking-wider">
                Attached Videos ({videos.length})
              </p>
              <div className="grid gap-3">
                {videos.map((v) => (
                  <ArticleVideoPlayer key={v.id} video={v} compact />
                ))}
              </div>
            </div>
          )}
          {gallery.length > 0 && (
            <div className="space-y-2 border-t border-[var(--cb-line)] pt-3">
              <p className="cb-faint text-xs font-bold uppercase tracking-wider">
                Attached Gallery ({gallery.length} photographs)
              </p>
              <div className="grid grid-cols-3 gap-2">
                {gallery.map((g) => (
                  <img
                    key={g.id}
                    src={g.url}
                    alt={g.caption}
                    className="aspect-[16/10] w-full rounded-lg object-cover"
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </CorbelSheet>
    </div>
  );
}
