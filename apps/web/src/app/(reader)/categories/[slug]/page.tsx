"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Bell, Check, Clock, Eye } from "lucide-react";
import { AdSlot } from "@/components/shared/AdSlot";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { apiClient } from "@/lib/api-client";
import { mapPublicArticleToFixture } from "@/lib/article-adapter";
import { ARTICLES, CATEGORIES, type ArticleFixture } from "@/lib/mock-data";

export default function CategoryPage() {
  const params = useParams<{ slug: string }>();
  const { isAuthenticated } = useAuth();
  const slug = (params?.slug ?? "technology").toLowerCase();
  const fallbackCategory =
    CATEGORIES.find((c) => c.slug === slug) ?? CATEGORIES[0]!;
  const fallbackItems = ARTICLES.filter(
    (a) => a.categorySlug === fallbackCategory.slug,
  );
  const [categoryMeta, setCategoryMeta] = React.useState<{
    id: string;
    name: string;
    slug: string;
    description: string;
    articleCount: number;
    subscriberCount: number;
  }>(fallbackCategory);
  const [displayArticles, setDisplayArticles] = React.useState<ArticleFixture[]>(
    fallbackItems.length > 0 ? fallbackItems : ARTICLES.slice(0, 3),
  );
  const [subscribed, setSubscribed] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    apiClient.categories
      .getBySlug(slug)
      .then((res) => {
        if (!active) return;
        setCategoryMeta({
          id: res.category.id,
          name: res.category.name,
          slug: res.category.slug,
          description: res.category.description ?? fallbackCategory.description,
          articleCount: res.meta.total,
          subscriberCount: fallbackCategory.subscriberCount,
        });
        if (res.articles.length > 0) {
          setDisplayArticles(res.articles.map(mapPublicArticleToFixture));
        }
      })
      .catch(() => undefined);

    if (isAuthenticated) {
      apiClient.reader
        .getSubscriptions()
        .then((subs) => {
          if (!active) return;
          setSubscribed(
            subs.categories.some((c) => c.category.slug === slug),
          );
        })
        .catch(() => undefined);
    }

    return () => {
      active = false;
    };
  }, [slug, isAuthenticated, fallbackCategory]);

  const handleToggleSubscribe = async () => {
    const next = !subscribed;
    setSubscribed(next);
    if (!isAuthenticated) return;
    try {
      if (next) {
        await apiClient.reader.subscribeCategory(categoryMeta.id);
      } else {
        await apiClient.reader.unsubscribeCategory(categoryMeta.id);
      }
    } catch {
      setSubscribed(!next);
    }
  };

  const category = categoryMeta;

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="space-y-2">
          <Badge tone="navy">Category Section</Badge>
          <h1 className="font-serif text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl">
            {category.name}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
            {category.description}
          </p>
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {category.articleCount} published stories ·{" "}
            {category.subscriberCount.toLocaleString()} subscribers
          </p>
        </div>

        <Button
          variant={subscribed ? "outline" : "crimson"}
          size="lg"
          iconLeft={subscribed ? <Check /> : <Bell />}
          onClick={() => void handleToggleSubscribe()}
        >
          {subscribed ? `Subscribed to ${category.name}` : `Subscribe to ${category.name}`}
        </Button>
      </div>

      <AdSlot
        slot="CATEGORY_BANNER"
        title={`${category.name} Briefing Sponsor — Enterprise Reliability Benchmark`}
        advertiser="TrendingLines Direct"
      />

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {displayArticles.map((article) => (
          <Link
            key={article.id}
            href={`/articles/${article.categorySlug}/${article.slug}`}
            className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs hover:shadow-md transition-all"
          >
            <div
              className={`aspect-[16/10] bg-gradient-to-br ${article.accentGradient} p-4 flex items-end justify-between text-white`}
            >
              <span className="rounded bg-black/35 px-2.5 py-0.5 text-[11px] font-semibold uppercase">
                {article.categoryName}
              </span>
              <span className="flex items-center gap-1 text-xs">
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                {article.views.toLocaleString()}
              </span>
            </div>
            <div className="flex flex-1 flex-col p-5">
              <h2 className="font-serif text-xl font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                {article.title}
              </h2>
              <p className="mt-2 line-clamp-2 text-sm text-[var(--text-secondary)]">
                {article.excerpt}
              </p>
              <div className="mt-auto pt-4 flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>{article.authorName}</span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {article.readTimeMinutes}m
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
