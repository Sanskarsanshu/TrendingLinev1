import type { MetadataRoute } from "next";
import {
  absoluteUrl,
  fetchPublicArticlesServer,
  fetchPublicCategoriesServer,
} from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const [categories, articles] = await Promise.all([
    fetchPublicCategoriesServer(),
    fetchPublicArticlesServer(100),
  ]);

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl("/"),
      lastModified: now,
      changeFrequency: "hourly",
      priority: 1.0,
    },
    {
      url: absoluteUrl("/search"),
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.6,
    },
    {
      url: absoluteUrl("/editorial-policy"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: absoluteUrl("/privacy"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: absoluteUrl("/terms"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];

  const categoryEntries: MetadataRoute.Sitemap = categories.map((cat) => ({
    url: absoluteUrl(`/categories/${cat.slug}`),
    lastModified: now,
    changeFrequency: "hourly",
    priority: 0.8,
  }));

  const articleEntries: MetadataRoute.Sitemap = articles.map((article) => ({
    url: absoluteUrl(
      `/articles/${article.primaryCategory.slug}/${article.slug}`,
    ),
    lastModified: new Date(
      article.updatedAt ?? article.publishedAt ?? now.toISOString(),
    ),
    changeFrequency: "hourly",
    priority: 0.9,
  }));

  return [...staticEntries, ...categoryEntries, ...articleEntries];
}
