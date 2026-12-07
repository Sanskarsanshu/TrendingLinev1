"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  FileEdit,
  MessageSquareWarning,
  Plus,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/components/shared/AuthProvider";
import { apiClient } from "@/lib/api-client";
import { AUDITOR_KANBAN_ITEMS, type AuditorKanbanCard } from "@/lib/mock-data";

const COLUMNS: {
  key: AuditorKanbanCard["status"];
  label: string;
  tone: "neutral" | "warning" | "teal" | "success";
}[] = [
  { key: "DRAFT", label: "Drafts", tone: "neutral" },
  { key: "IN_REVIEW", label: "In Review", tone: "warning" },
  { key: "SCHEDULED", label: "Scheduled", tone: "teal" },
  { key: "PUBLISHED", label: "Published", tone: "success" },
];

export default function AuditorDashboardPage() {
  const { isAuthenticated } = useAuth();
  const [cards, setCards] = React.useState<AuditorKanbanCard[]>(
    AUDITOR_KANBAN_ITEMS,
  );
  const [counts, setCounts] = React.useState({
    totalArticles: 38,
    published: 31,
    totalViews: 86300,
    openEscalations: 1,
    hiddenComments: 12,
  });

  React.useEffect(() => {
    if (!isAuthenticated) return;
    apiClient.auditor
      .getDashboard()
      .then((dash) => {
        setCounts({
          totalArticles:
            dash.counts.draft + dash.counts.scheduled + dash.counts.published,
          published: dash.counts.published,
          totalViews: dash.counts.totalViews,
          openEscalations: dash.counts.openEscalations,
          hiddenComments: dash.counts.hiddenComments,
        });
      })
      .catch(() => undefined);

    apiClient.auditor
      .listArticles({ page: 1 })
      .then((res) => {
        if (res.data.length > 0) {
          setCards(
            res.data.map((a) => ({
              id: a.id,
              title: a.title,
              category: a.primaryCategory.name,
              status:
                a.status === "DRAFT" ||
                a.status === "IN_REVIEW" ||
                a.status === "SCHEDULED" ||
                a.status === "PUBLISHED"
                  ? a.status
                  : "DRAFT",
              scheduledLabel: a.scheduledAt
                ? new Date(a.scheduledAt).toLocaleString()
                : undefined,
              updatedAgo: new Date(a.updatedAt).toLocaleDateString(),
              wordCount: (a.readingTimeMinutes || 1) * 220,
            })),
          );
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated]);

  const advanceCard = (id: string) => {
    const order: AuditorKanbanCard["status"][] = [
      "DRAFT",
      "IN_REVIEW",
      "SCHEDULED",
      "PUBLISHED",
    ];
    const target = cards.find((c) => c.id === id);
    const nextIdx = target ? (order.indexOf(target.status) + 1) % order.length : 0;
    const nextStatus = order[nextIdx]!;

    setCards((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status: nextStatus } : c)),
    );

    if (isAuthenticated && nextStatus === "PUBLISHED" && !id.startsWith("kb-")) {
      void apiClient.auditor.publishArticle(id).catch(() => undefined);
    }
  };

  const kpis = [
    {
      label: "Scoped Articles",
      value: String(counts.totalArticles),
      sub: "Assigned categories",
      icon: FileEdit,
    },
    {
      label: "Published Live",
      value: String(counts.published),
      sub: "Live stories",
      icon: CheckCircle2,
    },
    {
      label: "Scoped Views (30d)",
      value: counts.totalViews.toLocaleString(),
      sub: "Across your articles",
      icon: Eye,
    },
    {
      label: "Hidden / Escalations",
      value: `${counts.hiddenComments} / ${counts.openEscalations}`,
      sub: "Moderation queue",
      icon: MessageSquareWarning,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
            Editorial Studio Overview
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Scoped metrics, Kanban pipeline, and scheduled publishing calendar for your assigned categories.
          </p>
        </div>
        <Link href="/auditor/articles/new">
          <Button variant="teal" iconLeft={<Plus />}>
            Compose New Article
          </Button>
        </Link>
      </div>

      {/* Scoped KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  {kpi.label}
                </span>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#175a67]/12 text-[#175a67] dark:text-teal-300">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 font-mono text-2xl font-bold text-[var(--text-primary)]">
                {kpi.value}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Editorial Kanban Pipeline (Dashbord1.md Fernly pattern) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Editorial Pipeline (Kanban)
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Click &ldquo;Advance stage&rdquo; on any card to move it across your publishing workflow.
            </p>
          </div>
          <Link
            href="/auditor/articles"
            className="text-xs font-semibold text-[var(--brand-teal)] hover:underline"
          >
            Open Table View →
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const colCards = cards.filter((c) => c.status === col.key);
            return (
              <div
                key={col.key}
                className="flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <Badge tone={col.tone}>{col.label}</Badge>
                  <span className="font-mono text-xs font-bold text-[var(--text-muted)]">
                    {colCards.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {colCards.map((card) => (
                    <div
                      key={card.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[var(--brand-teal)] uppercase">
                          {card.category}
                        </span>
                        <span className="text-[var(--text-muted)]">
                          {card.wordCount} words
                        </span>
                      </div>
                      <p className="text-sm font-bold leading-snug text-[var(--text-primary)]">
                        {card.title}
                      </p>
                      {card.scheduledLabel && (
                        <p className="flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-300">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {card.scheduledLabel}
                        </p>
                      )}
                      <div className="flex items-center justify-between pt-1 border-t border-[var(--border-subtle)]">
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {card.updatedAgo}
                        </span>
                        <button
                          type="button"
                          onClick={() => advanceCard(card.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--brand-primary)] hover:underline"
                        >
                          Advance stage <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Publishing Calendar & Scoped Guidelines */}
      <section
        id="analytics"
        className="grid gap-6 lg:grid-cols-12"
      >
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4 lg:col-span-7">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-[var(--brand-teal)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Upcoming Publishing Schedule
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { day: "Tue · Dec 08", title: "2027 Semiconductor Capex", time: "08:30 IST", cat: "Business" },
              { day: "Wed · Dec 09", title: "Open-Weights Telemetry", time: "10:00 IST", cat: "Technology" },
              { day: "Fri · Dec 11", title: "Grid Storage Lab Notes", time: "16:00 IST", cat: "Science" },
            ].map((slot) => (
              <div
                key={slot.title}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-1.5"
              >
                <p className="text-[11px] font-bold text-[var(--brand-teal)] uppercase">
                  {slot.day}
                </p>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {slot.title}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  {slot.cat} · {slot.time}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div
          id="guidelines"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3 lg:col-span-5"
        >
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Editorial &amp; Scope Policy
          </h2>
          <ul className="space-y-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            <li>• Publishing is enforced server-side for your assigned categories only (Technology, Science).</li>
            <li>• Every published edit records an immutable revision snapshot in `article_revisions`.</li>
            <li>• Suspected spam or abusive accounts must be escalated to the Super Admin; permanent bans are Admin-only.</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
