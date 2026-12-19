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
  CheckCircle2,
  Cloud,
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
  RotateCcw,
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
  clearComposerDraft,
  deriveDraftTitle,
  getComposerDraftStorageKey,
  hasMeaningfulComposerContent,
  readComposerDraft,
  writeComposerDraft,
  type ComposerDraftSnapshot,
} from "@/lib/composer-autosave";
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
  const {
    user,
    assignedCategories,
    isAuthenticated,
    isLoading: authLoading,
  } = useAuth();
  const { toast, setArticles } = useEditorStudio();
  const bodyRef = React.useRef<HTMLTextAreaElement>(null);

  const [loadingArticle, setLoadingArticle] = React.useState(mode === "edit");
  const [articleStatus, setArticleStatus] = React.useState<string>("DRAFT");
  const [articleSlug, setArticleSlug] = React.useState<string>("");

  const [title, setTitle] = React.useState("");
  const [subtitle, setSubtitle] = React.useState("");
  const [category, setCategory] = React.useState("technology");
  const [body, setBody] = React.useState("");
  const [seoTitle, setSeoTitle] = React.useState("");
  const [metaDesc, setMetaDesc] = React.useState("");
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

  const [autoSaveState, setAutoSaveState] = React.useState<
    "idle" | "saving" | "saved" | "local-only" | "error"
  >("idle");
  const [lastSavedLabel, setLastSavedLabel] = React.useState<string | null>(null);
  const [restoredDraftNotice, setRestoredDraftNotice] = React.useState<{
    savedAt: string;
    fromLocalOverride: boolean;
  } | null>(null);
  const [createdArticleId, setCreatedArticleId] = React.useState<string | null>(
    null,
  );

  const createdArticleIdRef = React.useRef<string | null>(null);
  const hydratedRef = React.useRef(false);
  const localBaselineRef = React.useRef<string>("");
  const serverFingerprintRef = React.useRef<string>("");
  const createInFlightRef = React.useRef<Promise<string | null> | null>(null);
  const submittingRef = React.useRef(false);
  submittingRef.current = submitting;

  const draftStorageKey = React.useMemo(
    () => getComposerDraftStorageKey(user?.id, mode, articleId),
    [user?.id, mode, articleId],
  );

  const selectableCategories =
    assignedCategories.length > 0
      ? assignedCategories
      : CATEGORIES.map((c) => ({ id: c.id, name: c.name, slug: c.slug }));

  const applySnapshotToState = React.useCallback(
    (snap: Omit<ComposerDraftSnapshot, "savedAt">) => {
      setTitle(snap.title);
      setSubtitle(snap.subtitle);
      if (snap.category) setCategory(snap.category);
      setBody(snap.body);
      setSeoTitle(snap.seoTitle);
      setMetaDesc(snap.metaDesc);
      setScheduleAt(snap.scheduleAt);
      setFormat(snap.format);
      setFeaturedImageId(snap.featuredImageId);
      setCoverPreviewUrl(snap.coverPreviewUrl);
      setCoverCaption(snap.coverCaption);
      setCoverCredit(snap.coverCredit);
      setLeadVideo(snap.leadVideo);
      setGallery(snap.gallery);
      setVideos(snap.videos);
    },
    [],
  );

  React.useEffect(() => {
    if (
      mode === "create" &&
      !hydratedRef.current &&
      assignedCategories.length > 0 &&
      !assignedCategories.some((c) => c.slug === category)
    ) {
      setCategory(assignedCategories[0]!.slug);
    }
  }, [assignedCategories, category, mode]);

  const makeFingerprint = React.useCallback(
    (snap: Omit<ComposerDraftSnapshot, "savedAt" | "createdArticleId" | "createdArticleSlug">) =>
      JSON.stringify({
        title: snap.title,
        subtitle: snap.subtitle,
        category: snap.category,
        body: snap.body,
        seoTitle: snap.seoTitle,
        metaDesc: snap.metaDesc,
        scheduleAt: snap.scheduleAt,
        format: snap.format,
        featuredImageId: snap.featuredImageId,
        coverPreviewUrl: snap.coverPreviewUrl,
        coverCaption: snap.coverCaption,
        coverCredit: snap.coverCredit,
        leadVideo: snap.leadVideo,
        gallery: snap.gallery.map(({ url, label, caption, credit }) => ({
          url,
          label,
          caption,
          credit,
        })),
        videos: snap.videos.map(({ url, title: vTitle, caption, credit }) => ({
          url,
          title: vTitle,
          caption,
          credit,
        })),
      }),
    [],
  );

  const serverArticleRef = React.useRef<{
    snap: Omit<ComposerDraftSnapshot, "savedAt">;
    status: string;
    slug: string;
  } | null>(null);

  React.useEffect(() => {
    if (authLoading) return;

    if (mode === "create") {
      const localDraft = readComposerDraft(draftStorageKey);
      if (localDraft && hasMeaningfulComposerContent(localDraft)) {
        applySnapshotToState(localDraft);
        const fp = makeFingerprint(localDraft);
        localBaselineRef.current = fp;

        if (localDraft.createdArticleId) {
          createdArticleIdRef.current = localDraft.createdArticleId;
          setCreatedArticleId(localDraft.createdArticleId);
          if (localDraft.createdArticleSlug) {
            setArticleSlug(localDraft.createdArticleSlug);
          }

          if (isAuthenticated) {
            apiClient.editor
              .getArticle(localDraft.createdArticleId)
              .then((art) => {
                if (art.status === "PUBLISHED" || art.status === "SCHEDULED") {
                  // Previous auto-draft was published separately; reset to fresh blank compose
                  clearComposerDraft(draftStorageKey);
                  createdArticleIdRef.current = null;
                  setCreatedArticleId(null);
                  setArticleSlug("");
                  setArticleStatus("DRAFT");
                  applySnapshotToState({
                    title: "",
                    subtitle: "",
                    category: assignedCategories[0]?.slug ?? "technology",
                    body: "",
                    seoTitle: "",
                    metaDesc: "",
                    scheduleAt: "",
                    format: "standard",
                    featuredImageId: null,
                    coverPreviewUrl: null,
                    coverCaption: "",
                    coverCredit: "",
                    leadVideo: null,
                    gallery: [],
                    videos: [],
                  });
                  setRestoredDraftNotice(null);
                } else {
                  setArticleStatus(art.status);
                  setArticleSlug(art.slug);
                }
              })
              .catch(() => {
                // Draft may have been deleted; drop stale ID so auto-save creates a fresh DB draft on next change
                createdArticleIdRef.current = null;
                setCreatedArticleId(null);
              });
          }
        }

        setRestoredDraftNotice({
          savedAt: localDraft.savedAt,
          fromLocalOverride: false,
        });
        setAutoSaveState(isAuthenticated ? "saved" : "local-only");
        setLastSavedLabel(
          new Date(localDraft.savedAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        );
      } else {
        const blankSnap: Omit<ComposerDraftSnapshot, "savedAt"> = {
          title: "",
          subtitle: "",
          category: assignedCategories[0]?.slug ?? category,
          body: "",
          seoTitle: "",
          metaDesc: "",
          scheduleAt: "",
          format: "standard",
          featuredImageId: null,
          coverPreviewUrl: null,
          coverCaption: "",
          coverCredit: "",
          leadVideo: null,
          gallery: [],
          videos: [],
        };
        const fp = makeFingerprint(blankSnap);
        localBaselineRef.current = fp;
        serverFingerprintRef.current = fp;
      }
      hydratedRef.current = true;
      setLoadingArticle(false);
      return;
    }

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

        const hydratedGallery: GallerySlideDraft[] = Array.isArray(cJson.gallery)
          ? cJson.gallery
              .filter((g) => g && typeof g.url === "string" && g.url.trim())
              .map((g, idx) => ({
                id: `slide-${idx}-${Date.now()}`,
                url: resolveMediaUrl(g.url) ?? g.url,
                caption: g.caption ?? "",
                ...(g.credit ? { credit: g.credit } : {}),
                ...(g.label ? { label: g.label } : {}),
              }))
          : [];

        const hydratedLeadVideo: ArticleVideoItem | null =
          cJson.leadVideo &&
          typeof cJson.leadVideo.url === "string" &&
          cJson.leadVideo.url.trim()
            ? {
                url: resolveMediaUrl(cJson.leadVideo.url) ?? cJson.leadVideo.url,
                caption: cJson.leadVideo.caption ?? "",
                ...(cJson.leadVideo.title ? { title: cJson.leadVideo.title } : {}),
                ...(cJson.leadVideo.credit ? { credit: cJson.leadVideo.credit } : {}),
                ...(cJson.leadVideo.mimeType ? { mimeType: cJson.leadVideo.mimeType } : {}),
              }
            : null;

        const hydratedVideos: VideoClipDraft[] = Array.isArray(cJson.videos)
          ? cJson.videos
              .filter((v) => v && typeof v.url === "string" && v.url.trim())
              .map((v, idx) => ({
                id: `video-${idx}-${Date.now()}`,
                url: resolveMediaUrl(v.url) ?? v.url,
                caption: v.caption ?? "",
                ...(v.title ? { title: v.title } : {}),
                ...(v.credit ? { credit: v.credit } : {}),
                ...(v.mimeType ? { mimeType: v.mimeType } : {}),
              }))
          : [];

        const serverSnap: Omit<ComposerDraftSnapshot, "savedAt"> = {
          title: art.title,
          subtitle: art.subtitle ?? "",
          category: art.primaryCategory.slug,
          body: reconstructRawMarkdown(art.contentJson),
          seoTitle: art.seoTitle ?? "",
          metaDesc: art.metaDescription ?? art.excerpt ?? "",
          scheduleAt: art.scheduledAt
            ? new Date(art.scheduledAt).toISOString().slice(0, 16)
            : "",
          format:
            cJson.format === "feature" || cJson.format === "photo-essay"
              ? cJson.format
              : "standard",
          featuredImageId: art.featuredImageId,
          coverPreviewUrl: resolvedCover,
          coverCaption:
            cJson.coverCaption ??
            art.featuredImage?.caption ??
            art.featuredImage?.altText ??
            "",
          coverCredit: cJson.coverCredit ?? "",
          leadVideo: hydratedLeadVideo,
          gallery: hydratedGallery,
          videos: hydratedVideos,
        };

        serverArticleRef.current = {
          snap: serverSnap,
          status: art.status,
          slug: art.slug,
        };
        setArticleStatus(art.status);
        setArticleSlug(art.slug);

        const serverFp = makeFingerprint(serverSnap);
        serverFingerprintRef.current = serverFp;

        const localDraft = readComposerDraft(draftStorageKey);
        const serverUpdatedMs = art.updatedAt
          ? new Date(art.updatedAt).getTime()
          : 0;
        const localSavedMs = localDraft
          ? new Date(localDraft.savedAt).getTime()
          : 0;
        const localFp = localDraft ? makeFingerprint(localDraft) : "";

        if (
          localDraft &&
          hasMeaningfulComposerContent(localDraft) &&
          localSavedMs > serverUpdatedMs &&
          localFp !== serverFp
        ) {
          applySnapshotToState(localDraft);
          localBaselineRef.current = localFp;
          setRestoredDraftNotice({
            savedAt: localDraft.savedAt,
            fromLocalOverride: true,
          });
          setAutoSaveState(
            art.status === "DRAFT" || art.status === "UNPUBLISHED"
              ? "saved"
              : "local-only",
          );
          setLastSavedLabel(
            new Date(localDraft.savedAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          );
        } else {
          applySnapshotToState(serverSnap);
          localBaselineRef.current = serverFp;
          setAutoSaveState("saved");
          if (art.updatedAt) {
            setLastSavedLabel(
              new Date(art.updatedAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
            );
          }
        }
        hydratedRef.current = true;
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
  }, [
    authLoading,
    mode,
    articleId,
    isAuthenticated,
    draftStorageKey,
    applySnapshotToState,
    makeFingerprint,
    assignedCategories,
    category,
    toast,
  ]);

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

  const buildSnapshot = React.useCallback(
    (): ComposerDraftSnapshot => ({
      title,
      subtitle,
      category,
      body,
      seoTitle,
      metaDesc,
      scheduleAt,
      format,
      featuredImageId,
      coverPreviewUrl,
      coverCaption,
      coverCredit,
      leadVideo,
      gallery,
      videos,
      createdArticleId: createdArticleIdRef.current,
      createdArticleSlug: articleSlug || null,
      savedAt: new Date().toISOString(),
    }),
    [
      title,
      subtitle,
      category,
      body,
      seoTitle,
      metaDesc,
      scheduleAt,
      format,
      featuredImageId,
      coverPreviewUrl,
      coverCaption,
      coverCredit,
      leadVideo,
      gallery,
      videos,
      articleSlug,
    ],
  );

  const buildContentJsonFromSnap = React.useCallback(
    (snap: ComposerDraftSnapshot) => {
      const sections = parseBodyToSections(snap.body);
      const cleanedGallery: ArticleImageItem[] = snap.gallery
        .filter((item) => item.url.trim())
        .map((item, idx) => ({
          url: item.url.trim(),
          caption: item.caption.trim() || `Photo ${idx + 1} — ${snap.title || "Draft"}`,
          ...(item.label?.trim() ? { label: item.label.trim() } : {}),
          ...(item.credit?.trim() ? { credit: item.credit.trim() } : {}),
        }));
      const cleanedVideos: ArticleVideoItem[] = snap.videos
        .filter((item) => item.url.trim())
        .map((item, idx) => ({
          url: item.url.trim(),
          caption: item.caption.trim() || `Video clip ${idx + 1} — ${snap.title || "Draft"}`,
          ...(item.title?.trim() ? { title: item.title.trim() } : {}),
          ...(item.credit?.trim() ? { credit: item.credit.trim() } : {}),
          ...(item.mimeType?.trim() ? { mimeType: item.mimeType.trim() } : {}),
        }));
      return {
        type: "doc",
        format: snap.format,
        rawMarkdown: snap.body,
        ...(snap.coverPreviewUrl ? { coverImage: snap.coverPreviewUrl } : {}),
        ...(snap.coverCaption.trim() ? { coverCaption: snap.coverCaption.trim() } : {}),
        ...(snap.coverCredit.trim() ? { coverCredit: snap.coverCredit.trim() } : {}),
        ...(snap.leadVideo?.url?.trim()
          ? {
              leadVideo: {
                url: snap.leadVideo.url.trim(),
                caption: snap.leadVideo.caption.trim() || snap.title || "Lead Story Video",
                ...(snap.leadVideo.title?.trim()
                  ? { title: snap.leadVideo.title.trim() }
                  : {}),
                ...(snap.leadVideo.credit?.trim()
                  ? { credit: snap.leadVideo.credit.trim() }
                  : {}),
                ...(snap.leadVideo.mimeType?.trim()
                  ? { mimeType: snap.leadVideo.mimeType.trim() }
                  : {}),
              },
            }
          : {}),
        ...(cleanedGallery.length > 0 ? { gallery: cleanedGallery } : {}),
        ...(cleanedVideos.length > 0 ? { videos: cleanedVideos } : {}),
        ...(sections.length > 0 ? { sections } : {}),
        content: snap.body
          .split(/\n\n+/)
          .filter((p) => p.trim())
          .map((para) => ({
            type: "paragraph",
            content: [{ type: "text", text: para.trim() }],
          })),
      };
    },
    [],
  );

  const mountedRef = React.useRef(true);
  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const syncServerDraft = React.useCallback(
    async (
      snap: ComposerDraftSnapshot,
      opts?: { keepalive?: boolean; forceFallbackTitle?: boolean },
    ) => {
      if (!hydratedRef.current || submittingRef.current) return;
      if (!isAuthenticated) {
        if (mountedRef.current) {
          setAutoSaveState("local-only");
          setLastSavedLabel(
            new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          );
        }
        return;
      }

      if (articleStatus === "PUBLISHED" || articleStatus === "SCHEDULED") {
        if (mountedRef.current) {
          setAutoSaveState("local-only");
          setLastSavedLabel(
            new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          );
        }
        return;
      }

      if (!hasMeaningfulComposerContent(snap)) return;

      const fp = makeFingerprint(snap);
      if (fp === serverFingerprintRef.current) return;

      const chosenCat = selectableCategories.find((c) => c.slug === snap.category);
      if (!chosenCat) return;

      // Require >= 4 chars title during idle typing, or synthesize draft headline on leave/close
      const effectiveTitle =
        snap.title.trim().length >= 4
          ? snap.title.trim()
          : opts?.forceFallbackTitle
            ? deriveDraftTitle(snap.title, snap.body)
            : "";

      if (effectiveTitle.length < 4) return;

      const contentJson = buildContentJsonFromSnap(snap);
      const serializedApproxBytes = JSON.stringify(contentJson).length;
      const canUseKeepalive = Boolean(opts?.keepalive && serializedApproxBytes < 55_000);

      if (mountedRef.current) setAutoSaveState("saving");

      try {
        let targetId =
          mode === "edit" && articleId ? articleId : createdArticleIdRef.current;

        if (!targetId) {
          if (!createInFlightRef.current) {
            createInFlightRef.current = apiClient.editor
              .createArticle(
                {
                  title: effectiveTitle,
                  subtitle: snap.subtitle || null,
                  excerpt: snap.metaDesc || null,
                  contentJson,
                  primaryCategoryId: chosenCat.id,
                  ...(snap.featuredImageId
                    ? { featuredImageId: snap.featuredImageId }
                    : {}),
                  seoTitle: snap.seoTitle || null,
                  metaDescription: snap.metaDesc || null,
                },
                { keepalive: canUseKeepalive },
              )
              .then((created) => {
                createdArticleIdRef.current = created.id;
                writeComposerDraft(draftStorageKey, {
                  ...snap,
                  createdArticleId: created.id,
                  createdArticleSlug: created.slug,
                });
                writeComposerDraft(
                  getComposerDraftStorageKey(user?.id, "edit", created.id),
                  {
                    ...snap,
                    createdArticleId: created.id,
                    createdArticleSlug: created.slug,
                  },
                );
                if (mountedRef.current) {
                  setCreatedArticleId(created.id);
                  setArticleSlug(created.slug);
                  setArticleStatus(created.status);
                  setArticles((prev) =>
                    prev.some((a) => a.id === created.id)
                      ? prev
                      : [
                          {
                            id: created.id,
                            title: effectiveTitle,
                            slug: created.slug,
                            categorySlug: chosenCat.slug,
                            categoryName: chosenCat.name,
                            status: "DRAFT",
                            views: 0,
                            wordCount: snap.body.trim().split(/\s+/).filter(Boolean).length,
                            updatedLabel: "Just now",
                          },
                          ...prev,
                        ],
                  );
                }
                return created.id;
              })
              .finally(() => {
                createInFlightRef.current = null;
              });
          }
          targetId = await createInFlightRef.current;
          if (!targetId) return;
        } else {
          const updated = await apiClient.editor.updateArticle(
            targetId,
            {
              title: effectiveTitle,
              subtitle: snap.subtitle || null,
              excerpt: snap.metaDesc || null,
              contentJson,
              primaryCategoryId: chosenCat.id,
              ...(snap.featuredImageId
                ? { featuredImageId: snap.featuredImageId }
                : {}),
              seoTitle: snap.seoTitle || null,
              metaDescription: snap.metaDesc || null,
              changeSummary: "Auto-saved draft",
            },
            { keepalive: canUseKeepalive },
          );
          if (mountedRef.current) {
            setArticleSlug(updated.slug);
            setArticles((prev) =>
              prev.map((a) =>
                a.id === targetId
                  ? {
                      ...a,
                      title: effectiveTitle,
                      slug: updated.slug,
                      categorySlug: chosenCat.slug,
                      categoryName: chosenCat.name,
                      wordCount: snap.body.trim().split(/\s+/).filter(Boolean).length,
                      updatedLabel: "Just now",
                    }
                  : a,
              ),
            );
          }
        }

        serverFingerprintRef.current = fp;
        if (mountedRef.current) {
          setAutoSaveState("saved");
          setLastSavedLabel(
            new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          );
        }
      } catch {
        if (mountedRef.current) setAutoSaveState("error");
      }
    },
    [
      isAuthenticated,
      articleStatus,
      makeFingerprint,
      selectableCategories,
      buildContentJsonFromSnap,
      mode,
      articleId,
      draftStorageKey,
      user?.id,
      setArticles,
    ],
  );

  const latestSyncContextRef = React.useRef({
    snap: buildSnapshot(),
    draftStorageKey,
    makeFingerprint,
    syncServerDraft,
  });
  latestSyncContextRef.current = {
    snap: buildSnapshot(),
    draftStorageKey,
    makeFingerprint,
    syncServerDraft,
  };

  // Debounced instant localStorage auto-save + 2.5s server DB Draft sync
  React.useEffect(() => {
    if (!hydratedRef.current || submitting) return;
    const snap = buildSnapshot();
    const fp = makeFingerprint(snap);
    if (fp === localBaselineRef.current) return;

    const localTimer = window.setTimeout(() => {
      if (hasMeaningfulComposerContent(snap)) {
        writeComposerDraft(draftStorageKey, snap);
        localBaselineRef.current = fp;
        if (!isAuthenticated || articleStatus === "PUBLISHED" || articleStatus === "SCHEDULED") {
          setAutoSaveState("local-only");
          setLastSavedLabel(
            new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          );
        }
      }
    }, 350);

    const serverTimer = window.setTimeout(() => {
      void syncServerDraft(snap);
    }, 2500);

    return () => {
      window.clearTimeout(localTimer);
      window.clearTimeout(serverTimer);
    };
  }, [
    buildSnapshot,
    makeFingerprint,
    draftStorageKey,
    isAuthenticated,
    articleStatus,
    submitting,
    syncServerDraft,
  ]);

  // Flush draft synchronously to localStorage + keepalive DB sync on page switch, tab hide, or browser close
  React.useEffect(() => {
    const flushNow = (forceFallbackTitle: boolean, keepalive: boolean) => {
      if (!hydratedRef.current || submittingRef.current) return;
      const { snap, draftStorageKey: key, syncServerDraft: syncFn } =
        latestSyncContextRef.current;
      if (!hasMeaningfulComposerContent(snap)) return;
      writeComposerDraft(key, snap);
      void syncFn(snap, { keepalive, forceFallbackTitle });
    };

    const handlePageHide = () => flushNow(true, true);
    const handleBeforeUnload = () => flushNow(true, true);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushNow(false, true);
      }
    };

    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      // Fires on Next.js route switch away from Compose Article
      flushNow(true, true);
    };
  }, []);

  const handleDiscardRestoredDraft = () => {
    clearComposerDraft(draftStorageKey);
    if (createdArticleIdRef.current) {
      clearComposerDraft(
        getComposerDraftStorageKey(user?.id, "edit", createdArticleIdRef.current),
      );
    }
    createdArticleIdRef.current = null;
    setCreatedArticleId(null);

    if (mode === "edit" && serverArticleRef.current) {
      const serverSnap = serverArticleRef.current.snap;
      applySnapshotToState(serverSnap);
      const fp = makeFingerprint(serverSnap);
      localBaselineRef.current = fp;
      serverFingerprintRef.current = fp;
      setRestoredDraftNotice(null);
      setAutoSaveState("saved");
      toast("Reverted to saved server version");
      return;
    }

    const blankSnap: Omit<ComposerDraftSnapshot, "savedAt"> = {
      title: "",
      subtitle: "",
      category: selectableCategories[0]?.slug ?? "technology",
      body: "",
      seoTitle: "",
      metaDesc: "",
      scheduleAt: "",
      format: "standard",
      featuredImageId: null,
      coverPreviewUrl: null,
      coverCaption: "",
      coverCredit: "",
      leadVideo: null,
      gallery: [],
      videos: [],
    };
    applySnapshotToState(blankSnap);
    const fp = makeFingerprint(blankSnap);
    localBaselineRef.current = fp;
    serverFingerprintRef.current = fp;
    setArticleSlug("");
    setArticleStatus("DRAFT");
    setRestoredDraftNotice(null);
    setAutoSaveState("idle");
    setLastSavedLabel(null);
    toast("Draft discarded — blank composer ready");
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
      const snapNow = buildSnapshot();
      const fpNow = makeFingerprint(snapNow);
      const contentJson = buildContentJson();
      const existingTargetId =
        mode === "edit" && articleId ? articleId : createdArticleIdRef.current;

      if (existingTargetId) {
        const updated = await apiClient.editor.updateArticle(existingTargetId, {
          title,
          subtitle: subtitle || null,
          excerpt: metaDesc || null,
          contentJson,
          primaryCategoryId: chosenCat.id,
          ...(featuredImageId ? { featuredImageId } : {}),
          seoTitle: seoTitle || null,
          metaDescription: metaDesc || null,
          changeSummary: "Updated via Editor Studio Composer",
        });

        let finalStatus = updated.status;
        if (action === "publish") {
          if (scheduleAt) {
            await apiClient.editor.scheduleArticle(
              existingTargetId,
              new Date(scheduleAt).toISOString(),
            );
            finalStatus = "SCHEDULED";
            toast(`Scheduled (${updated.slug})`);
          } else {
            await apiClient.editor.publishArticle(existingTargetId);
            finalStatus = "PUBLISHED";
            toast("Article updated & published live");
          }
        } else {
          toast(`Draft saved (${updated.slug})`);
        }
        setArticleStatus(finalStatus);
        setArticleSlug(updated.slug);
        serverFingerprintRef.current = fpNow;
        localBaselineRef.current = fpNow;
        setAutoSaveState("saved");
        setLastSavedLabel(
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        );
        setRestoredDraftNotice(null);
        clearComposerDraft(draftStorageKey);
        clearComposerDraft(
          getComposerDraftStorageKey(user?.id, "edit", existingTargetId),
        );
        if (action === "publish") {
          clearComposerDraft(getComposerDraftStorageKey(user?.id, "create"));
        }

        setArticles((prev) => {
          const exists = prev.some((a) => a.id === existingTargetId);
          if (!exists) {
            return [
              {
                id: existingTargetId,
                title,
                slug: updated.slug,
                categorySlug: chosenCat.slug,
                categoryName: chosenCat.name,
                status: finalStatus as "DRAFT" | "SCHEDULED" | "PUBLISHED",
                views: 0,
                wordCount,
                updatedLabel: "Just now",
              },
              ...prev,
            ];
          }
          return prev.map((a) =>
            a.id === existingTargetId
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
          );
        });
        if (mode === "create") {
          router.replace(`/editor/articles/${existingTargetId}/edit`);
        }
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

      createdArticleIdRef.current = created.id;
      setCreatedArticleId(created.id);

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

      serverFingerprintRef.current = fpNow;
      localBaselineRef.current = fpNow;
      clearComposerDraft(draftStorageKey);
      clearComposerDraft(getComposerDraftStorageKey(user?.id, "create"));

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
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/editor/articles"
            className="cb-btn cb-btn-ghost cb-btn-sm"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            All Articles
          </Link>

          <span
            className="cb-well inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold"
            aria-live="polite"
          >
            {autoSaveState === "saving" ? (
              <>
                <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                <span>Auto-saving draft&hellip;</span>
              </>
            ) : autoSaveState === "saved" ? (
              <>
                <CheckCircle2
                  size={12}
                  className="text-[var(--cb-up)]"
                  aria-hidden="true"
                />
                <span>
                  Draft auto-saved{lastSavedLabel ? ` · ${lastSavedLabel}` : ""}
                </span>
              </>
            ) : autoSaveState === "local-only" ? (
              <>
                <Cloud size={12} className="cb-muted" aria-hidden="true" />
                <span>
                  {articleStatus === "PUBLISHED" || articleStatus === "SCHEDULED"
                    ? `Edits saved locally${lastSavedLabel ? ` · ${lastSavedLabel}` : ""} (click Save Changes to push live)`
                    : `Auto-saved locally${lastSavedLabel ? ` · ${lastSavedLabel}` : ""}`}
                </span>
              </>
            ) : autoSaveState === "error" ? (
              <span className="text-[var(--cb-down)]">
                Saved locally (server retry pending)
              </span>
            ) : (
              <span className="cb-faint">Auto-save ready</span>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {(mode === "edit" || createdArticleId) && (
            <span className="cb-well rounded-full px-3 py-1 font-semibold">
              Status: {articleStatus}
            </span>
          )}
          {articleStatus === "PUBLISHED" && (mode === "edit" || createdArticleId) && (
            <Link
              href={`/articles/${category}/${computedSlug}`}
              className="cb-btn cb-btn-sm"
            >
              <Eye size={13} aria-hidden="true" />
              View Live Story
            </Link>
          )}
        </div>
      </div>

      {restoredDraftNotice && (
        <div
          className="cb-pane flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
          style={{
            borderColor: "var(--cb-primary)",
            background: "var(--cb-primary-soft)",
          }}
        >
          <span className="font-semibold text-[var(--cb-primary-ink)]">
            {restoredDraftNotice.fromLocalOverride
              ? `Unsaved edits restored (${new Date(restoredDraftNotice.savedAt).toLocaleString()}) — continue right where you left off.`
              : `Auto-saved draft resumed (${new Date(restoredDraftNotice.savedAt).toLocaleString()}).`}
          </span>
          <button
            type="button"
            onClick={handleDiscardRestoredDraft}
            className="cb-btn cb-btn-sm"
          >
            <RotateCcw size={12} aria-hidden="true" />
            {restoredDraftNotice.fromLocalOverride
              ? "Revert to Server Version"
              : "Discard Draft & Start Blank"}
          </button>
        </div>
      )}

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
                placeholder="Write a clear, engaging headline..."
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
                placeholder="Optional subheadline summarizing the key angle..."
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
