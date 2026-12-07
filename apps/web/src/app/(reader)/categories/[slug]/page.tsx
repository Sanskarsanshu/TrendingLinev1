"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Bell, Check, Clock, Eye } from "lucide-react";
import { AdSlot } from "@/components/shared/AdSlot";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ARTICLES, CATEGORIES } from "@/lib/mock-data";

export default function CategoryPage() {
  const params = useParams<{ slug: string }>();
  const slug = (params?.slug ?? "technology").toLowerCase();
  const category =
    CATEGORIES.find((c) => c.slug === slug) ?? CATEGORIES[0]!;
  const items = ARTICLES.filter((a) => a.categorySlug === category.slug);
  const displayArticles = items.length > 0 ? items : ARTICLES.slice(0, 3);
  const [subscribed, setSubscribed] = React.useState(false);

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
          onClick={() => setSubscribed((v) => !v)}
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
