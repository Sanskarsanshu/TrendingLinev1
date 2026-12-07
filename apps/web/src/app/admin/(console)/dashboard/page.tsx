"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  Eye,
  FileText,
  MailCheck,
  Megaphone,
  MessageSquare,
  ShieldAlert,
  UserCheck,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { apiClient } from "@/lib/api-client";
import {
  ARTICLES,
  CATEGORIES,
  WEEKLY_ACTIVITY_HEATMAP,
} from "@/lib/mock-data";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function AdminDashboardPage() {
  const { isAuthenticated } = useAuth();
  const [range, setRange] = React.useState<"today" | "7d" | "30d" | "90d">("30d");
  const [kpis, setKpis] = React.useState<{
    readers: number;
    auditors: number;
    publishedArticles: number;
    recentViews: number;
    openModerationCases: number;
    queuedEmailJobs: number;
  } | null>(null);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    apiClient.admin
      .getDashboard(range)
      .then((res) => setKpis(res.kpis))
      .catch(() => undefined);
  }, [isAuthenticated, range]);

  const stats = [
    {
      label: "Total Readers",
      value: kpis ? kpis.readers.toLocaleString() : "48,320",
      delta: "+14.2%",
      icon: Users,
    },
    {
      label: "Active Readers",
      value: kpis ? kpis.readers.toLocaleString() : "17,180",
      delta: "+8.5%",
      icon: Activity,
    },
    {
      label: "Published Articles",
      value: kpis ? kpis.publishedArticles.toLocaleString() : "193",
      delta: range,
      icon: FileText,
    },
    {
      label: "Total Views",
      value: kpis ? kpis.recentViews.toLocaleString() : "614.9k",
      delta: range,
      icon: Eye,
    },
    {
      label: "Active Auditors",
      value: kpis ? String(kpis.auditors) : "3",
      delta: "Scoped",
      icon: UserCheck,
    },
    {
      label: "Open Escalations",
      value: kpis ? String(kpis.openModerationCases) : "2",
      delta: "Moderation",
      icon: ShieldAlert,
    },
    {
      label: "Email Queue / Delivery",
      value: kpis ? `${kpis.queuedEmailJobs} queued` : "99.4%",
      delta: "Resend",
      icon: MailCheck,
    },
    { label: "Active Ad Campaigns", value: "3", delta: "1.8% CTR", icon: Megaphone },
  ];

  const maxCatViews = Math.max(...CATEGORIES.map((c) => c.subscriberCount));

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
            Platform Command Overview
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Global readership telemetry, category performance, and moderation health across TrendingLines.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
          {(["today", "7d", "30d", "90d"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase transition-colors ${
                range === r
                  ? "bg-[var(--brand-primary)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* 2x4 Global KPI Grid (Admin Dasbord Content.jpg + Dashbord2.md) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.label}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  {s.label}
                </span>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <p className="font-mono text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                  {s.value}
                </p>
                <Badge tone="teal">{s.delta}</Badge>
              </div>
            </div>
          );
        })}
      </div>

      {/* Category Performance + Weekly Reader Heatmap */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section
          id="categories"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4 lg:col-span-6"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Subscribers &amp; Reach by Category ({range})
              </h2>
            </div>
            <span className="text-xs text-[var(--text-muted)]">7 active sections</span>
          </div>

          <div className="space-y-3">
            {CATEGORIES.map((cat) => {
              const pct = Math.round((cat.subscriberCount / maxCatViews) * 100);
              return (
                <div key={cat.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{cat.name}</span>
                    <span className="font-mono text-[var(--text-secondary)]">
                      {cat.subscriberCount.toLocaleString()} subs · {cat.articleCount} articles
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: cat.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Weekly x Daypart Heatmap (Dashbord2.md Corbel pattern) */}
        <section
          id="heatmap"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4 lg:col-span-6"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-[var(--brand-teal)]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Reader Engagement Heatmap
              </h2>
            </div>
            <span className="text-xs text-[var(--text-muted)]">Sessions by daypart</span>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[420px] space-y-2">
              <div className="grid grid-cols-8 gap-2 text-[11px] font-semibold text-[var(--text-muted)]">
                <span />
                {DAYS.map((d) => (
                  <span key={d} className="text-center">
                    {d}
                  </span>
                ))}
              </div>
              {WEEKLY_ACTIVITY_HEATMAP.map((row) => (
                <div key={row.daypart} className="grid grid-cols-8 items-center gap-2">
                  <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                    {row.daypart}
                  </span>
                  {row.values.map((val, idx) => {
                    const opacity = Math.max(0.15, val / 100);
                    return (
                      <div
                        key={idx}
                        title={`${DAYS[idx]} ${row.daypart}: ${val}% peak index`}
                        className="flex h-9 items-center justify-center rounded-lg font-mono text-[11px] font-bold text-white"
                        style={{
                          backgroundColor: `rgba(23, 90, 103, ${opacity})`,
                        }}
                      >
                        {val}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Recent Global Articles Table */}
      <section
        id="recent"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Recent Platform Publications
          </h2>
          <Link
            href="/auditor/articles"
            className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
          >
            Inspect All Articles →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
              <tr>
                <th className="py-3 pr-4">Title</th>
                <th className="py-3 px-4">Author</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Views</th>
                <th className="py-3 pl-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {ARTICLES.slice(0, 5).map((art) => (
                <tr key={art.id}>
                  <td className="py-3 pr-4 font-semibold text-[var(--text-primary)]">
                    <Link
                      href={`/articles/${art.categorySlug}/${art.slug}`}
                      className="hover:text-[var(--brand-primary)] hover:underline"
                    >
                      {art.title}
                    </Link>
                  </td>
                  <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">
                    {art.authorName}
                  </td>
                  <td className="py-3 px-4">
                    <Badge tone="navy">{art.categoryName}</Badge>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs">
                    {art.views.toLocaleString()}
                  </td>
                  <td className="py-3 pl-4 text-right">
                    <Badge tone="success">PUBLISHED</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
