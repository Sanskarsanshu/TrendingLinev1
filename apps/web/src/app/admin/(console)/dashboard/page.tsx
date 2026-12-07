"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Search,
} from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  ChannelBreakdown,
  DASHBOARD_RANGES,
  KpiCard,
  RangeControl,
  RevenueChart,
  sampleDashboardSeries,
  type DashboardKpi,
} from "@/components/ui/app-dashboard-shell";
import {
  BlockButton,
  IconButton,
  InitialsAvatar,
  focusRing,
} from "@/components/ui/app-dashboard-shell-utils/app-block-kit";
import { useAdminConsole } from "@/components/admin/AdminConsoleContext";
import { apiClient } from "@/lib/api-client";
import { ARTICLES, CATEGORIES } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

type PubStatus = "PUBLISHED" | "SCHEDULED" | "DRAFT";
type SortKey = "title" | "views" | "publishedAt";

interface PublicationRow {
  id: string;
  title: string;
  slug: string;
  categorySlug: string;
  categoryName: string;
  authorName: string;
  publishedAt: string;
  views: number;
  status: PubStatus;
}

const PUB_STATUS_STYLE: Record<
  PubStatus,
  { label: string; ink: string; soft: string }
> = {
  PUBLISHED: {
    label: "Published",
    ink: "var(--blk-success)",
    soft: "var(--blk-success-soft)",
  },
  SCHEDULED: {
    label: "Scheduled",
    ink: "var(--blk-warning)",
    soft: "var(--blk-warning-soft)",
  },
  DRAFT: {
    label: "Draft",
    ink: "var(--bjork-text-muted)",
    soft: "var(--bjork-surface-active)",
  },
};

const INITIAL_PUBLICATIONS: PublicationRow[] = ARTICLES.map((a, idx) => ({
  id: a.id,
  title: a.title,
  slug: a.slug,
  categorySlug: a.categorySlug,
  categoryName: a.categoryName,
  authorName: a.authorName,
  publishedAt: a.publishedAt,
  views: a.views,
  status: idx === 4 ? "SCHEDULED" : idx === 5 ? "DRAFT" : "PUBLISHED",
}));

const compactNum = (n: number) =>
  new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);

const fullNum = (n: number) => Math.round(n).toLocaleString("en-US");

const formatKpiValue = (v: number, format: DashboardKpi["format"]) => {
  if (format === "percent") return `${v.toFixed(1)}%`;
  return Math.round(v).toLocaleString("en-US");
};

const PAGE_SIZE = 5;

export default function AdminDashboardPage() {
  const { isAuthenticated } = useAuth();
  const {
    range,
    setRange,
    searchQuery,
    setSearchQuery,
    openModerationCount,
    auditorCount,
    notify,
    registerExport,
  } = useAdminConsole();

  const [apiKpis, setApiKpis] = React.useState<{
    readers: number;
    auditors: number;
    publishedArticles: number;
    recentViews: number;
    openModerationCases: number;
    queuedEmailJobs: number;
  } | null>(null);

  const [statusFilter, setStatusFilter] = React.useState<"ALL" | PubStatus>(
    "ALL",
  );
  const [sort, setSort] = React.useState<{ key: SortKey; dir: "asc" | "desc" }>(
    {
      key: "views",
      dir: "desc",
    },
  );
  const [page, setPage] = React.useState(0);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    const apiRange = range === "12m" ? "90d" : range;
    apiClient.admin
      .getDashboard(apiRange)
      .then((res) => setApiKpis(res.kpis))
      .catch(() => undefined);
  }, [isAuthenticated, range]);

  const baseSeries = React.useMemo(() => sampleDashboardSeries(range), [range]);

  const readershipPoints = React.useMemo(
    () =>
      baseSeries.points.map((p) => ({
        ...p,
        current: Math.round(p.current * 1.18),
        previous: Math.round(p.previous * 1.12),
      })),
    [baseSeries],
  );

  const totalViewsEstimate = React.useMemo(
    () => readershipPoints.reduce((s, p) => s + p.current, 0),
    [readershipPoints],
  );
  const totalPrevViews = React.useMemo(
    () => readershipPoints.reduce((s, p) => s + p.previous, 0),
    [readershipPoints],
  );

  const kpis: DashboardKpi[] = React.useMemo(
    () => [
      {
        id: "views",
        label: "Platform views",
        value: apiKpis ? apiKpis.recentViews : totalViewsEstimate,
        previous: Math.max(1, totalPrevViews),
        format: "number",
        spark: readershipPoints.slice(-14).map((p) => p.current),
      },
      {
        id: "readers",
        label: "Active readers",
        value: apiKpis ? apiKpis.readers : 48320,
        previous: 42310,
        format: "number",
        spark: baseSeries.kpis[1]?.spark ?? [40, 44, 43, 47, 49, 52, 56],
      },
      {
        id: "articles",
        label: "Published stories",
        value: apiKpis ? apiKpis.publishedArticles : 193,
        previous: 171,
        format: "number",
        spark: baseSeries.kpis[2]?.spark ?? [160, 168, 174, 179, 185, 193],
      },
      {
        id: "escalations",
        label: "Open escalations",
        value: apiKpis ? apiKpis.openModerationCases : openModerationCount,
        previous: Math.max(1, openModerationCount + 3),
        format: "number",
        lowerIsBetter: true,
        spark: [8, 7, 6, 5, 5, 4, openModerationCount + 1, openModerationCount],
      },
    ],
    [
      apiKpis,
      baseSeries.kpis,
      openModerationCount,
      readershipPoints,
      totalPrevViews,
      totalViewsEstimate,
    ],
  );

  const categoryChannels = React.useMemo(
    () =>
      CATEGORIES.slice(0, 5).map((cat) => ({
        label: cat.name,
        value: cat.subscriberCount,
      })),
    [],
  );

  const filteredRows = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = INITIAL_PUBLICATIONS.filter(
      (row) =>
        (statusFilter === "ALL" || row.status === statusFilter) &&
        (!q ||
          row.title.toLowerCase().includes(q) ||
          row.authorName.toLowerCase().includes(q) ||
          row.categoryName.toLowerCase().includes(q)),
    );
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sort.key === "views") return (a.views - b.views) * dir;
      return String(a[sort.key]).localeCompare(String(b[sort.key])) * dir;
    });
  }, [searchQuery, sort, statusFilter]);

  const shapeKey = `${statusFilter}|${searchQuery}|${sort.key}|${sort.dir}`;
  const [lastShape, setLastShape] = React.useState(shapeKey);
  if (lastShape !== shapeKey) {
    setLastShape(shapeKey);
    setPage(0);
  }

  const pages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const visibleRows = filteredRows.slice(
    current * PAGE_SIZE,
    current * PAGE_SIZE + PAGE_SIZE,
  );

  const statusCounts = React.useMemo(() => {
    const c: Record<string, number> = { ALL: INITIAL_PUBLICATIONS.length };
    for (const r of INITIAL_PUBLICATIONS) c[r.status] = (c[r.status] ?? 0) + 1;
    return c;
  }, []);

  React.useEffect(() => {
    registerExport(() => {
      const csv = [
        ["Title", "Author", "Category", "Status", "Views", "PublishedAt"].join(
          ",",
        ),
        ...filteredRows.map((r) =>
          [
            `"${r.title.replace(/"/g, '""')}"`,
            `"${r.authorName}"`,
            r.categoryName,
            r.status,
            r.views,
            `"${r.publishedAt}"`,
          ].join(","),
        ),
      ].join("\n");
      try {
        const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = `trendinglines-overview-${range}.csv`;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        /* ignore blocked download */
      }
      notify(`Exported ${filteredRows.length} publications (${range})`);
    });
    return () => registerExport(null);
  }, [filteredRows, notify, range, registerExport]);

  const rangeLong =
    DASHBOARD_RANGES.find((r) => r.id === range)?.long ?? "Last 30 days";

  const toggleSort = (key: SortKey) => {
    setSort((prev) => ({
      key,
      dir: prev.key === key && prev.dir === "desc" ? "asc" : "desc",
    }));
  };

  const sortHeader = (key: SortKey, label: string, className?: string) => {
    const isSorted = sort.key === key;
    const Icon = !isSorted
      ? ArrowUpDown
      : sort.dir === "asc"
        ? ArrowUp
        : ArrowDown;
    return (
      <th
        scope="col"
        aria-sort={
          isSorted ? (sort.dir === "asc" ? "ascending" : "descending") : "none"
        }
        className={cn("px-3 py-0 font-medium", className)}
      >
        <button
          type="button"
          onClick={() => toggleSort(key)}
          className={cn(
            "inline-flex h-9 cursor-pointer items-center gap-1 rounded-[6px] uppercase tracking-[0.06em] transition-colors hover:text-[color:var(--bjork-text)]",
            isSorted && "text-[color:var(--bjork-text-medium)]",
            focusRing,
          )}
        >
          {label}
          <Icon
            aria-hidden="true"
            className={cn("size-3", !isSorted && "opacity-50")}
          />
        </button>
      </th>
    );
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="font-bjork-display text-[24px] font-bold italic leading-none tracking-[-0.02em] @3xl:text-[28px]">
            Command Overview
          </h1>
          <p className="mt-2 text-[13px] text-[color:var(--bjork-text-muted)]">
            {rangeLong} · {auditorCount} active auditors ·{" "}
            {apiKpis?.queuedEmailJobs ?? 0} queued outbox jobs
          </p>
        </div>
        <RangeControl value={range} onChange={setRange} />
      </div>

      {/* 4 Bjork KPI Cards with Sparklines */}
      <section
        aria-label="Key platform metrics"
        className="grid grid-cols-2 gap-2.5 @3xl/main:gap-3 @5xl/main:grid-cols-4"
      >
        {kpis.map((kpi) => (
          <KpiCard key={kpi.id} kpi={kpi} format={formatKpiValue} />
        ))}
      </section>

      {/* Readership Trend + Category Subscribers */}
      <div className="grid grid-cols-1 gap-3 @5xl/main:grid-cols-[minmax(0,1fr)_300px]">
        <RevenueChart
          key={range}
          title="Platform readership"
          metricLabel="Unique views"
          points={readershipPoints}
          rangeLabel={rangeLong}
          money={fullNum}
          compact={compactNum}
          animate
        />
        <ChannelBreakdown
          title="Subscribers by section"
          channels={categoryChannels}
          money={compactNum}
        />
      </div>

      {/* Recent Platform Publications Table */}
      <section
        aria-labelledby="pub-table-title"
        className="min-w-0 rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] shadow-[var(--bjork-shadow-surface)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-4">
          <div className="flex items-baseline gap-2">
            <h2 id="pub-table-title" className="text-[13.5px] font-semibold">
              Recent publications
            </h2>
            <span className="font-mono text-[11.5px] tabular-nums text-[color:var(--bjork-text-soft)]">
              {filteredRows.length}
            </span>
          </div>

          <div
            className="hide-scrollbar -mx-1 flex max-w-full items-center gap-1 overflow-x-auto px-1"
            role="group"
            aria-label="Filter by editorial status"
          >
            {(["ALL", "PUBLISHED", "SCHEDULED", "DRAFT"] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={statusFilter === s}
                onClick={() => setStatusFilter(s)}
                className={cn(
                  "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[12px] transition-colors duration-150",
                  statusFilter === s
                    ? "border-[color:var(--bjork-border-strong)] bg-[var(--bjork-surface-active)] text-[color:var(--bjork-text)]"
                    : "border-transparent text-[color:var(--bjork-text-muted)] hover:bg-[var(--bjork-surface-hover)] hover:text-[color:var(--bjork-text)]",
                  focusRing,
                )}
              >
                {s !== "ALL" && (
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full"
                    style={{ background: PUB_STATUS_STYLE[s].ink }}
                  />
                )}
                {s === "ALL" ? "All" : PUB_STATUS_STYLE[s].label}
                <span className="font-mono text-[11px] tabular-nums text-[color:var(--bjork-text-soft)]">
                  {statusCounts[s] ?? 0}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="px-4 pb-3 @2xl/main:hidden">
          <label className="relative flex items-center">
            <span className="sr-only">Filter publications</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 size-[15px] text-[color:var(--bjork-text-soft)]"
            />
            <input
              data-mobile-search
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search headline, author or section"
              className="h-9 w-full rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] pl-8 pr-3 text-[13px] outline-none placeholder:text-[color:var(--bjork-text-soft)] focus-visible:border-[color:var(--bjork-accent)] focus-visible:ring-[3px] focus-visible:ring-[color:var(--bjork-accent-soft)]"
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-0 border-collapse text-[13px]">
            <caption className="sr-only">
              Recent platform publications across editorial categories
            </caption>
            <thead>
              <tr className="border-y border-[color:var(--bjork-border)] bg-[var(--bjork-panel)] text-left text-[11px] text-[color:var(--bjork-text-soft)]">
                {sortHeader("title", "Headline")}
                <th
                  scope="col"
                  className="hidden px-3 font-medium uppercase tracking-[0.06em] @3xl/main:table-cell"
                >
                  Section
                </th>
                <th
                  scope="col"
                  className="px-3 font-medium uppercase tracking-[0.06em]"
                >
                  Status
                </th>
                {sortHeader("publishedAt", "Published", "hidden @4xl/main:table-cell")}
                {sortHeader(
                  "views",
                  "Views",
                  "text-right [&>button]:flex-row-reverse",
                )}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr
                  key={row.id}
                  className="group border-b border-[color:var(--bjork-border)] transition-colors duration-100 last:border-b-0 hover:bg-[var(--bjork-surface-hover)]"
                >
                  <td className="max-w-0 px-3 py-2.5 @2xl/main:max-w-none">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <InitialsAvatar name={row.authorName} size={26} />
                      <div className="min-w-0">
                        <Link
                          href={`/articles/${row.categorySlug}/${row.slug}`}
                          className="inline-flex max-w-full items-center gap-1 truncate font-medium leading-tight hover:text-[color:var(--blk-accent-ink)]"
                        >
                          <span className="truncate">{row.title}</span>
                          <ExternalLink
                            className="size-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-60"
                            aria-hidden="true"
                          />
                        </Link>
                        <p className="truncate text-[11.5px] leading-tight text-[color:var(--bjork-text-muted)]">
                          {row.authorName} · /{row.categorySlug}/{row.slug}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="hidden px-3 py-2.5 @3xl/main:table-cell">
                    <span className="rounded-[6px] bg-[var(--bjork-surface-active)] px-2 py-0.5 font-mono text-[11px] text-[color:var(--bjork-text-medium)]">
                      {row.categoryName}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2 py-[3px] text-[11.5px] font-medium"
                      style={{
                        background: PUB_STATUS_STYLE[row.status].soft,
                        color: PUB_STATUS_STYLE[row.status].ink,
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full"
                        style={{ background: PUB_STATUS_STYLE[row.status].ink }}
                      />
                      {PUB_STATUS_STYLE[row.status].label}
                    </span>
                  </td>
                  <td className="hidden whitespace-nowrap px-3 py-2.5 text-[12px] text-[color:var(--bjork-text-medium)] @4xl/main:table-cell">
                    {row.publishedAt}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">
                    {row.views.toLocaleString("en-US")}
                  </td>
                </tr>
              ))}
              {visibleRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center">
                    <p className="text-[13px] font-medium">
                      No matching articles
                    </p>
                    <BlockButton
                      size="sm"
                      variant="secondary"
                      className="mt-3"
                      onClick={() => {
                        setStatusFilter("ALL");
                        setSearchQuery("");
                      }}
                    >
                      Clear filters
                    </BlockButton>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[color:var(--bjork-border)] px-4 py-2.5 text-[12px] text-[color:var(--bjork-text-muted)]">
          <span className="tabular-nums">
            {filteredRows.length === 0
              ? "0 results"
              : `${current * PAGE_SIZE + 1}–${Math.min(filteredRows.length, (current + 1) * PAGE_SIZE)} of ${filteredRows.length}`}
          </span>
          <div className="flex items-center gap-1">
            <IconButton
              label="Previous page"
              size="sm"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
            >
              <ChevronLeft />
            </IconButton>
            <span
              className="min-w-[4.5ch] text-center font-mono tabular-nums"
              aria-live="polite"
            >
              {current + 1}/{pages}
            </span>
            <IconButton
              label="Next page"
              size="sm"
              disabled={current >= pages - 1}
              onClick={() => setPage(current + 1)}
            >
              <ChevronRight />
            </IconButton>
          </div>
        </div>
      </section>
    </>
  );
}
