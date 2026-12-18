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

  let govtEntries: MetadataRoute.Sitemap = [];
  try {
    const apiBase = (
      process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1"
    ).replace(/\/+$/, "");
    const res = await fetch(`${apiBase}/govt-jobs?limit=50`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = (await res.json()) as {
        data?: Array<{ slug: string; updatedAt?: string; publishedAt?: string }>;
      };
      govtEntries = (json.data ?? []).map((n) => ({
        url: absoluteUrl(`/govt-jobs/${n.slug}`),
        lastModified: new Date(n.updatedAt ?? n.publishedAt ?? now.toISOString()),
        changeFrequency: "hourly" as const,
        priority: 0.85,
      }));
    }
  } catch {
    govtEntries = [];
  }

  return [...staticEntries, ...categoryEntries, ...articleEntries, ...govtEntries];
}
