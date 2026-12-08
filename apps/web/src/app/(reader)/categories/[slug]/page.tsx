import type { Metadata } from "next";
import { CategoryPageClient } from "@/components/reader/CategoryPageClient";
import { CATEGORIES } from "@/lib/mock-data";
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  absoluteUrl,
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  fetchPublicCategoryBySlugServer,
  serializeJsonLd,
} from "@/lib/seo";

interface PageParams {
  params: Promise<{ slug: string }>;
}

async function resolveCategoryMeta(slug: string) {
  const normalized = slug.toLowerCase();
  const live = await fetchPublicCategoryBySlugServer(normalized);
  if (live?.category) {
    return {
      name: live.category.name,
      slug: live.category.slug,
      description:
        live.category.description ??
        `Latest reporting, analysis, and dispatches in ${live.category.name} on ${SITE_NAME}.`,
    };
  }
  const fallback = CATEGORIES.find((c) => c.slug === normalized);
  if (fallback) {
    return {
      name: fallback.name,
      slug: fallback.slug,
      description: fallback.description,
    };
  }
  const label = normalized
    .split("-")
    .map((p) => (p ? p.charAt(0).toUpperCase() + p.slice(1) : ""))
    .join(" ");
  return {
    name: label || "News Section",
    slug: normalized,
    description: `Latest reporting, analysis, and dispatches in ${label || "News"} on ${SITE_NAME}.`,
  };
}

export async function generateMetadata({ params }: PageParams): Promise<Metadata> {
  const { slug } = await params;
  const cat = await resolveCategoryMeta(slug);
  const url = absoluteUrl(`/categories/${cat.slug}`);

  return {
    title: cat.name,
    description: cat.description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      type: "website",
      url,
      siteName: SITE_NAME,
      title: `${cat.name} | ${SITE_NAME}`,
      description: cat.description,
      images: [absoluteUrl(DEFAULT_OG_IMAGE)],
    },
    twitter: {
      card: "summary_large_image",
      title: `${cat.name} | ${SITE_NAME}`,
      description: cat.description,
      images: [absoluteUrl(DEFAULT_OG_IMAGE)],
    },
  };
}

export default async function CategoryPage({ params }: PageParams) {
  const { slug } = await params;
  const cat = await resolveCategoryMeta(slug);
  const categoryPath = `/categories/${cat.slug}`;

  const collectionJsonLd = buildCollectionPageJsonLd({
    name: `${cat.name} — ${SITE_NAME}`,
    description: cat.description,
    url: categoryPath,
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: "/" },
    { name: cat.name, url: categoryPath },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(collectionJsonLd),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(breadcrumbJsonLd),
        }}
      />
      <CategoryPageClient />
    </>
  );
}
