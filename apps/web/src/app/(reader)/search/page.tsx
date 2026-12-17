"use client";

import * as React from "react";
import Link from "next/link";
import { Clock, Eye, Search, X } from "lucide-react";
import { EditorialImage } from "@/components/reader/EditorialImage";
import { Badge } from "@/components/ui/Badge";
import { apiClient } from "@/lib/api-client";
import { mapPublicArticleToFixture } from "@/lib/article-adapter";
import { ARTICLES, CATEGORIES, type ArticleFixture } from "@/lib/mock-data";

const TRENDING_TOPICS = [
  "India",
  "Trade",
  "AI",
  "Markets",
  "Policy",
  "Climate",
  "Technology",
];

export default function SearchPage() {
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState("all");
  const [categories, setCategories] = React.useState(CATEGORIES);
  const [liveResults, setLiveResults] = React.useState<ArticleFixture[] | null>(
    null,
  );

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const initialQ = params.get("q");
      const initialCat = params.get("category");
      if (initialQ) setQuery(initialQ);
      if (initialCat) setCategory(initialCat);
    }

    apiClient.categories
      .list()
      .then((cats) => {
        if (cats.length > 0) {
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
  }, []);

  React.useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      apiClient.search
        .query(query, category === "all" ? undefined : category)
        .then((res) => {
          if (active) {
            setLiveResults(res.data.map(mapPublicArticleToFixture));
          }
        })
        .catch(() => {
          if (active) setLiveResults(null);
        });
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, category]);

  const results = React.useMemo(() => {
    if (liveResults !== null) return liveResults;
    const q = query.trim().toLowerCase();
    return ARTICLES.filter((a) => {
      const catMatch = category === "all" || a.categorySlug === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.authorName.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [liveResults, query, category]);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      <div className="space-y-2 border-b border-[var(--border-subtle)] pb-4">
        <Badge tone="crimson">Newsroom Archive</Badge>
        <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)]">
          Search Articles, Topics &amp; Reporters
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Filter published reporting across headlines, topics, sections, and authors.
        </p>
      </div>

      <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <label htmlFor="search-input" className="sr-only">
              Search articles
            </label>
            <input
              id="search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search headlines, trade deals, AI, climate..."
              className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-10 pr-9 text-base sm:text-sm text-[var(--text-primary)] focus:outline-2 focus:outline-[var(--brand-primary)]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search query"
                className="absolute top-1/2 right-3 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <label htmlFor="search-category" className="sr-only">
            Filter by category
          </label>
          <select
            id="search-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm font-medium text-[var(--text-primary)]"
          >
            <option value="all">All Sections</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Trending topics:
          </span>
          {TRENDING_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => setQuery(topic)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                query.toLowerCase() === topic.toLowerCase()
                  ? "bg-[var(--brand-crimson)] text-white"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)]"
              }`}
            >
              #{topic}
            </button>
          ))}
        </div>
      </div>

      {results.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center">
          <p className="text-base font-semibold text-[var(--text-primary)]">
            No matching articles found
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Try clearing the category filter or searching for another keyword.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">
            {results.length} matching {results.length === 1 ? "story" : "stories"}
          </p>
          {results.map((item) => (
            <Link
              key={item.id}
              href={`/articles/${item.categorySlug}/${item.slug}`}
              className="group tl-card-elevate flex flex-col gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--brand-primary)]/40 hover:shadow-md sm:flex-row sm:items-center sm:p-5"
            >
              <EditorialImage
                src={item.coverImage}
                alt={item.title}
                fallbackGradient={item.accentGradient}
                className="h-44 w-full shrink-0 rounded-xl sm:h-28 sm:w-44"
                imgClassName="transition-transform duration-500 group-hover:scale-105"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge tone="crimson">{item.categoryName}</Badge>
                  <span className="text-[var(--text-muted)]">
                    {item.authorName} · {item.publishedAt}
                  </span>
                </div>
                <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                  {item.title}
                </h2>
                <p className="line-clamp-2 text-sm text-[var(--text-secondary)]">
                  {item.excerpt}
                </p>
                <div className="flex items-center gap-3 pt-1 text-[11px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {item.readTimeMinutes} min read
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Eye className="h-3 w-3" aria-hidden="true" />
                    {item.views.toLocaleString()} views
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
