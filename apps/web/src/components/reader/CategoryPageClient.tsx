"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowRight,
  Bell,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Eye,
} from "lucide-react";
import { EditorialImage } from "@/components/reader/EditorialImage";
import { GovtJobsHubClient } from "@/components/reader/GovtJobsHubClient";
import { AdSlot } from "@/components/shared/AdSlot";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { apiClient } from "@/lib/api-client";
import { mapPublicArticleToFixture } from "@/lib/article-adapter";
import { ARTICLES, CATEGORIES, type ArticleFixture } from "@/lib/mock-data";

export function CategoryPageClient() {
  const params = useParams<{ slug: string }>();
  const { isAuthenticated } = useAuth();
  const slug = (params?.slug ?? "technology").toLowerCase();
  const fallbackCategory =
    CATEGORIES.find((c) => c.slug === slug) ?? CATEGORIES[0]!;
  const fallbackItems = ARTICLES.filter(
    (a) => a.categorySlug === fallbackCategory.slug,
  );
  const [siblingCategories, setSiblingCategories] =
    React.useState(CATEGORIES);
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
      .list()
      .then((cats) => {
        if (active && cats.length > 0) {
          setSiblingCategories(
            cats.map((c) => ({
              id: c.id,
              name: c.name,
              slug: c.slug,
              description: c.description ?? "",
              articleCount: c._count?.primaryArticles ?? 0,
              subscriberCount: 0,
              color: "#132e57",
            })),
          );
        }
      })
      .catch(() => undefined);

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
  const leadStory = displayArticles[0];
  const gridStories = displayArticles.slice(1);

  if (slug === "government-jobs") {
    return <GovtJobsHubClient editorialArticles={displayArticles} />;
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6">
      {/* Breadcrumb + Sibling Sections Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
        <nav
          aria-label="Section breadcrumb"
          className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]"
        >
          <Link href="/" className="hover:text-[var(--brand-primary)]">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="font-bold text-[var(--brand-crimson)]">
            {category.name}
          </span>
        </nav>

        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
          {siblingCategories.slice(0, 7).map((c) => (
            <Link
              key={c.id}
              href={`/categories/${c.slug}`}
              className={`shrink-0 rounded-md px-3 py-1 text-[11px] font-semibold transition-colors ${
                c.slug === slug
                  ? "bg-[var(--brand-crimson)] text-white"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {c.name}
            </Link>
          ))}
        </div>
      </div>

      {/* Category Header */}
      <div className="flex flex-col justify-between gap-4 rounded-md border border-[var(--border-subtle)] border-l-4 border-l-[var(--brand-crimson)] bg-[var(--bg-surface)] p-6 sm:flex-row sm:items-center sm:p-8 shadow-xs">
        <div className="space-y-2">
          <Badge tone="crimson">Section Desk</Badge>
          <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
            {category.name}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
            {category.description}
          </p>
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {category.articleCount} published stories ·{" "}
            {category.subscriberCount.toLocaleString()} followers
          </p>
        </div>

        <Button
          variant={subscribed ? "outline" : "crimson"}
          size="lg"
          iconLeft={subscribed ? <Check /> : <Bell />}
          onClick={() => void handleToggleSubscribe()}
        >
          {subscribed
            ? `Subscribed to ${category.name}`
            : `Follow ${category.name}`}
        </Button>
      </div>

      {/* Lead Section Story Split Card */}
      {leadStory && (
        <Link
          href={`/articles/${leadStory.categorySlug}/${leadStory.slug}`}
          className="group tl-card-elevate grid overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs hover:shadow-md lg:grid-cols-12"
        >
          <div className="lg:col-span-7">
            <EditorialImage
              src={leadStory.coverImage}
              alt={leadStory.title}
              fallbackGradient={leadStory.accentGradient}
              priority
              className="aspect-[16/9] h-full w-full p-4 flex items-end justify-between text-white"
              imgClassName="transition-transform duration-700 group-hover:scale-[1.03]"
            >
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
              <div className="relative z-10 flex items-center gap-2">
                <span className="rounded bg-[var(--brand-crimson)] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                  Lead Dispatch
                </span>
                {leadStory.gallery && leadStory.gallery.length > 1 && (
                  <span className="inline-flex items-center gap-1 rounded bg-black/55 px-2 py-0.5 text-[10px] font-semibold backdrop-blur-xs">
                    <Camera className="h-3 w-3" aria-hidden="true" />
                    {leadStory.gallery.length}
                  </span>
                )}
              </div>
            </EditorialImage>
          </div>
          <div className="flex flex-col justify-center space-y-3 p-6 sm:p-8 lg:col-span-5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--brand-crimson)]">
              {leadStory.categoryName}
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
              {leadStory.title}
            </h2>
            <p className="line-clamp-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              {leadStory.subtitle}
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
              <span className="font-semibold text-[var(--text-primary)]">
                {leadStory.authorName} · {leadStory.publishedAt}
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-[var(--brand-primary)]">
                Read Story
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
          </div>
        </Link>
      )}

      <AdSlot
        slot="CATEGORY_BANNER"
        title={`${category.name} Briefing Sponsor — Enterprise Reliability Benchmark`}
        advertiser="TrendingLines Direct"
      />

      {/* Section Grid */}
      {gridStories.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {gridStories.map((article) => (
            <Link
              key={article.id}
              href={`/articles/${article.categorySlug}/${article.slug}`}
              className="group tl-card-elevate flex flex-col overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs hover:shadow-md"
            >
              <EditorialImage
                src={article.coverImage}
                alt={article.title}
                fallbackGradient={article.accentGradient}
                className="aspect-[16/10] p-4 flex items-end justify-between text-white"
                imgClassName="transition-transform duration-500 group-hover:scale-105"
              >
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="relative z-10 flex w-full items-center justify-between gap-2">
                  <span className="rounded bg-[var(--brand-crimson)] px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                    {article.categoryName}
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    {article.gallery && article.gallery.length > 1 && (
                      <span className="inline-flex items-center gap-1 rounded bg-black/55 px-2 py-0.5 backdrop-blur-xs">
                        <Camera className="h-3 w-3" aria-hidden="true" />
                        {article.gallery.length}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded bg-black/55 px-2 py-0.5 backdrop-blur-xs">
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      {article.views.toLocaleString()}
                    </span>
                  </div>
                </div>
              </EditorialImage>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="font-serif text-xl font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                  {article.title}
                </h3>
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
      )}
    </div>
  );
}
