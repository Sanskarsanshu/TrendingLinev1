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
} from "lucide-react";
import { EditorialImage } from "@/components/reader/EditorialImage";
import { AdSlot } from "@/components/shared/AdSlot";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { apiClient } from "@/lib/api-client";
import { mapPublicArticleToFixture } from "@/lib/article-adapter";
import { ARTICLES, CATEGORIES, CREATORS } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export default function ReaderHomePage() {
  const { isAuthenticated } = useAuth();
  const [articles, setArticles] = React.useState(ARTICLES);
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
      .recommended(12)
      .then((items) => {
        if (active && items.length >= 4) {
          setArticles(items.map(mapPublicArticleToFixture));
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
  const heroRail = articles.slice(1, 5);
  const promoSecond = articles[1] ?? ARTICLES[1]!;
  const promoThird = articles[2] ?? ARTICLES[2]!;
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
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6">
      {/* 1. Asymmetric 3-Column Hero */}
      <section aria-label="Breaking and top stories" className="grid gap-6 lg:grid-cols-12">
        {/* Left Editorial Intro */}
        <div className="flex flex-col justify-center space-y-5 lg:col-span-4">
          <div className="space-y-3">
            <Badge tone="crimson">Live Editorial Desk</Badge>
            <h1 className="font-serif text-4xl font-semibold tracking-tight leading-[1.08] text-[var(--text-primary)] sm:text-5xl">
              Breaking News &amp; Timely Updates
            </h1>
            <div className="h-0.5 w-16 bg-[var(--brand-crimson)]" />
          </div>
          <p className="text-base leading-relaxed text-[var(--text-secondary)]">
            Stay informed with verified reporting, deep technical explainers, and creator-led analysis tailored to your interests.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href={`/articles/${heroLead.categorySlug}/${heroLead.slug}`}>
              <Button variant="crimson" size="lg" iconRight={<ArrowRight />}>
                Read Latest News
              </Button>
            </Link>
            <Link href="/account">
              <Button variant="outline" size="lg" iconLeft={<Sparkles />}>
                Personalize Feed
              </Button>
            </Link>
          </div>
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {articles.length} verified dispatches · Updated continuously across{" "}
            {categories.length} sections
          </p>
        </div>

        {/* Center Top Story Overlay Card */}
        <Link
          href={`/articles/${heroLead.categorySlug}/${heroLead.slug}`}
          className="group relative flex min-h-[380px] flex-col justify-end overflow-hidden rounded-2xl shadow-lg lg:col-span-5"
        >
          <EditorialImage
            src={heroLead.coverImage}
            alt={heroLead.title}
            fallbackGradient={heroLead.accentGradient}
            priority
            className="absolute inset-0 h-full w-full"
            imgClassName="transition-transform duration-700 ease-out group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/15" />
          <div className="relative p-6 text-white space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-block rounded bg-[var(--brand-crimson)] px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase">
                Top Story
              </span>
              {heroLead.gallery && heroLead.gallery.length > 1 && (
                <span className="inline-flex items-center gap-1 rounded bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white/95 backdrop-blur-xs">
                  <Camera className="h-3 w-3" aria-hidden="true" />
                  {heroLead.gallery.length} Photos
                </span>
              )}
            </div>
            <h2 className="font-serif text-2xl font-semibold leading-snug group-hover:underline sm:text-3xl">
              {heroLead.title}
            </h2>
            <p className="line-clamp-2 text-sm text-slate-200">
              {heroLead.subtitle}
            </p>
            <div className="flex items-center gap-3 pt-1 text-xs text-slate-300">
              <span className="font-medium text-white">{heroLead.authorName}</span>
              <span>•</span>
              <span>{heroLead.publishedAt}</span>
            </div>
          </div>
        </Link>

        {/* Right Stack of 4 Compact Stories */}
        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-3 lg:grid-cols-1">
          {heroRail.map((item) => (
            <Link
              key={item.id}
              href={`/articles/${item.categorySlug}/${item.slug}`}
              className="group flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-xs transition-all hover:border-[var(--brand-primary)]/40 hover:shadow-md"
            >
              <EditorialImage
                src={item.coverImage}
                alt={item.title}
                fallbackGradient={item.accentGradient}
                className="h-16 w-20 sm:h-[72px] sm:w-24 shrink-0 rounded-lg"
                imgClassName="transition-transform duration-500 group-hover:scale-105"
              >
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
                <span className="relative z-10 m-1.5 inline-block rounded bg-black/50 px-1.5 py-0.5 text-[9px] font-bold text-white uppercase tracking-wider backdrop-blur-xs">
                  {item.categoryName}
                </span>
              </EditorialImage>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-bold tracking-wider text-[var(--brand-crimson)] uppercase">
                  {item.categoryName}
                </span>
                <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                  {item.title}
                </h3>
                <p className="mt-1 flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {item.readTimeMinutes} min read
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 2. Clearly Labeled Top Leaderboard Ad Slot */}
      <AdSlot
        slot="HOME_TOP_BANNER"
        title="CloudScale Sovereign Compute — Regional AI Clusters with Full Audit Trails"
        advertiser="CloudScale Systems"
      />

      {/* 3. Quick Category Filter Bar + 4-Column Featured Grid */}
      <section aria-label="Featured articles" className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[var(--bg-brand-navy)] px-4 py-3 text-white">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeCategory === "all"
                  ? "bg-[var(--brand-crimson)] text-white"
                  : "text-slate-300 hover:bg-white/10"
              }`}
            >
              All Sections
            </button>
            {categories.slice(0, 6).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.slug)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeCategory === cat.slug
                    ? "bg-[var(--brand-crimson)] text-white"
                    : "text-slate-300 hover:bg-white/10"
                }`}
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
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-200 hover:text-white"
          >
            {activeCategory === "all" ? "Explore All" : `Open ${activeCategory}`}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featuredList.map((article) => (
            <Link
              key={article.id}
              href={`/articles/${article.categorySlug}/${article.slug}`}
              className="group flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <EditorialImage
                src={article.coverImage}
                alt={article.title}
                fallbackGradient={article.accentGradient}
                className="aspect-[16/10] w-full flex items-end justify-between p-3.5"
                imgClassName="transition-transform duration-500 group-hover:scale-105"
              >
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="relative z-10 flex w-full items-end justify-between gap-2">
                  <span className="rounded bg-black/55 px-2 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase backdrop-blur-xs">
                    {article.categoryName}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {article.gallery && article.gallery.length > 1 && (
                      <span className="inline-flex items-center gap-1 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                        <Camera className="h-2.5 w-2.5" aria-hidden="true" />
                        {article.gallery.length}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded bg-black/55 px-1.5 py-0.5 text-[10px] text-white/95 backdrop-blur-xs">
                      <Eye className="h-3 w-3" aria-hidden="true" />
                      {article.views.toLocaleString()}
                    </span>
                  </div>
                </div>
              </EditorialImage>
              <div className="flex flex-1 flex-col p-4">
                <h3 className="line-clamp-2 text-base font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                  {article.title}
                </h3>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {article.excerpt}
                </p>
                <div className="mt-auto pt-4 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span className="font-medium text-[var(--text-secondary)]">
                    {article.authorName}
                  </span>
                  <span>{article.readTimeMinutes} min</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Asymmetric Editorial Bento Grid + Explicit Partner Sponsored Slot */}
      <section aria-label="Editorial spotlight" className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
            Editor&apos;s Dispatch
          </h2>
          <Badge tone="navy">Curated Mix</Badge>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Large Left Lead Feature */}
          <Link
            href={`/articles/${promoSecond.categorySlug}/${promoSecond.slug}`}
            className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs transition-shadow hover:shadow-md lg:col-span-5"
          >
            <EditorialImage
              src={promoSecond.coverImage}
              alt={promoSecond.title}
              fallbackGradient={promoSecond.accentGradient}
              className="aspect-[16/10] w-full rounded-xl p-4 flex items-end justify-between"
              imgClassName="transition-transform duration-500 group-hover:scale-105"
            >
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
              <div className="relative z-10 flex w-full items-center justify-between">
                <span className="rounded bg-black/55 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-xs">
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

          {/* Center Stacked Partner Card + Secondary Visual Feature */}
          <div className="flex flex-col gap-5 lg:col-span-4">
            <div className="rounded-2xl border-2 border-amber-400/70 bg-[var(--bg-surface)] p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <Badge tone="warning">Sponsored</Badge>
                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                  Paid Post from VoltGrid
                </span>
              </div>
              <div className="mt-3 rounded-xl bg-gradient-to-r from-[#175a67] to-[#0b192c] p-4 text-white">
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
              className="group flex flex-1 flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--brand-primary)]/40 hover:shadow-md transition-all"
            >
              <EditorialImage
                src={promoThird.coverImage}
                alt={promoThird.title}
                fallbackGradient={promoThird.accentGradient}
                className="aspect-[21/9] w-full rounded-xl mb-3"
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

          {/* Right 3 Compact Visual Cards */}
          <div className="flex flex-col gap-3 lg:col-span-3">
            {articles.slice(3, 6).map((item) => (
              <Link
                key={item.id}
                href={`/articles/${item.categorySlug}/${item.slug}`}
                className="group flex flex-1 items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--brand-primary)]/40 hover:shadow-sm transition-all"
              >
                <EditorialImage
                  src={item.coverImage}
                  alt={item.title}
                  fallbackGradient={item.accentGradient}
                  className="h-16 w-16 shrink-0 rounded-lg"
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

      {/* 5. Horizontal Editorial Collections Carousel (Gallery6 style) */}
      <section aria-label="Curated collections" className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
              Deep-Dive Collections
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Multi-part investigations and topic series from our newsroom auditors.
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
          className="flex gap-5 overflow-x-auto pb-2 snap-x snap-mandatory"
        >
          {articles.map((item) => (
            <Link
              key={`col-${item.id}`}
              href={`/articles/${item.categorySlug}/${item.slug}`}
              className="group flex min-w-[280px] max-w-[330px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-shadow hover:shadow-md"
            >
              <div>
                <EditorialImage
                  src={item.coverImage}
                  alt={item.title}
                  fallbackGradient={item.accentGradient}
                  className="aspect-[3/2] w-full rounded-xl p-3.5 flex items-end justify-between"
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
                Read more
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 6. Personalized Feed + Right Sidebar (HOME_SIDEBAR Ad + Popular Creators) */}
      <section className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold">
              <Flame className="h-5 w-5 text-[var(--brand-crimson)]" aria-hidden="true" />
              Latest &amp; Recommended For You
            </h2>
            <Link
              href="/account"
              className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
            >
              Edit Interests
            </Link>
          </div>

          <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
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
                      className="h-44 w-full rounded-xl sm:h-24 sm:w-36"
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
                      "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors self-end sm:self-center",
                      isSaved
                        ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                        : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]",
                    )}
                  >
                    <Bookmark className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="space-y-6 lg:col-span-4">
          <AdSlot
            slot="HOME_SIDEBAR"
            title="FinEdge Treasury Analytics — Instant Settlement Telemetry"
            advertiser="FinEdge India"
          />

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                Creators to Follow
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Receive one deduplicated alert when a followed creator publishes.
              </p>
            </div>
            <div className="space-y-3">
              {CREATORS.map((creator) => {
                const isFollowing = followedCreators.includes(creator.id);
                return (
                  <div
                    key={creator.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-3"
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
