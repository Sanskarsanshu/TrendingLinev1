import type { ArticleImageItem, ArticleVideoItem } from "@/lib/mock-data";

export interface ComposerGalleryDraft extends ArticleImageItem {
  id: string;
  sizeKb?: number;
}

export interface ComposerVideoDraft extends ArticleVideoItem {
  id: string;
  sizeMb?: string;
}

export interface ComposerDraftSnapshot {
  title: string;
  subtitle: string;
  category: string;
  body: string;
  seoTitle: string;
  metaDesc: string;
  scheduleAt: string;
  format: "standard" | "feature" | "photo-essay";
  featuredImageId: string | null;
  coverPreviewUrl: string | null;
  coverCaption: string;
  coverCredit: string;
  leadVideo: ArticleVideoItem | null;
  gallery: ComposerGalleryDraft[];
  videos: ComposerVideoDraft[];
  createdArticleId?: string | null;
  createdArticleSlug?: string | null;
  savedAt: string;
}

const STORAGE_PREFIX = "tl_composer_autosave_v1";

export function getComposerDraftStorageKey(
  userId: string | undefined,
  mode: "create" | "edit",
  articleId?: string,
): string {
  const actor = userId?.trim() || "anon";
  const scope = mode === "edit" && articleId ? articleId : "new";
  return `${STORAGE_PREFIX}:${actor}:${scope}`;
}

export function stripEphemeralBlobUrls(
  snapshot: ComposerDraftSnapshot,
): ComposerDraftSnapshot {
  const safeUrl = (url: string | null | undefined): string | null =>
    url && !url.startsWith("blob:") ? url : null;

  const coverPreviewUrl = safeUrl(snapshot.coverPreviewUrl);
  const leadVideo =
    snapshot.leadVideo && !snapshot.leadVideo.url.startsWith("blob:")
      ? snapshot.leadVideo
      : null;

  const gallery = snapshot.gallery.filter((g) => !g.url.startsWith("blob:"));
  const videos = snapshot.videos.filter((v) => !v.url.startsWith("blob:"));

  return {
    ...snapshot,
    coverPreviewUrl,
    featuredImageId: coverPreviewUrl ? snapshot.featuredImageId : null,
    leadVideo,
    gallery,
    videos,
  };
}

export function hasMeaningfulComposerContent(
  snapshot: Pick<
    ComposerDraftSnapshot,
    | "title"
    | "subtitle"
    | "body"
    | "seoTitle"
    | "metaDesc"
    | "coverPreviewUrl"
    | "leadVideo"
    | "gallery"
    | "videos"
  >,
): boolean {
  return Boolean(
    snapshot.title.trim() ||
      snapshot.subtitle.trim() ||
      snapshot.body.trim() ||
      snapshot.seoTitle.trim() ||
      snapshot.metaDesc.trim() ||
      snapshot.coverPreviewUrl ||
      snapshot.leadVideo ||
      snapshot.gallery.length > 0 ||
      snapshot.videos.length > 0,
  );
}

export function deriveDraftTitle(title: string, body: string): string {
  const trimmedTitle = title.trim();
  if (trimmedTitle.length >= 4) {
    return trimmedTitle.slice(0, 300);
  }
  const firstLine = body
    .split(/\r?\n/)
    .map((line) => line.replace(/^#{1,6}\s+|^>\s+|^-\s+/, "").trim())
    .find((line) => line.length >= 4);
  if (firstLine) {
    return firstLine.slice(0, 120);
  }
  const timeLabel = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `Untitled Draft (${timeLabel})`;
}

export function readComposerDraft(
  storageKey: string,
): ComposerDraftSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ComposerDraftSnapshot>;
    if (!parsed || typeof parsed !== "object" || typeof parsed.savedAt !== "string") {
      return null;
    }
    return {
      title: typeof parsed.title === "string" ? parsed.title : "",
      subtitle: typeof parsed.subtitle === "string" ? parsed.subtitle : "",
      category: typeof parsed.category === "string" ? parsed.category : "technology",
      body: typeof parsed.body === "string" ? parsed.body : "",
      seoTitle: typeof parsed.seoTitle === "string" ? parsed.seoTitle : "",
      metaDesc: typeof parsed.metaDesc === "string" ? parsed.metaDesc : "",
      scheduleAt: typeof parsed.scheduleAt === "string" ? parsed.scheduleAt : "",
      format:
        parsed.format === "feature" || parsed.format === "photo-essay"
          ? parsed.format
          : "standard",
      featuredImageId:
        typeof parsed.featuredImageId === "string" ? parsed.featuredImageId : null,
      coverPreviewUrl:
        typeof parsed.coverPreviewUrl === "string" ? parsed.coverPreviewUrl : null,
      coverCaption:
        typeof parsed.coverCaption === "string" ? parsed.coverCaption : "",
      coverCredit: typeof parsed.coverCredit === "string" ? parsed.coverCredit : "",
      leadVideo:
        parsed.leadVideo &&
        typeof parsed.leadVideo === "object" &&
        typeof parsed.leadVideo.url === "string"
          ? parsed.leadVideo
          : null,
      gallery: Array.isArray(parsed.gallery) ? parsed.gallery : [],
      videos: Array.isArray(parsed.videos) ? parsed.videos : [],
      createdArticleId:
        typeof parsed.createdArticleId === "string"
          ? parsed.createdArticleId
          : null,
      createdArticleSlug:
        typeof parsed.createdArticleSlug === "string"
          ? parsed.createdArticleSlug
          : null,
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

export function writeComposerDraft(
  storageKey: string,
  snapshot: ComposerDraftSnapshot,
): void {
  if (typeof window === "undefined") return;
  try {
    const clean = stripEphemeralBlobUrls(snapshot);
    window.localStorage.setItem(storageKey, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearComposerDraft(storageKey: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    // Ignore
  }
}
