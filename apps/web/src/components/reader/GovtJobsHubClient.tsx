"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  FileCheck2,
  Filter,
  Landmark,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { EditorialImage } from "@/components/reader/EditorialImage";
import { AdSlot } from "@/components/shared/AdSlot";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  apiClient,
  type GovtBoardResponse,
  type GovtExamEventItem,
  type GovtNoticeItem,
  type GovtSourceItemDto,
} from "@/lib/api-client";
import type { ArticleFixture } from "@/lib/mock-data";

type HubTab =
  | "board"
  | "jobs"
  | "results"
  | "admit-keys"
  | "calendar"
  | "sources";

const DEPT_CHIPS = [
  "ALL",
  "UPSC",
  "SSC",
  "Railway",
  "Banking",
  "NTA",
  "Defence",
  "State PSC",
  "PSU",
  "Police",
  "Teaching",
];

function VerificationPill({ status }: { status: GovtNoticeItem["verificationStatus"] }) {
  switch (status) {
    case "OFFICIALLY_VERIFIED":
      return (
        <Badge tone="success">
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          Officially Verified
        </Badge>
      );
    case "CORRECTED":
      return (
        <Badge tone="warning">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          Official Correction
        </Badge>
      );
    case "WITHDRAWN":
      return (
        <Badge tone="danger">
          <ShieldAlert className="h-3 w-3" aria-hidden="true" />
          Withdrawn
        </Badge>
      );
    case "PENDING_VERIFICATION":
      return <Badge tone="navy">Official Link Pending Review</Badge>;
    default:
      return <Badge tone="neutral">Discovery (Unverified)</Badge>;
  }
}

function formatDateShort(iso: string | null): string {
  if (!iso) return "To be announced";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "To be announced";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function daysUntilLabel(iso: string | null): string | null {
  if (!iso) return null;
  const diffDays = Math.ceil(
    (new Date(iso).getTime() - Date.now()) / (24 * 60 * 60 * 1000),
  );
  if (diffDays < 0) return "Closed";
  if (diffDays === 0) return "Closes Today";
  if (diffDays === 1) return "1 day left";
  return `${diffDays} days left`;
}

export function GovtJobsHubClient({
  editorialArticles,
}: {
  editorialArticles: ArticleFixture[];
}) {
  const { isAuthenticated } = useAuth();
  const [tab, setTab] = React.useState<HubTab>("board");
  const [board, setBoard] = React.useState<GovtBoardResponse | null>(null);
  const [filteredNotices, setFilteredNotices] = React.useState<GovtNoticeItem[]>([]);
  const [calendarEvents, setCalendarEvents] = React.useState<GovtExamEventItem[]>([]);
  const [sources, setSources] = React.useState<GovtSourceItemDto[]>([]);
  const [deptFilter, setDeptFilter] = React.useState<string>("ALL");
  const [query, setQuery] = React.useState<string>("");
  const [subscribedDepts, setSubscribedDepts] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [alertFeedback, setAlertFeedback] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      apiClient.govtJobs.getBoard().catch(() => null),
      apiClient.govtJobs.getCalendar().catch(() => []),
      apiClient.govtJobs.getSources().catch(() => []),
    ])
      .then(([b, cal, srcs]) => {
        if (!active) return;
        if (b) setBoard(b);
        setCalendarEvents(cal);
        setSources(srcs);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (!isAuthenticated) {
      setSubscribedDepts([]);
      return;
    }
    apiClient.govtJobs
      .listSubscriptions()
      .then((rows) => {
        setSubscribedDepts(
          rows.map((r) => (r.scopeType === "ALL" ? "ALL" : r.scopeValue)),
        );
      })
      .catch(() => undefined);
  }, [isAuthenticated]);

  React.useEffect(() => {
    let active = true;
    const typeFilter =
      tab === "results"
        ? "RESULT"
        : tab === "admit-keys"
          ? "ADMIT_CARD"
          : tab === "jobs"
            ? "JOB_NOTIFICATION"
            : undefined;

    apiClient.govtJobs
      .list({
        limit: 40,
        ...(typeFilter ? { type: typeFilter } : {}),
        ...(deptFilter !== "ALL" ? { department: deptFilter } : {}),
        ...(query.trim() ? { q: query.trim() } : {}),
      })
      .then((res) => {
        if (active) setFilteredNotices(res.data);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [tab, deptFilter, query]);

  const toggleDeptSubscription = async (deptValue: string) => {
    if (!isAuthenticated) {
      setAlertFeedback("Sign in to receive UPSC, SSC, RRB, and Result alerts.");
      return;
    }
    const isSub = subscribedDepts.includes(deptValue);
    const next = !isSub;
    setSubscribedDepts((prev) =>
      next ? [...prev, deptValue] : prev.filter((x) => x !== deptValue),
    );
    try {
      await apiClient.govtJobs.updateSubscription({
        scopeType: deptValue === "ALL" ? "ALL" : "DEPARTMENT",
        scopeValue: deptValue,
        subscribed: next,
      });
      setAlertFeedback(
        next
          ? `Subscribed to ${deptValue === "ALL" ? "all Government Jobs & Results" : `${deptValue} alerts`}.`
          : `Unsubscribed from ${deptValue === "ALL" ? "all Government Jobs" : deptValue}.`,
      );
    } catch {
      setSubscribedDepts((prev) =>
        isSub ? [...prev, deptValue] : prev.filter((x) => x !== deptValue),
      );
    }
  };

  const failingSourcesCount =
    board?.sources.filter((s) => s.consecutiveFailures > 0).length ?? 0;
  const staleThresholdMs = 24 * 60 * 60 * 1000;
  const isGlobalSyncStale =
    !board?.lastSyncedAt ||
    Date.now() - new Date(board.lastSyncedAt).getTime() > staleThresholdMs;

  const filterByClient = (list: GovtNoticeItem[]) =>
    list.filter((n) => {
      const deptOk =
        deptFilter === "ALL" ||
        n.department.toLowerCase() === deptFilter.toLowerCase();
      const q = query.trim().toLowerCase();
      const qOk =
        !q ||
        n.title.toLowerCase().includes(q) ||
        n.department.toLowerCase().includes(q) ||
        (n.qualification ?? "").toLowerCase().includes(q);
      return deptOk && qOk;
    });

  const latestJobs = filterByClient(board?.latestJobs ?? []);
  const results = filterByClient(board?.results ?? []);
  const admitCardsAndKeys = filterByClient(board?.admitCardsAndKeys ?? []);
  const closingSoon = filterByClient(board?.closingSoon ?? []);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1.5 border-b border-[var(--border-subtle)] pb-3 text-xs font-medium text-[var(--text-muted)]"
      >
        <Link href="/" className="hover:text-[var(--brand-primary)]">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="font-bold text-[var(--brand-crimson)]">
          Government Jobs &amp; Results
        </span>
      </nav>

      {/* Command Masthead */}
      <section className="rounded-md border border-[var(--border-subtle)] border-l-4 border-l-[var(--brand-crimson)] bg-[var(--bg-surface)] p-5 sm:p-7 shadow-xs space-y-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="crimson">Recruitment Intelligence</Badge>
              {failingSourcesCount > 0 || isGlobalSyncStale ? (
                <Badge tone="warning">
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  {board?.lastSyncedAt
                    ? `Partial Sync (${failingSourcesCount} source delayed)`
                    : "Source sync pending"}
                </Badge>
              ) : (
                <Badge tone="success">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  Synced {formatDateShort(board?.lastSyncedAt ?? null)}
                </Badge>
              )}
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
              Government Jobs, Exam Calendars &amp; Official Results
            </h1>
            <p className="max-w-3xl text-sm text-[var(--text-secondary)]">
              Central &amp; State recruitment lifecycle tracker covering official notifications, deadlines, admit cards, answer keys, revisions, and declared results — with source verification transparency.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant={subscribedDepts.includes("ALL") ? "outline" : "crimson"}
              size="md"
              iconLeft={subscribedDepts.includes("ALL") ? <Check /> : <Bell />}
              onClick={() => void toggleDeptSubscription("ALL")}
            >
              {subscribedDepts.includes("ALL")
                ? "Following All Govt Alerts"
                : "Follow Job & Result Alerts"}
            </Button>
          </div>
        </div>

        {alertFeedback && (
          <div className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)]">
            <span>{alertFeedback}</span>
            {!isAuthenticated && (
              <Link
                href="/login?next=/categories/government-jobs"
                className="font-bold text-[var(--brand-crimson)] hover:underline"
              >
                Sign In &rarr;
              </Link>
            )}
          </div>
        )}

        {/* Search & Department Explorer */}
        <div className="flex flex-col gap-3 pt-1 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <label htmlFor="govt-search" className="sr-only">
              Search government jobs and exams
            </label>
            <input
              id="govt-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search UPSC, SSC CGL, RRB NTPC, IBPS, KPSC, qualification..."
              className="h-10 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-9 pr-3 text-sm text-[var(--text-primary)] focus:outline-2 focus:outline-[var(--brand-primary)]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
            <Filter className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            {DEPT_CHIPS.map((dept) => (
              <button
                key={dept}
                type="button"
                onClick={() => setDeptFilter(dept)}
                className={`shrink-0 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  deptFilter === dept
                    ? "bg-[var(--brand-crimson)] text-white"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {dept === "ALL" ? "All Boards" : dept}
              </button>
            ))}
          </div>
        </div>

        {/* Subscribed Department Quick Pills */}
        {deptFilter !== "ALL" && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-[var(--bg-surface-muted)]/70 px-3 py-2 text-xs">
            <span className="text-[var(--text-secondary)]">
              Filtering by <strong>{deptFilter}</strong>. Want alerts whenever{" "}
              {deptFilter} posts a vacancy, admit card, or result?
            </span>
            <button
              type="button"
              onClick={() => void toggleDeptSubscription(deptFilter)}
              className="inline-flex items-center gap-1 rounded-md bg-[var(--brand-primary)] px-2.5 py-1 font-bold text-white hover:opacity-90"
            >
              <Bell className="h-3 w-3" aria-hidden="true" />
              {subscribedDepts.includes(deptFilter)
                ? `Subscribed to ${deptFilter}`
                : `Subscribe to ${deptFilter} Alerts`}
            </button>
          </div>
        )}
      </section>

      {/* Section View Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar border-b border-[var(--border-subtle)] pb-2">
        {(
          [
            { id: "board", label: "Live Board", icon: Briefcase },
            { id: "jobs", label: "All Jobs & Notifications", icon: Landmark },
            { id: "results", label: "Results & Merit Lists", icon: FileCheck2 },
            { id: "admit-keys", label: "Admit Cards & Keys", icon: CheckCircle2 },
            { id: "calendar", label: "Exam Calendar", icon: Calendar },
            { id: "sources", label: "Source Registry & Health", icon: ShieldCheck },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-2 text-xs font-bold transition-colors ${
                active
                  ? "bg-[var(--brand-primary)] text-white"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Urgent Deadlines Strip */}
      {closingSoon.length > 0 && tab === "board" && (
        <section
          aria-label="Urgent application deadlines"
          className="rounded-md border border-amber-400/50 bg-[var(--bg-surface)] p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Closing Within 7 Days
            </h2>
            <span className="text-[11px] text-[var(--text-muted)]">
              Sorted by nearest deadline
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {closingSoon.slice(0, 4).map((item) => (
              <Link
                key={`close-${item.id}`}
                href={`/govt-jobs/${item.slug}`}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 hover:border-[var(--brand-crimson)] transition-colors space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase">
                  <span className="text-[var(--brand-primary)]">{item.department}</span>
                  <span className="text-[var(--brand-crimson)]">
                    {daysUntilLabel(item.lastDate)}
                  </span>
                </div>
                <p className="line-clamp-2 text-xs font-bold leading-snug text-[var(--text-primary)]">
                  {item.title}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Last Date: {formatDateShort(item.lastDate)}
                  {item.vacanciesText ? ` · ${item.vacanciesText}` : ""}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* TAB 1: Live 3-Column Board (Latest Jobs | Results | Admit Cards & Keys) */}
      {tab === "board" && (
        <section className="grid gap-5 lg:grid-cols-3">
          {/* Col 1: Latest Govt Jobs */}
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden flex flex-col">
            <div className="bg-[var(--bg-brand-navy)] px-4 py-3 text-white flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider">
                Latest Government Jobs
              </h2>
              <span className="rounded bg-[var(--brand-crimson)] px-2 py-0.5 text-[10px] font-bold">
                {latestJobs.length}
              </span>
            </div>
            <div className="divide-y divide-[var(--border-subtle)] flex-1">
              {loading && latestJobs.length === 0 ? (
                <p className="p-5 text-xs text-[var(--text-muted)]">
                  Loading verified job notifications...
                </p>
              ) : latestJobs.length === 0 ? (
                <p className="p-5 text-xs text-[var(--text-muted)]">
                  No matching job notifications synced yet. Trigger source sync from Staff Console to populate real listings.
                </p>
              ) : (
                latestJobs.map((item) => (
                  <NoticeBoardRow key={item.id} item={item} />
                ))
              )}
            </div>
          </div>

          {/* Col 2: Exam Results */}
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden flex flex-col">
            <div className="bg-[#7f1d1d] px-4 py-3 text-white flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider">
                Results &amp; Merit Lists
              </h2>
              <span className="rounded bg-black/30 px-2 py-0.5 text-[10px] font-bold">
                {results.length}
              </span>
            </div>
            <div className="divide-y divide-[var(--border-subtle)] flex-1">
              {loading && results.length === 0 ? (
                <p className="p-5 text-xs text-[var(--text-muted)]">
                  Loading result updates...
                </p>
              ) : results.length === 0 ? (
                <p className="p-5 text-xs text-[var(--text-muted)]">
                  No matching result updates yet.
                </p>
              ) : (
                results.map((item) => <NoticeBoardRow key={item.id} item={item} />)
              )}
            </div>
          </div>

          {/* Col 3: Admit Cards, Exam Dates & Answer Keys */}
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden flex flex-col">
            <div className="bg-[#175a67] px-4 py-3 text-white flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider">
                Admit Cards, Keys &amp; Dates
              </h2>
              <span className="rounded bg-black/30 px-2 py-0.5 text-[10px] font-bold">
                {admitCardsAndKeys.length}
              </span>
            </div>
            <div className="divide-y divide-[var(--border-subtle)] flex-1">
              {loading && admitCardsAndKeys.length === 0 ? (
                <p className="p-5 text-xs text-[var(--text-muted)]">
                  Loading exam updates...
                </p>
              ) : admitCardsAndKeys.length === 0 ? (
                <p className="p-5 text-xs text-[var(--text-muted)]">
                  No matching admit card or answer key updates yet.
                </p>
              ) : (
                admitCardsAndKeys.map((item) => (
                  <NoticeBoardRow key={item.id} item={item} />
                ))
              )}
            </div>
          </div>
        </section>
      )}

      {/* TAB 2/3/4: Filtered Full Directory */}
      {(tab === "jobs" || tab === "results" || tab === "admit-keys") && (
        <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)]">
          {filteredNotices.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--text-muted)]">
              No recruitment notices found for the selected filters.
            </div>
          ) : (
            filteredNotices.map((item) => (
              <div
                key={`dir-${item.id}`}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <VerificationPill status={item.verificationStatus} />
                    <Badge tone="navy">{item.department}</Badge>
                    {item.vacanciesText && (
                      <Badge tone="teal">{item.vacanciesText}</Badge>
                    )}
                    {item.qualification && (
                      <span className="text-[11px] font-medium text-[var(--text-muted)]">
                        {item.qualification}
                      </span>
                    )}
                  </div>
                  <Link
                    href={`/govt-jobs/${item.slug}`}
                    className="block text-base font-bold text-[var(--text-primary)] hover:text-[var(--brand-primary)]"
                  >
                    {item.title}
                  </Link>
                  <p className="text-xs text-[var(--text-muted)]">
                    Source: {item.sourceName} · Published{" "}
                    {formatDateShort(item.publishedAt)}
                    {item.lastDate
                      ? ` · Last Date: ${formatDateShort(item.lastDate)}`
                      : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link href={`/govt-jobs/${item.slug}`}>
                    <Button variant="outline" size="sm">
                      View Details
                    </Button>
                  </Link>
                  {(item.officialUrl || item.applyUrl) && (
                    <a
                      href={item.officialUrl ?? item.applyUrl ?? "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button
                        variant="crimson"
                        size="sm"
                        iconRight={<ExternalLink />}
                      >
                        Official Link
                      </Button>
                    </a>
                  )}
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* TAB 5: Exam Calendar */}
      {tab === "calendar" && (
        <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="border-b border-[var(--border-subtle)] px-5 py-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              Upcoming Application Deadlines, Exam Dates &amp; Results
            </h2>
            <span className="text-xs text-[var(--text-muted)]">
              {calendarEvents.length} scheduled dates
            </span>
          </div>
          {calendarEvents.length === 0 ? (
            <p className="p-8 text-center text-sm text-[var(--text-muted)]">
              No upcoming dated exam events recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {calendarEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="crimson">{ev.eventType.replace(/_/g, " ")}</Badge>
                      <Badge tone="navy">{ev.department}</Badge>
                      {ev.isRevised && <Badge tone="warning">Revised</Badge>}
                    </div>
                    <Link
                      href={ev.notice ? `/govt-jobs/${ev.notice.slug}` : "#"}
                      className="block text-sm font-bold text-[var(--text-primary)] hover:underline"
                    >
                      {ev.title}
                    </Link>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-1 font-mono text-xs font-bold text-[var(--text-primary)]">
                      {formatDateShort(ev.eventDate)}
                    </span>
                    {ev.notice && (
                      <Link
                        href={`/govt-jobs/${ev.notice.slug}`}
                        className="text-xs font-bold text-[var(--brand-primary)] hover:underline"
                      >
                        Dossier &rarr;
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 6: Official Source Registry Transparency */}
      {tab === "sources" && (
        <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] uppercase text-[11px] font-bold text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">Authority / Feed</th>
                <th className="px-4 py-3">Trust Tier</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Polling</th>
                <th className="px-4 py-3">Health</th>
                <th className="px-4 py-3">Last Success</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {sources.map((src) => (
                <tr key={src.id}>
                  <td className="px-4 py-3 font-bold text-[var(--text-primary)]">
                    <a
                      href={src.baseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline"
                    >
                      {src.name}
                    </a>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={src.isOfficialAuthority ? "success" : "neutral"}>
                      {src.isOfficialAuthority ? "Official Authority" : "Discovery RSS"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-mono">{src.extractionMethod}</td>
                  <td className="px-4 py-3">Every {src.pollingIntervalMinutes}m</td>
                  <td className="px-4 py-3">
                    {src.consecutiveFailures > 0 ? (
                      <Badge tone="warning">
                        Delayed ({src.consecutiveFailures} failures)
                      </Badge>
                    ) : src.lastSuccessAt ? (
                      <Badge tone="success">Healthy</Badge>
                    ) : (
                      <Badge tone="neutral">Pending first sync</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-muted)]">
                    {src.lastSuccessAt
                      ? new Date(src.lastSuccessAt).toLocaleString()
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <AdSlot
        slot="CATEGORY_BANNER"
        title="TrendingLines Exam Intelligence — Official Govt Alerts & Deadlines"
        advertiser="TrendingLines Direct"
      />

      {/* Editorial Guides under Government Jobs Category */}
      {editorialArticles.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-serif text-xl font-bold text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-2">
            Editorial Guides &amp; Preparation Analysis
          </h2>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {editorialArticles.map((article) => (
              <Link
                key={article.id}
                href={`/articles/${article.categorySlug}/${article.slug}`}
                className="group flex flex-col overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs hover:shadow-md"
              >
                <EditorialImage
                  src={article.coverImage}
                  alt={article.title}
                  fallbackGradient={article.accentGradient}
                  className="aspect-[16/10] w-full"
                />
                <div className="p-4 space-y-1.5">
                  <Badge tone="navy">{article.categoryName}</Badge>
                  <h3 className="font-serif text-lg font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                    {article.title}
                  </h3>
                  <p className="line-clamp-2 text-xs text-[var(--text-secondary)]">
                    {article.excerpt}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function NoticeBoardRow({ item }: { item: GovtNoticeItem }) {
  return (
    <div className="p-3.5 hover:bg-[var(--bg-surface-muted)]/40 transition-colors space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--brand-crimson)]">
            {item.department}
          </span>
          {item.vacanciesText && (
            <span className="rounded bg-[var(--brand-primary)]/10 px-1.5 py-0.5 text-[10px] font-bold text-[var(--brand-primary)]">
              {item.vacanciesText}
            </span>
          )}
        </div>
        <VerificationPill status={item.verificationStatus} />
      </div>

      <Link
        href={`/govt-jobs/${item.slug}`}
        className="block text-[13px] font-bold leading-snug text-[var(--text-primary)] hover:text-[var(--brand-primary)]"
      >
        {item.title}
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
        <span>
          {item.lastDate
            ? `Last Date: ${formatDateShort(item.lastDate)}`
            : `Updated ${formatDateShort(item.publishedAt)}`}
        </span>
        {(item.officialUrl || item.resultUrl || item.admitCardUrl) && (
          <a
            href={item.officialUrl ?? item.resultUrl ?? item.admitCardUrl ?? "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-[var(--brand-primary)] hover:underline"
          >
            Official
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        )}
      </div>
    </div>
  );
}
