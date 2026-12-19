import { resolveMediaUrl, type PublicArticleItem } from "@/lib/api-client";
import type {
  ArticleFixture,
  ArticleImageItem,
  ArticleVideoItem,
} from "@/lib/mock-data";

const CATEGORY_GRADIENTS: Record<string, string> = {
  technology: "from-[#0b192c] via-[#132e57] to-[#175a67]",
  business: "from-[#1e293b] via-[#0f766e] to-[#115e59]",
  politics: "from-[#31102f] via-[#7f1d1d] to-[#991b1b]",
  world: "from-[#0f172a] via-[#1e3a8a] to-[#0369a1]",
  health: "from-[#064e3b] via-[#047857] to-[#0d9488]",
  science: "from-[#1e1b4b] via-[#3730a3] to-[#0e7490]",
  sports: "from-[#1c1917] via-[#b45309] to-[#c2410c]",
  arts: "from-[#78350f] via-[#b45309] to-[#2b3a30]",
  "arts-culture": "from-[#3b0764] via-[#6b21a8] to-[#9d174d]",
};

export const CATEGORY_COVER_IMAGES: Record<string, string> = {
  technology:
    "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1600&q=85",
  business:
    "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=85",
  politics:
    "https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=1600&q=85",
  world:
    "https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&w=1600&q=85",
  health:
    "https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=1600&q=85",
  science:
    "https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?auto=format&fit=crop&w=1600&q=85",
  arts:
    "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1600&q=85",
  "arts-culture":
    "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1600&q=85",
};

interface ExtractedMedia {
  coverImage?: string;
  coverCaption?: string;
  coverCredit?: string;
  leadVideo?: ArticleVideoItem;
  gallery?: ArticleImageItem[];
  videos?: ArticleVideoItem[];
  sections: ArticleFixture["sections"];
}

function normalizeVideoItem(raw: unknown): ArticleVideoItem | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const rawUrl =
    typeof obj.url === "string"
      ? obj.url.trim()
      : typeof obj.src === "string"
        ? obj.src.trim()
        : "";
  const url = resolveMediaUrl(rawUrl);
  if (!url) return null;
  return {
    url,
    caption:
      typeof obj.caption === "string" && obj.caption.trim()
        ? obj.caption.trim()
        : typeof obj.title === "string" && obj.title.trim()
          ? obj.title.trim()
          : "TrendingLines Video Dispatch",
    ...(typeof obj.title === "string" && obj.title.trim()
      ? { title: obj.title.trim() }
      : {}),
    ...(typeof obj.credit === "string" && obj.credit.trim()
      ? { credit: obj.credit.trim() }
      : {}),
    ...(typeof obj.mimeType === "string" && obj.mimeType.trim()
      ? { mimeType: obj.mimeType.trim() }
      : {}),
  };
}

function normalizeImageItem(raw: unknown): ArticleImageItem | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const rawUrl =
    typeof obj.url === "string"
      ? obj.url.trim()
      : typeof obj.src === "string"
        ? obj.src.trim()
        : "";
  const url = resolveMediaUrl(rawUrl);
  if (!url) return null;
  return {
    url,
    caption:
      typeof obj.caption === "string" && obj.caption.trim()
        ? obj.caption.trim()
        : typeof obj.alt === "string" && obj.alt.trim()
          ? obj.alt.trim()
          : "TrendingLines Visual Desk",
    ...(typeof obj.credit === "string" && obj.credit.trim()
      ? { credit: obj.credit.trim() }
      : {}),
    ...(typeof obj.label === "string" && obj.label.trim()
      ? { label: obj.label.trim() }
      : {}),
  };
}

function normalizeSections(sections: ArticleFixture["sections"]): ArticleFixture["sections"] {
  return sections.map((sec) => ({
    ...sec,
    ...(sec.image
      ? {
          image: {
            ...sec.image,
            url: resolveMediaUrl(sec.image.url) ?? sec.image.url,
          },
        }
      : {}),
    ...(sec.video
      ? {
          video: {
            ...sec.video,
            url: resolveMediaUrl(sec.video.url) ?? sec.video.url,
          },
        }
      : {}),
  }));
}

function extractMediaAndSections(
  contentJson: unknown,
  fallbackExcerpt: string,
): ExtractedMedia {
  if (!contentJson || typeof contentJson !== "object") {
    return {
      sections: fallbackExcerpt ? [{ paragraphs: [fallbackExcerpt] }] : [],
    };
  }

  const obj = contentJson as {
    coverImage?: string;
    coverCaption?: string;
    coverCredit?: string;
    leadVideo?: unknown;
    gallery?: unknown[];
    videos?: unknown[];
    content?: Array<{
      type?: string;
      attrs?: { src?: string; alt?: string; title?: string };
      content?: Array<{ text?: string }>;
      text?: string;
    }>;
    sections?: ArticleFixture["sections"];
  };

  const galleryItems: ArticleImageItem[] = Array.isArray(obj.gallery)
    ? obj.gallery
        .map(normalizeImageItem)
        .filter((x): x is ArticleImageItem => x !== null)
    : [];

  const videoItems: ArticleVideoItem[] = Array.isArray(obj.videos)
    ? obj.videos
        .map(normalizeVideoItem)
        .filter((x): x is ArticleVideoItem => x !== null)
    : [];

  let sections: ArticleFixture["sections"] = [];
  if (Array.isArray(obj.sections) && obj.sections.length > 0) {
    sections = normalizeSections(obj.sections);
  } else if (Array.isArray(obj.content)) {
    const paragraphs: string[] = [];
    const inlineImages: ArticleImageItem[] = [];
    for (const node of obj.content) {
      if (node.type === "image" && node.attrs?.src) {
        const resolved = resolveMediaUrl(node.attrs.src);
        if (resolved) {
          inlineImages.push({
            url: resolved,
            caption:
              node.attrs.alt || node.attrs.title || "Editorial photography",
          });
        }
        continue;
      }
      if (typeof node.text === "string" && node.text.trim()) {
        paragraphs.push(node.text.trim());
      } else if (Array.isArray(node.content)) {
        const line = node.content
          .map((c) => c.text ?? "")
          .join("")
          .trim();
        if (line) paragraphs.push(line);
      }
    }
    if (inlineImages.length > 0 && galleryItems.length === 0) {
      galleryItems.push(...inlineImages);
    }
    if (paragraphs.length > 0) {
      sections = [
        {
          paragraphs,
          ...(inlineImages[0] ? { image: inlineImages[0] } : {}),
        },
      ];
    }
  }

  if (sections.length === 0 && fallbackExcerpt) {
    sections = [{ paragraphs: [fallbackExcerpt] }];
  }

  const leadVideo = normalizeVideoItem(obj.leadVideo) ?? undefined;

  return {
    coverImage:
      resolveMediaUrl(
        typeof obj.coverImage === "string" ? obj.coverImage : undefined,
      ) ?? galleryItems[0]?.url,
    coverCaption:
      typeof obj.coverCaption === "string" && obj.coverCaption.trim()
        ? obj.coverCaption.trim()
        : undefined,
    coverCredit:
      typeof obj.coverCredit === "string" && obj.coverCredit.trim()
        ? obj.coverCredit.trim()
        : undefined,
    leadVideo,
    gallery: galleryItems.length > 0 ? galleryItems : undefined,
    videos: videoItems.length > 0 ? videoItems : undefined,
    sections,
  };
}

export function mapPublicArticleToFixture(
  item: PublicArticleItem,
): ArticleFixture {
  const categorySlug = item.primaryCategory.slug;
  const extracted = extractMediaAndSections(
    item.contentJson,
    item.excerpt ?? item.subtitle ?? "",
  );
  const coverImage =
    resolveMediaUrl(item.featuredImage?.publicUrl) ??
    extracted.coverImage ??
    CATEGORY_COVER_IMAGES[categorySlug] ??
    CATEGORY_COVER_IMAGES.technology!;

  const coverCaption =
    extracted.coverCaption ??
    item.featuredImage?.caption ??
    item.featuredImage?.altText ??
    undefined;

  return {
    id: item.id,
    title: item.title,
    slug: item.slug,
    subtitle: item.subtitle ?? "",
    excerpt: item.excerpt ?? item.subtitle ?? "",
    categorySlug,
    categoryName: item.primaryCategory.name,
    authorId: item.author.id,
    authorName: item.author.name,
    authorRoleLabel: item.author.designation ?? item.author.role,
    publishedAt: item.publishedAt
      ? new Date(item.publishedAt).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "Recently published",
    readTimeMinutes: item.readingTimeMinutes || 1,
    views: item.stats.views,
    likes: item.stats.likes,
    commentsCount: item.stats.comments,
    isBreaking: item.isBreaking,
    isFeatured: item.isFeatured,
    tags: item.tags?.map((t) => t.name) ?? [],
    accentGradient:
      CATEGORY_GRADIENTS[categorySlug] ??
      "from-[#0b192c] via-[#132e57] to-[#175a67]",
    coverImage,
    coverCaption,
    coverCredit: extracted.coverCredit,
    leadVideo: extracted.leadVideo,
    gallery: extracted.gallery,
    videos: extracted.videos,
    sections: extracted.sections,
  };
}
