"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Camera,
  Check,
  Clock,
  Eye,
  Flame,
  Plus,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { EditorialImage } from "@/components/reader/EditorialImage";
import { AdSlot } from "@/components/shared/AdSlot";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { apiClient, type GovtNoticeItem } from "@/lib/api-client";
import { mapPublicArticleToFixture } from "@/lib/article-adapter";
import {
  ARTICLES,
  CATEGORIES,
  CREATORS,
  type ArticleFixture,
} from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export default function ReaderHomePage() {
  const { isAuthenticated } = useAuth();
  const [articles, setArticles] = React.useState<ArticleFixture[]>(ARTICLES);
  const [trendingArticles, setTrendingArticles] = React.useState<
    ArticleFixture[]
  >(() => [...ARTICLES].sort((a, b) => b.views - a.views).slice(0, 5));
  const [govtWatch, setGovtWatch] = React.useState<GovtNoticeItem[]>([]);
  const [categories, setCategories] = React.useState(CATEGORIES);
  const [activeCategory, setActiveCategory] = React.useState<string>("all");
  const [followedCreators, setFollowedCreators] = React.useState<string[]>([
    "cr-sanskar",
  ]);
  const [savedIds, setSavedIds] = React.useState<string[]>([]);
  const [canScrollPrev, setCanScrollPrev] = React.useState(false);
  const [canScrollNext, setCanScrollNext] = React.useState(true);
  const carouselRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem("tl_saved_articles");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSavedIds(parsed.filter((v): v is string => typeof v === "string"));
        }
      }
    } catch {
      /* ignore localStorage error */
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    apiClient.articles
      .recommended(16)
      .then((items) => {
        if (active && items.length >= 4) {
          setArticles(items.map(mapPublicArticleToFixture));
        }
      })
      .catch(() => undefined);

    apiClient.articles
      .trending(5)
      .then((items) => {
        if (active && items.length > 0) {
          setTrendingArticles(items.map(mapPublicArticleToFixture));
        }
      })
      .catch(() => undefined);

    apiClient.govtJobs
      .getBoard()
      .then((b) => {
        if (active) {
          setGovtWatch([...b.latestJobs.slice(0, 2), ...b.results.slice(0, 2)]);
        }
      })
      .catch(() => undefined);

    apiClient.categories
      .list()
      .then((cats) => {
        if (active && cats.length > 0) {
          setCategories(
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

    if (isAuthenticated) {
      apiClient.reader
        .getSubscriptions()
        .then((subs) => {
          if (active && subs.creators.length > 0) {
            setFollowedCreators(subs.creators.map((c) => c.creatorId));
          }
        })
        .catch(() => undefined);

      apiClient.reader
        .getBookmarks()
        .then((res) => {
          if (active && res.data.length > 0) {
            setSavedIds(res.data.map((b) => b.article.id));
          }
        })
        .catch(() => undefined);
    }

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const updateCarouselBounds = React.useCallback(() => {
    const el = carouselRef.current;
    if (!el) return;
    setCanScrollPrev(el.scrollLeft > 4);
    setCanScrollNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  React.useEffect(() => {
    const el = carouselRef.current;
    if (!el) return;
    updateCarouselBounds();
    el.addEventListener("scroll", updateCarouselBounds, { passive: true });
    window.addEventListener("resize", updateCarouselBounds);
    return () => {
      el.removeEventListener("scroll", updateCarouselBounds);
      window.removeEventListener("resize", updateCarouselBounds);
    };
  }, [articles, updateCarouselBounds]);

  const heroLead = articles[0]!;
  const subLeads = articles.slice(1, 3);
  const latestWire = articles.slice(1, 7);
  const promoSecond = articles[3] ?? articles[1] ?? ARTICLES[1]!;
  const promoThird = articles[4] ?? articles[2] ?? ARTICLES[2]!;
  const filteredFeatured =
    activeCategory === "all"
      ? articles.slice(0, 4)
      : articles.filter((a) => a.categorySlug === activeCategory).slice(0, 4);
  const featuredList =
    filteredFeatured.length > 0 ? filteredFeatured : articles.slice(0, 4);

  const toggleFollow = (id: string) => {
    const nextFollowing = !followedCreators.includes(id);
    setFollowedCreators((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
    if (isAuthenticated && !id.startsWith("cr-")) {
      const op = nextFollowing
        ? apiClient.reader.subscribeCreator(id)
        : apiClient.reader.unsubscribeCreator(id);
      void op.catch(() => undefined);
    }
  };

  const toggleBookmark = async (articleId: string) => {
    const isSaved = savedIds.includes(articleId);
    const next = isSaved
      ? savedIds.filter((id) => id !== articleId)
      : [...savedIds, articleId];
    setSavedIds(next);

    try {
      window.localStorage.setItem("tl_saved_articles", JSON.stringify(next));
    } catch {
      /* ignore localStorage error */
    }

    if (isAuthenticated && !articleId.startsWith("art-")) {
      try {
        await apiClient.articles.toggleBookmark(articleId);
      } catch {
        setSavedIds(savedIds);
      }
    }
  };

  const scrollCarousel = (dir: -1 | 1) => {
    carouselRef.current?.scrollBy({ left: dir * 360, behavior: "smooth" });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:px-6">
      {/* 1. Broadcast 3-Column Front Page Grid (NDTV + FT Layout) */}
      <section
        aria-label="Top stories and breaking wire"
        className="grid gap-6 lg:grid-cols-12"
      >
        {/* Left Column: Latest News Wire */}
        <div className="order-2 lg:order-1 lg:col-span-3 flex flex-col rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
          <div className="flex items-center justify-between border-b-2 border-[var(--brand-crimson)] pb-2.5">
            <h2 className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-[var(--text-primary)] uppercase">
              <span className="h-2 w-2 rounded-full bg-[var(--brand-crimson)]" />
              Latest News
            </h2>
            <Link
              href="/search"
              className="text-[11px] font-semibold text-[var(--brand-primary)] hover:underline"
            >
              All Wire &rarr;
            </Link>
          </div>

          <ul className="divide-y divide-[var(--border-subtle)] flex-1">
            {latestWire.map((item) => {
              const isSaved = savedIds.includes(item.id);
              return (
                <li key={`wire-${item.id}`} className="py-3 first:pt-3 last:pb-1">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/articles/${item.categorySlug}/${item.slug}`}
                      className="group min-w-0 flex-1 space-y-1"
                    >
                      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
                        <span className="text-[var(--brand-crimson)]">
                          {item.categoryName}
                        </span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="text-[var(--text-muted)]">
                          {item.readTimeMinutes}m
                        </span>
                      </div>
                      <h3 className="line-clamp-2 text-[13.5px] font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)] transition-colors">
                        {item.title}
                      </h3>
                    </Link>
                    <button
                      type="button"
                      onClick={() => void toggleBookmark(item.id)}
                      aria-pressed={isSaved}
                      aria-label={isSaved ? "Remove bookmark" : "Save story"}
                      className={cn(
                        "mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors",
                        isSaved
                          ? "bg-[var(--brand-primary)]/12 text-[var(--brand-primary)]"
                          : "text-[var(--text-muted)] hover:bg-[var(--bg-surface-muted)]",
                      )}
                    >
                      <Bookmark
                        className={cn("h-3.5 w-3.5", isSaved && "fill-current")}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Center Column: Primary Feature Story + Two Secondary Dispatch Cards */}
        <div className="order-1 lg:order-2 lg:col-span-6 space-y-4">
          <Link
            href={`/articles/${heroLead.categorySlug}/${heroLead.slug}`}
            className="group relative flex min-h-[340px] sm:min-h-[390px] flex-col justify-end overflow-hidden rounded-md border border-[var(--border-subtle)] shadow-md"
          >
            <EditorialImage
              src={heroLead.coverImage}
              alt={heroLead.title}
              fallbackGradient={heroLead.accentGradient}
              priority
              className="absolute inset-0 h-full w-full"
              imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/48 to-black/15" />
            <div className="relative p-5 sm:p-7 text-white space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded bg-[var(--brand-crimson)] px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider uppercase">
                  <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                  Top Story · {heroLead.categoryName}
                </span>
                {heroLead.gallery && heroLead.gallery.length > 1 && (
                  <span className="inline-flex items-center gap-1 rounded bg-black/60 px-2.5 py-0.5 text-[11px] font-medium text-white/95 backdrop-blur-xs">
                    <Camera className="h-3 w-3" aria-hidden="true" />
                    {heroLead.gallery.length} Photos
                  </span>
                )}
              </div>
              <h1 className="font-serif text-2xl sm:text-3xl lg:text-[2.05rem] font-bold leading-[1.15] tracking-tight group-hover:underline">
                {heroLead.title}
              </h1>
              <p className="line-clamp-2 text-sm leading-relaxed text-slate-200">
                {heroLead.subtitle}
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs text-slate-300">
                <span className="font-semibold text-white">
                  {heroLead.authorName}
                </span>
                <span>•</span>
                <span>{heroLead.publishedAt}</span>
                <span>•</span>
                <span>{heroLead.readTimeMinutes} min read</span>
              </div>
            </div>
          </Link>

          {/* Dual Sub-Lead Visual Cards directly beneath Top Story */}
          <div className="grid gap-4 sm:grid-cols-2">
            {subLeads.map((sub) => (
              <Link
                key={`sub-${sub.id}`}
                href={`/articles/${sub.categorySlug}/${sub.slug}`}
                className="group tl-card-elevate flex gap-3.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 shadow-xs hover:border-[var(--brand-primary)]/40 hover:shadow-md"
              >
                <EditorialImage
                  src={sub.coverImage}
                  alt={sub.title}
                  fallbackGradient={sub.accentGradient}
                  className="h-20 w-24 shrink-0 rounded-md"
                  imgClassName="transition-transform duration-500 group-hover:scale-105"
                />
                <div className="min-w-0 flex-1 flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-extrabold tracking-wider text-[var(--brand-crimson)] uppercase">
                      {sub.categoryName}
                    </span>
                    <h3 className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                      {sub.title}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                    {sub.authorName} · {sub.readTimeMinutes}m
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Right Column: Ranked Trending Now (01-05) + Personalize CTA */}
        <aside className="order-3 lg:col-span-3 flex flex-col gap-4">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs flex-1">
            <div className="flex items-center justify-between border-b-2 border-[var(--brand-primary)] pb-2.5">
              <h2 className="flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-[var(--text-primary)] uppercase">
                <TrendingUp
                  className="h-3.5 w-3.5 text-[var(--brand-crimson)]"
                  aria-hidden="true"
                />
                Trending Now
              </h2>
              <Badge tone="crimson">Most Read</Badge>
            </div>

            <ol className="divide-y divide-[var(--border-subtle)]">
              {trendingArticles.slice(0, 5).map((item, idx) => (
                <li
                  key={`trnd-${item.id}`}
                  className="py-3 first:pt-3 last:pb-1"
                >
                  <Link
                    href={`/articles/${item.categorySlug}/${item.slug}`}
                    className="group flex items-start gap-3"
                  >
                    <span className="font-mono text-lg font-extrabold leading-none text-[var(--brand-crimson)]/80 pt-0.5 w-5 shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="line-clamp-2 text-[13px] font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                        {item.title}
                      </h3>
                      <div className="mt-1 flex items-center gap-2 text-[10.5px] text-[var(--text-muted)]">
                        <span className="font-semibold text-[var(--text-secondary)]">
                          {item.categoryName}
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          {item.views.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-md border border-[var(--border-subtle)] bg-gradient-to-br from-[#0b192c] via-[#132e57] to-[#175a67] p-4 text-white shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/75">
              Reader Briefing
            </p>
            <p className="mt-1 font-serif text-base font-semibold leading-snug">
              Tailor your daily feed &amp; instant topic alerts.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <Link
                href={isAuthenticated ? "/account" : "/login"}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--brand-crimson)] px-3 py-1.5 text-xs font-bold text-white hover:opacity-90 transition-opacity"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {isAuthenticated ? "Personalize Feed" : "Sign In / Join"}
              </Link>
            </div>
          </div>
        </aside>
      </section>

      {/* 2. Clearly Labeled Top Leaderboard Ad Slot */}
      <AdSlot
        slot="HOME_TOP_BANNER"
        title="CloudScale Sovereign Compute — Regional AI Clusters with Full Audit Trails"
        advertiser="CloudScale Systems"
      />

      {/* 3. Sectioned Quick Category Filter Bar + 4-Column News Grid */}
      <section aria-label="Section news desk" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 shadow-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-bold transition-colors",
                activeCategory === "all"
                  ? "bg-[var(--brand-crimson)] text-white"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]",
              )}
            >
              All Sections
            </button>
            {categories.slice(0, 7).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.slug)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                  activeCategory === cat.slug
                    ? "bg-[var(--brand-crimson)] text-white"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]",
                )}
              >
                {cat.name}
              </button>
            ))}
          </div>
          <Link
            href={
              activeCategory === "all"
                ? "/search"
                : `/categories/${activeCategory}`
            }
            className="inline-flex items-center gap-1 text-xs font-bold text-[var(--brand-primary)] hover:underline"
          >
            {activeCategory === "all" ? "Full Archive" : `More in ${activeCategory}`}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featuredList.map((article) => {
            const isSaved = savedIds.includes(article.id);
            return (
              <div
                key={article.id}
                className="group tl-card-elevate flex flex-col overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs hover:shadow-md"
              >
                <Link href={`/articles/${article.categorySlug}/${article.slug}`}>
                  <EditorialImage
                    src={article.coverImage}
                    alt={article.title}
                    fallbackGradient={article.accentGradient}
                    className="aspect-[16/10] w-full flex items-end justify-between p-3.5"
                    imgClassName="transition-transform duration-500 group-hover:scale-105"
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                    <div className="relative z-10 flex w-full items-end justify-between gap-2">
                      <span className="rounded bg-[var(--brand-crimson)] px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-white uppercase">
                        {article.categoryName}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {article.gallery && article.gallery.length > 1 && (
                          <span className="inline-flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                            <Camera className="h-2.5 w-2.5" aria-hidden="true" />
                            {article.gallery.length}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white/95 backdrop-blur-xs">
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          {article.views.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </EditorialImage>
                </Link>
                <div className="flex flex-1 flex-col p-4">
                  <Link
                    href={`/articles/${article.categorySlug}/${article.slug}`}
                    className="block"
                  >
                    <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                      {article.title}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {article.excerpt}
                    </p>
                  </Link>
                  <div className="mt-auto pt-3 flex items-center justify-between border-t border-[var(--border-subtle)]/70 text-[11px] text-[var(--text-muted)]">
                    <span className="truncate font-medium text-[var(--text-secondary)]">
                      {article.authorName} · {article.readTimeMinutes}m
                    </span>
                    <button
                      type="button"
                      onClick={() => void toggleBookmark(article.id)}
                      aria-pressed={isSaved}
                      aria-label={isSaved ? "Remove bookmark" : "Bookmark story"}
                      className={cn(
                        "inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors",
                        isSaved
                          ? "bg-[var(--brand-primary)]/12 text-[var(--brand-primary)]"
                          : "hover:bg-[var(--bg-surface-muted)]",
                      )}
                    >
                      <Bookmark
                        className={cn("h-3.5 w-3.5", isSaved && "fill-current")}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Asymmetric Editorial Spotlight Bento + Explicit Partner Slot */}
      <section aria-label="Editorial spotlight" className="space-y-5">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
          <h2 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
            In-Depth &amp; Analysis
          </h2>
          <Badge tone="navy">Curated Mix</Badge>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <Link
            href={`/articles/${promoSecond.categorySlug}/${promoSecond.slug}`}
            className="group tl-card-elevate flex flex-col justify-between overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs hover:shadow-md lg:col-span-5"
          >
            <EditorialImage
              src={promoSecond.coverImage}
              alt={promoSecond.title}
              fallbackGradient={promoSecond.accentGradient}
              className="aspect-[16/10] w-full rounded-md p-4 flex items-end justify-between"
              imgClassName="transition-transform duration-500 group-hover:scale-105"
            >
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
              <div className="relative z-10 flex w-full items-center justify-between">
                <span className="rounded bg-[var(--brand-crimson)] px-2.5 py-1 text-xs font-bold text-white uppercase">
                  {promoSecond.categoryName}
                </span>
                {promoSecond.gallery && promoSecond.gallery.length > 1 && (
                  <span className="inline-flex items-center gap-1 rounded bg-black/55 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    {promoSecond.gallery.length} Photos
                  </span>
                )}
              </div>
            </EditorialImage>
            <div className="mt-5 space-y-2.5">
              <h3 className="font-serif text-2xl font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                {promoSecond.title}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {promoSecond.subtitle}
              </p>
              <p className="pt-1 text-xs font-medium text-[var(--text-muted)]">
                {promoSecond.authorName} · {promoSecond.publishedAt}
              </p>
            </div>
          </Link>

          <div className="flex flex-col gap-5 lg:col-span-4">
            <div className="rounded-md border border-amber-400/60 bg-[var(--bg-surface)] p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <Badge tone="warning">Sponsored</Badge>
                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                  Paid Post from VoltGrid
                </span>
              </div>
              <div className="mt-3 rounded-md bg-gradient-to-r from-[#175a67] to-[#0b192c] p-4 text-white">
                <p className="text-xs font-medium text-white/80">Energy Brief</p>
                <h3 className="mt-1 text-lg font-bold leading-snug">
                  2027 Grid-Scale Storage Benchmarks for Industrial Campuses
                </h3>
              </div>
              <p className="mt-3 text-xs text-[var(--text-secondary)]">
                Clearly labeled partner content separated visually from independent editorial reporting.
              </p>
            </div>

            <Link
              href={`/articles/${promoThird.categorySlug}/${promoThird.slug}`}
              className="group tl-card-elevate flex flex-1 flex-col justify-between overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--brand-primary)]/40 hover:shadow-md"
            >
              <EditorialImage
                src={promoThird.coverImage}
                alt={promoThird.title}
                fallbackGradient={promoThird.accentGradient}
                className="aspect-[21/9] w-full rounded-md mb-3"
                imgClassName="transition-transform duration-500 group-hover:scale-105"
              >
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <span className="relative z-10 m-2.5 inline-block rounded bg-black/55 px-2 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase">
                  {promoThird.categoryName}
                </span>
              </EditorialImage>
              <div>
                <h3 className="text-base font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                  {promoThird.title}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-xs text-[var(--text-secondary)]">
                  {promoThird.excerpt}
                </p>
              </div>
            </Link>
          </div>

          <div className="flex flex-col gap-3 lg:col-span-3">
            {articles.slice(3, 6).map((item) => (
              <Link
                key={item.id}
                href={`/articles/${item.categorySlug}/${item.slug}`}
                className="group tl-card-elevate flex flex-1 items-start gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--brand-primary)]/40 hover:shadow-sm"
              >
                <EditorialImage
                  src={item.coverImage}
                  alt={item.title}
                  fallbackGradient={item.accentGradient}
                  className="h-16 w-16 shrink-0 rounded-md"
                  imgClassName="transition-transform duration-500 group-hover:scale-105"
                />
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold tracking-wider text-[var(--brand-crimson)] uppercase">
                    {item.categoryName}
                  </span>
                  <h3 className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                    {item.authorName} · {item.readTimeMinutes}m
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Horizontal Deep-Dive Collections Carousel */}
      <section aria-label="Curated collections" className="space-y-5">
        <div className="flex items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-2.5">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
              Deep-Dive Collections
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Multi-part investigations and special reports from our newsroom editors.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              disabled={!canScrollPrev}
              aria-label="Scroll collections left"
              onClick={() => scrollCarousel(-1)}
            >
              <ArrowLeft />
            </Button>
            <Button
              variant="outline"
              size="icon"
              disabled={!canScrollNext}
              aria-label="Scroll collections right"
              onClick={() => scrollCarousel(1)}
            >
              <ArrowRight />
            </Button>
          </div>
        </div>

        <div
          ref={carouselRef}
          className="flex gap-5 overflow-x-auto pb-2 snap-x snap-mandatory hide-scrollbar"
        >
          {articles.map((item) => (
            <Link
              key={`col-${item.id}`}
              href={`/articles/${item.categorySlug}/${item.slug}`}
              className="group tl-card-elevate flex min-w-[280px] max-w-[330px] shrink-0 snap-start flex-col justify-between rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:shadow-md"
            >
              <div>
                <EditorialImage
                  src={item.coverImage}
                  alt={item.title}
                  fallbackGradient={item.accentGradient}
                  className="aspect-[3/2] w-full rounded-md p-3.5 flex items-end justify-between"
                  imgClassName="transition-transform duration-500 group-hover:scale-105"
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                  <div className="relative z-10 flex w-full items-center justify-between gap-2">
                    <span className="rounded bg-black/55 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs">
                      {item.categoryName}
                    </span>
                    {item.gallery && item.gallery.length > 1 && (
                      <span className="inline-flex items-center gap-1 rounded bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                        <Camera className="h-3 w-3" aria-hidden="true" />
                        {item.gallery.length}
                      </span>
                    )}
                  </div>
                </EditorialImage>
                <h3 className="mt-4 line-clamp-2 text-base font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                  {item.title}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-xs text-[var(--text-secondary)]">
                  {item.excerpt}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-primary)]">
                Read full report
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 6. Personalized Wire + Sticky Right Sidebar */}
      <section className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold">
              <Flame
                className="h-5 w-5 text-[var(--brand-crimson)]"
                aria-hidden="true"
              />
              Recommended For You
            </h2>
            <Link
              href="/account"
              className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
            >
              Edit Interests &rarr;
            </Link>
          </div>

          <div className="divide-y divide-[var(--border-subtle)] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {articles.map((article) => {
              const isSaved = savedIds.includes(article.id);
              return (
                <div
                  key={`feed-${article.id}`}
                  className="group flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                >
                  <Link
                    href={`/articles/${article.categorySlug}/${article.slug}`}
                    className="block shrink-0"
                  >
                    <EditorialImage
                      src={article.coverImage}
                      alt={article.title}
                      fallbackGradient={article.accentGradient}
                      className="h-44 w-full rounded-md sm:h-24 sm:w-36"
                      imgClassName="transition-transform duration-500 group-hover:scale-105"
                    />
                  </Link>
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Badge tone="navy">{article.categoryName}</Badge>
                      <span className="text-[var(--text-muted)]">
                        {article.authorName} · {article.publishedAt}
                      </span>
                    </div>
                    <Link
                      href={`/articles/${article.categorySlug}/${article.slug}`}
                      className="block text-lg font-bold leading-snug text-[var(--text-primary)] hover:text-[var(--brand-primary)]"
                    >
                      {article.title}
                    </Link>
                    <p className="line-clamp-2 text-sm text-[var(--text-secondary)]">
                      {article.excerpt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleBookmark(article.id)}
                    aria-pressed={isSaved}
                    aria-label={
                      isSaved
                        ? `Remove bookmark for ${article.title}`
                        : `Bookmark ${article.title}`
                    }
                    className={cn(
                      "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition-colors self-end sm:self-center",
                      isSaved
                        ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                        : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]",
                    )}
                  >
                    <Bookmark
                      className={cn("h-4 w-4", isSaved && "fill-current")}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="space-y-6 lg:col-span-4 lg:sticky lg:top-44 lg:self-start">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between border-b-2 border-[var(--brand-crimson)] pb-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                Govt Jobs &amp; Results Watch
              </h3>
              <Link
                href="/categories/government-jobs"
                className="text-[11px] font-bold text-[var(--brand-crimson)] hover:underline"
              >
                Open Hub &rarr;
              </Link>
            </div>
            {govtWatch.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Track UPSC, SSC, Railway, IBPS &amp; State PSC notifications and declared results.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {govtWatch.slice(0, 4).map((g) => (
                  <li key={g.id} className="py-2 first:pt-1 last:pb-0">
                    <Link
                      href={`/govt-jobs/${g.slug}`}
                      className="group block space-y-0.5"
                    >
                      <span className="text-[10px] font-bold uppercase text-[var(--brand-crimson)]">
                        {g.department} · {g.type.replace(/_/g, " ")}
                      </span>
                      <p className="line-clamp-2 text-xs font-semibold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                        {g.title}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <AdSlot
            slot="HOME_SIDEBAR"
            title="FinEdge Treasury Analytics — Instant Settlement Telemetry"
            advertiser="FinEdge India"
          />

          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                Creators to Follow
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Receive an instant alert when a followed editor publishes.
              </p>
            </div>
            <div className="space-y-3">
              {CREATORS.map((creator) => {
                const isFollowing = followedCreators.includes(creator.id);
                return (
                  <div
                    key={creator.id}
                    className="flex items-start justify-between gap-3 rounded-md border border-[var(--border-subtle)] p-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--brand-primary)] text-xs font-bold text-white ring-2 ring-[var(--border-subtle)]">
                        {creator.avatarUrl ? (
                          <img
                            src={creator.avatarUrl}
                            alt={creator.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          creator.initials
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                          {creator.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {creator.designation}
                        </p>
                        <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                          {creator.followers.toLocaleString()} followers
                        </p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant={isFollowing ? "outline" : "primary"}
                      iconLeft={isFollowing ? <Check /> : <Plus />}
                      onClick={() => toggleFollow(creator.id)}
                    >
                      {isFollowing ? "Following" : "Follow"}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </section>
    </div>
  );
}
