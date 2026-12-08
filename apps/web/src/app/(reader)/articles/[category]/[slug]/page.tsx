import type { Metadata } from "next";
import { ArticleDetailClient } from "@/components/reader/ArticleDetailClient";
import { resolveMediaUrl } from "@/lib/api-client";
import { mapPublicArticleToFixture } from "@/lib/article-adapter";
import { ARTICLES } from "@/lib/mock-data";
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  absoluteUrl,
  buildBreadcrumbJsonLd,
  buildNewsArticleJsonLd,
  fetchPublicArticleBySlugServer,
  serializeJsonLd,
} from "@/lib/seo";

interface PageParams {
  params: Promise<{ category: string; slug: string }>;
}

function collectArticleSeoData(
  categoryParam: string,
  slugParam: string,
  live: Awaited<ReturnType<typeof fetchPublicArticleBySlugServer>>,
) {
  if (live) {
    const mapped = mapPublicArticleToFixture(live);
    const title = live.seoTitle?.trim() || live.title;
    const description =
      live.metaDescription?.trim() ||
      live.excerpt?.trim() ||
      live.subtitle?.trim() ||
      mapped.excerpt;
    const canonicalPath = `/articles/${live.primaryCategory.slug}/${live.slug}`;
    const canonicalUrl = live.canonicalUrl?.trim() || absoluteUrl(canonicalPath);
    const images = Array.from(
      new Set(
        [
          live.featuredImage?.publicUrl
            ? resolveMediaUrl(live.featuredImage.publicUrl)
            : null,
          ...(mapped.gallery ?? []).map((g) => g.url),
          mapped.coverImage,
        ]
          .filter((u): u is string => Boolean(u))
          .map((u) => absoluteUrl(u)),
      ),
    );
    const tags = live.tags?.map((t) => t.name) ?? mapped.tags;
    const keywords = [
      ...(live.focusKeyword ? [live.focusKeyword] : []),
      ...tags,
    ];
    const publishedTime =
      live.publishedAt ?? live.createdAt ?? new Date().toISOString();
    const modifiedTime = live.updatedAt ?? publishedTime;

    return {
      title,
      headline: live.title,
      description,
      canonicalPath,
      canonicalUrl,
      categoryName: live.primaryCategory.name,
      categorySlug: live.primaryCategory.slug,
      authorName: live.author.name,
      images: images.length > 0 ? images : [absoluteUrl(DEFAULT_OG_IMAGE)],
      keywords,
      tags,
      publishedTime,
      modifiedTime,
    };
  }

  const fixture = ARTICLES.find((a) => a.slug === slugParam) ?? ARTICLES[0]!;
  const categorySlug = fixture.categorySlug || categoryParam || "technology";
  const canonicalPath = `/articles/${categorySlug}/${fixture.slug}`;
  const images = [
    fixture.coverImage,
    ...(fixture.gallery ?? []).map((g) => g.url),
  ].map((u) => absoluteUrl(u));

  return {
    title: fixture.title,
    headline: fixture.title,
    description: fixture.excerpt || fixture.subtitle,
    canonicalPath,
    canonicalUrl: absoluteUrl(canonicalPath),
    categoryName: fixture.categoryName,
    categorySlug,
    authorName: fixture.authorName,
    images,
    keywords: fixture.tags,
    tags: fixture.tags,
    publishedTime: "2026-12-01T09:00:00.000Z",
    modifiedTime: "2026-12-01T09:00:00.000Z",
  };
}

export async function generateMetadata({ params }: PageParams): Promise<Metadata> {
  const { category, slug } = await params;
  const live = await fetchPublicArticleBySlugServer(slug);
  const seo = collectArticleSeoData(category, slug, live);

  return {
    title: seo.title,
    description: seo.description,
    keywords: seo.keywords,
    authors: [{ name: seo.authorName }],
    alternates: {
      canonical: seo.canonicalUrl,
    },
    openGraph: {
      type: "article",
      url: seo.canonicalUrl,
      siteName: SITE_NAME,
      title: seo.title,
      description: seo.description,
      publishedTime: seo.publishedTime,
      modifiedTime: seo.modifiedTime,
      section: seo.categoryName,
      authors: [seo.authorName],
      tags: seo.tags,
      images: seo.images.slice(0, 4).map((url) => ({
        url,
        alt: seo.headline,
      })),
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
      images: [seo.images[0] ?? absoluteUrl(DEFAULT_OG_IMAGE)],
    },
  };
}

export default async function ArticleDetailPage({ params }: PageParams) {
  const { category, slug } = await params;
  const live = await fetchPublicArticleBySlugServer(slug);
  const seo = collectArticleSeoData(category, slug, live);

  const newsArticleJsonLd = buildNewsArticleJsonLd({
    title: seo.headline,
    description: seo.description,
    url: seo.canonicalUrl,
    images: seo.images,
    datePublished: seo.publishedTime,
    dateModified: seo.modifiedTime,
    authorName: seo.authorName,
    section: seo.categoryName,
    keywords: seo.keywords,
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: "/" },
    { name: seo.categoryName, url: `/categories/${seo.categorySlug}` },
    { name: seo.headline, url: seo.canonicalPath },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(newsArticleJsonLd),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(breadcrumbJsonLd),
        }}
      />
      <ArticleDetailClient initialLiveArticle={live} />
    </>
  );
}
