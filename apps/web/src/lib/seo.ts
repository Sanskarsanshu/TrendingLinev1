import { API_BASE_URL, resolveMediaUrl, type PublicArticleItem } from "@/lib/api-client";
import { CATEGORIES } from "@/lib/mock-data";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  process.env.WEB_URL ??
  "http://localhost:3000"
).replace(/\/+$/, "");

export const SITE_NAME = "TrendingLines";
export const SITE_TAGLINE = "Independent News & Editorial";
export const SITE_DESCRIPTION =
  "TrendingLines is a personalized digital news and editorial publishing platform covering Technology, Business, Politics, World, Health, Science, Sports, and Arts & Culture.";
export const DEFAULT_OG_IMAGE = "/assets/brand/logo.png";

export const SOCIAL_PROFILES = [
  "https://x.com/TrendingLinenew",
  "https://www.linkedin.com/company/trending-lines/",
  "https://www.instagram.com/trendinglinesnews/",
  "https://www.youtube.com/@TrendingLinesNews",
] as const;

export function absoluteUrl(pathOrUrl: string): string {
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return SITE_URL;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  const leading = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${SITE_URL}${leading}`;
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function escapeXml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export interface ServerCategorySummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export async function fetchPublicCategoriesServer(): Promise<ServerCategorySummary[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/categories`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as { data?: ServerCategorySummary[] } | ServerCategorySummary[];
    const list = Array.isArray(json) ? json : (json.data ?? []);
    if (list.length > 0) {
      return list;
    }
  } catch {
    // Fall back to curated categories during offline builds or API hiccups
  }

  return CATEGORIES.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description,
  }));
}

export async function fetchPublicArticlesServer(
  limit = 50,
): Promise<PublicArticleItem[]> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/articles?limit=${encodeURIComponent(String(limit))}`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: PublicArticleItem[] } | PublicArticleItem[];
    return Array.isArray(json) ? json : (json.data ?? []);
  } catch {
    return [];
  }
}

export async function fetchPublicArticleBySlugServer(
  slug: string,
): Promise<PublicArticleItem | null> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/articles/${encodeURIComponent(slug)}`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: PublicArticleItem } | PublicArticleItem;
    if (json && typeof json === "object" && "data" in json && json.data) {
      return json.data;
    }
    return (json as PublicArticleItem) ?? null;
  } catch {
    return null;
  }
}

export async function fetchPublicCategoryBySlugServer(slug: string): Promise<{
  category: ServerCategorySummary;
  articles: PublicArticleItem[];
  total: number;
} | null> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/categories/${encodeURIComponent(slug)}`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: {
        category: ServerCategorySummary;
        articles: PublicArticleItem[];
      };
      meta?: { total?: number };
    };
    if (!json?.data?.category) return null;
    return {
      category: json.data.category,
      articles: json.data.articles ?? [],
      total: json.meta?.total ?? json.data.articles?.length ?? 0,
    };
  } catch {
    return null;
  }
}

export function buildOrganizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    name: SITE_NAME,
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl(DEFAULT_OG_IMAGE),
    },
    sameAs: [...SOCIAL_PROFILES],
    contactPoint: {
      "@type": "ContactPoint",
      email: "contact@trendinglines.com",
      contactType: "editorial",
      areaServed: "IN",
      availableLanguage: ["en"],
    },
  };
}

export function buildWebSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_DESCRIPTION,
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; url: string }>,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: absoluteUrl(item.url),
    })),
  };
}

export function buildNewsArticleJsonLd(input: {
  title: string;
  description: string;
  url: string;
  images: string[];
  datePublished: string;
  dateModified?: string;
  authorName: string;
  section: string;
  keywords?: string[];
}) {
  const uniqueImages = Array.from(
    new Set(
      input.images
        .map((img) => resolveMediaUrl(img) ?? img)
        .filter((img): img is string => Boolean(img))
        .map((img) => absoluteUrl(img)),
    ),
  );

  if (uniqueImages.length === 0) {
    uniqueImages.push(absoluteUrl(DEFAULT_OG_IMAGE));
  }

  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": absoluteUrl(input.url),
    },
    headline: input.title,
    description: input.description,
    image: uniqueImages,
    datePublished: input.datePublished,
    dateModified: input.dateModified ?? input.datePublished,
    author: {
      "@type": "Person",
      name: input.authorName,
    },
    publisher: {
      "@type": "NewsMediaOrganization",
      name: SITE_NAME,
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl(DEFAULT_OG_IMAGE),
      },
    },
    articleSection: input.section,
    ...(input.keywords && input.keywords.length > 0
      ? { keywords: input.keywords.join(", ") }
      : {}),
    inLanguage: "en",
  };
}

export function buildCollectionPageJsonLd(input: {
  name: string;
  description: string;
  url: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.url),
    isPartOf: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: SITE_URL,
    },
  };
}
