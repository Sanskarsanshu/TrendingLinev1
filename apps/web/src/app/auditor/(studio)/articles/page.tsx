"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/components/shared/AuthProvider";
import { apiClient } from "@/lib/api-client";
import { ARTICLES, CATEGORIES } from "@/lib/mock-data";

export default function AuditorArticlesPage() {
  const { isAuthenticated } = useAuth();
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [categoryFilter, setCategoryFilter] = React.useState("ALL");
  const [liveRows, setLiveRows] = React.useState<
    Array<{
      id: string;
      title: string;
      slug: string;
      categorySlug: string;
      categoryName: string;
      editorialStatus: string;
      views: number;
    }> | null
  >(null);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    apiClient.auditor
      .listArticles({
        status: statusFilter === "ALL" ? undefined : statusFilter,
        search: search || undefined,
      })
      .then((res) => {
        setLiveRows(
          res.data.map((a) => ({
            id: a.id,
            title: a.title,
            slug: a.slug,
            categorySlug: a.primaryCategory.slug,
            categoryName: a.primaryCategory.name,
            editorialStatus: a.status,
            views: a._count.views,
          })),
        );
      })
      .catch(() => undefined);
  }, [isAuthenticated, statusFilter, search]);

  const rows = (
    liveRows ??
    ARTICLES.map((a, idx) => ({
      id: a.id,
      title: a.title,
      slug: a.slug,
      categorySlug: a.categorySlug,
      categoryName: a.categoryName,
      editorialStatus:
        idx === 4 ? "DRAFT" : idx === 5 ? "SCHEDULED" : "PUBLISHED",
      views: a.views,
    }))
  ).filter((row) => {
    const matchQ =
      !search.trim() ||
      row.title.toLowerCase().includes(search.toLowerCase()) ||
      row.slug.toLowerCase().includes(search.toLowerCase());
    const matchStatus =
      statusFilter === "ALL" || row.editorialStatus === statusFilter;
    const matchCat =
      categoryFilter === "ALL" || row.categorySlug === categoryFilter;
    return matchQ && matchStatus && matchCat;
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
            Articles &amp; Drafts
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Manage published stories, drafts, scheduled releases, and SEO slugs within your assigned scope.
          </p>
        </div>
        <Link href="/auditor/articles/new">
          <Button variant="teal" iconLeft={<Plus />}>
            New Post
          </Button>
        </Link>
      </div>

      {/* 5-Filter Bar (Auditor Dashboard & Content Management System.jpg) */}
      <div className="grid gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title or /slug..."
            className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-9 pr-3 text-sm"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
        >
          <option value="ALL">All statuses</option>
          <option value="PUBLISHED">Published</option>
          <option value="DRAFT">Draft</option>
          <option value="SCHEDULED">Scheduled</option>
        </select>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
        >
          <option value="ALL">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Articles Table */}
      <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
            <tr>
              <th className="px-5 py-3.5">Title &amp; Canonical Slug</th>
              <th className="px-4 py-3.5">Category</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">Views</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {rows.map((row) => (
              <tr key={row.id} className="hover:bg-[var(--bg-surface-muted)]/50">
                <td className="px-5 py-4">
                  <p className="font-semibold text-[var(--text-primary)]">
                    {row.title}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-[var(--text-muted)]">
                    /{row.categorySlug}/{row.slug}
                  </p>
                </td>
                <td className="px-4 py-4">
                  <Badge tone="navy">{row.categoryName}</Badge>
                </td>
                <td className="px-4 py-4">
                  <Badge
                    tone={
                      row.editorialStatus === "PUBLISHED"
                        ? "success"
                        : row.editorialStatus === "SCHEDULED"
                          ? "teal"
                          : "warning"
                    }
                  >
                    {row.editorialStatus}
                  </Badge>
                </td>
                <td className="px-4 py-4 font-mono text-xs text-[var(--text-secondary)]">
                  {row.views.toLocaleString()}
                </td>
                <td className="px-5 py-4 text-right">
                  <div className="inline-flex gap-2">
                    <Link href={`/articles/${row.categorySlug}/${row.slug}`}>
                      <Button size="sm" variant="outline">
                        Preview
                      </Button>
                    </Link>
                    <Link href="/auditor/articles/new">
                      <Button size="sm" variant="ghost">
                        Edit
                      </Button>
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
