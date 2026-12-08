"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Eye, PenSquare, Search } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  CorbelSegmented,
  CorbelSheet,
} from "@/components/ui/corbel-sales-dashboard";
import {
  STAGE_DOT,
  STAGE_FLOW,
  STAGE_LABEL,
  useAuditorStudio,
  type PipelineStage,
} from "@/components/auditor/AuditorStudioContext";
import { apiClient, ApiClientError } from "@/lib/api-client";
import { CATEGORIES } from "@/lib/mock-data";

export default function AuditorArticlesPage() {
  const { isAuthenticated, assignedCategories } = useAuth();
  const { articles, setArticles, toast } = useAuditorStudio();
  const [stageFilter, setStageFilter] = React.useState<"ALL" | PipelineStage>(
    "ALL",
  );
  const [categoryFilter, setCategoryFilter] = React.useState("ALL");
  const [search, setSearch] = React.useState("");
  const [selectedArticleId, setSelectedArticleId] = React.useState<
    string | null
  >(null);
  const [advancing, setAdvancing] = React.useState(false);

  const stageCounts: Partial<Record<"ALL" | PipelineStage, number>> =
    React.useMemo(
      () => ({
        ALL: articles.length,
        DRAFT: articles.filter((a) => a.status === "DRAFT").length,
        IN_REVIEW: articles.filter((a) => a.status === "IN_REVIEW").length,
        SCHEDULED: articles.filter((a) => a.status === "SCHEDULED").length,
        PUBLISHED: articles.filter((a) => a.status === "PUBLISHED").length,
      }),
      [articles],
    );

  const categoryOptions =
    assignedCategories.length > 0 ? assignedCategories : CATEGORIES;

  const filteredArticles = articles.filter((a) => {
    const okStage = stageFilter === "ALL" || a.status === stageFilter;
    const okCat =
      categoryFilter === "ALL" || a.categorySlug === categoryFilter;
    const okSearch =
      !search.trim() ||
      `${a.title} ${a.categoryName} ${a.slug}`
        .toLowerCase()
        .includes(search.trim().toLowerCase());
    return okStage && okCat && okSearch;
  });

  const selectedArticle =
    articles.find((a) => a.id === selectedArticleId) ?? null;

  const advanceStage = async (id: string) => {
    const current = articles.find((a) => a.id === id);
    if (!current) return;
    const nextIdx = STAGE_FLOW.indexOf(current.status) + 1;
    const nextStage = STAGE_FLOW[nextIdx];
    if (!nextStage) return;

    setAdvancing(true);
    try {
      if (
        isAuthenticated &&
        nextStage === "PUBLISHED" &&
        !id.startsWith("kb-") &&
        !id.startsWith("art-") &&
        !id.startsWith("local-")
      ) {
        await apiClient.auditor.publishArticle(id);
      }
      setArticles((prev) =>
        prev.map((a) =>
          a.id === id
            ? { ...a, status: nextStage, updatedLabel: "Just now" }
            : a,
        ),
      );
      toast(`Moved to ${STAGE_LABEL[nextStage]}`);
    } catch (err) {
      toast(
        err instanceof ApiClientError
          ? err.message
          : "Failed to update article stage.",
      );
    } finally {
      setAdvancing(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar: Stage Segmented Tabs + Category Select + Search + New Article */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CorbelSegmented
          tabs
          label="Editorial stage"
          items={[
            { id: "ALL", label: "All" },
            { id: "DRAFT", label: "Drafts" },
            { id: "IN_REVIEW", label: "In review" },
            { id: "SCHEDULED", label: "Scheduled" },
            { id: "PUBLISHED", label: "Published" },
          ]}
          counts={stageCounts}
          value={stageFilter}
          onChange={(s) => setStageFilter(s as "ALL" | PipelineStage)}
        />

        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto sm:flex-1 sm:justify-end">
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="cb-input w-auto min-w-[140px] rounded-full text-[13px]"
          >
            <option value="ALL" className="bg-[var(--cb-surface)]">
              All categories
            </option>
            {categoryOptions.map((c) => (
              <option
                key={c.id}
                value={c.slug}
                className="bg-[var(--cb-surface)]"
              >
                {c.name}
              </option>
            ))}
          </select>

          <label className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <span className="sr-only">Search articles</span>
            <Search
              size={16}
              className="cb-faint pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              className="cb-input rounded-full pl-9 text-[13px]"
              placeholder="Search title or /slug..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>

          <Link href="/auditor/articles/new" className="cb-btn cb-btn-ink">
            <PenSquare size={15} aria-hidden="true" />
            New Article
          </Link>
        </div>
      </div>

      {/* Corbel Glassmorphic Articles Table */}
      <div className="cb-pane overflow-hidden">
        <div className="cb-scroll overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-[13.5px]">
            <thead>
              <tr className="cb-muted bg-[var(--cb-surface-2)] text-left text-xs">
                <th className="border-b border-[var(--cb-line)] py-2.5 pl-5 pr-3.5 font-semibold">
                  Headline &amp; Canonical Slug
                </th>
                <th className="border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold">
                  Category
                </th>
                <th className="border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold">
                  Words
                </th>
                <th className="border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold">
                  Views
                </th>
                <th className="border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold">
                  Stage
                </th>
                <th className="border-b border-[var(--cb-line)] py-2.5 pl-3.5 pr-5 text-right font-semibold">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredArticles.length === 0 ? (
                <tr>
                  <td colSpan={6} className="cb-faint px-5 py-10 text-center">
                    No articles match the current stage or search filter.
                  </td>
                </tr>
              ) : (
                filteredArticles.map((art) => (
                  <tr
                    key={art.id}
                    tabIndex={0}
                    onClick={() => setSelectedArticleId(art.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedArticleId(art.id);
                      }
                    }}
                    className="cb-row cursor-pointer border-b border-[var(--cb-line)] last:border-b-0"
                  >
                    <td className="py-3 pl-5 pr-3.5">
                      <b className="block font-semibold">{art.title}</b>
                      <small className="cb-faint font-mono text-[11px]">
                        /{art.categorySlug}/{art.slug}
                      </small>
                    </td>
                    <td className="px-3.5 py-3">
                      <span className="cb-well rounded-full px-2.5 py-1 text-xs font-semibold">
                        {art.categoryName}
                      </span>
                    </td>
                    <td className="cb-muted px-3.5 py-3">
                      {art.wordCount.toLocaleString()}
                    </td>
                    <td className="px-3.5 py-3 text-right font-semibold">
                      {art.views.toLocaleString()}
                    </td>
                    <td className="px-3.5 py-3">
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ background: STAGE_DOT[art.status] }}
                        />
                        {STAGE_LABEL[art.status]}
                      </span>
                    </td>
                    <td
                      className="py-3 pl-3.5 pr-5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/articles/${art.categorySlug}/${art.slug}`}
                          className="cb-btn cb-btn-sm"
                        >
                          <Eye size={13} aria-hidden="true" />
                          Preview
                        </Link>
                        {!art.id.startsWith("kb-") &&
                        !art.id.startsWith("art-") &&
                        !art.id.startsWith("local-") ? (
                          <Link
                            href={`/auditor/articles/${art.id}/edit`}
                            className="cb-btn cb-btn-ghost cb-btn-sm"
                          >
                            Edit
                          </Link>
                        ) : (
                          <Link
                            href="/auditor/articles/new"
                            className="cb-btn cb-btn-ghost cb-btn-sm"
                          >
                            Clone Draft
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-over Pipeline Sheet */}
      <CorbelSheet
        open={Boolean(selectedArticle)}
        onClose={() => setSelectedArticleId(null)}
        title={selectedArticle?.categoryName ?? "Article"}
        footer={
          selectedArticle && (
            <div className="flex w-full items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Link
                  href={`/articles/${selectedArticle.categorySlug}/${selectedArticle.slug}`}
                  className="cb-btn"
                >
                  <Eye size={15} aria-hidden="true" />
                  Preview
                </Link>
                {!selectedArticle.id.startsWith("kb-") &&
                  !selectedArticle.id.startsWith("art-") &&
                  !selectedArticle.id.startsWith("local-") && (
                    <Link
                      href={`/auditor/articles/${selectedArticle.id}/edit`}
                      className="cb-btn"
                    >
                      Edit Story
                    </Link>
                  )}
              </div>
              {STAGE_FLOW.indexOf(selectedArticle.status) <
              STAGE_FLOW.length - 1 ? (
                <button
                  type="button"
                  disabled={advancing}
                  className="cb-btn cb-btn-ink disabled:opacity-60"
                  onClick={() => void advanceStage(selectedArticle.id)}
                >
                  {advancing
                    ? "Updating..."
                    : `Advance to ${
                        STAGE_LABEL[
                          STAGE_FLOW[
                            STAGE_FLOW.indexOf(selectedArticle.status) + 1
                          ]!
                        ]
                      }`}
                </button>
              ) : (
                <button
                  type="button"
                  className="cb-btn cb-btn-ink"
                  onClick={() => setSelectedArticleId(null)}
                >
                  Done
                </button>
              )}
            </div>
          )
        }
      >
        {selectedArticle && (
          <>
            <div>
              <h3 className="text-lg font-bold leading-snug">
                {selectedArticle.title}
              </h3>
              <p className="cb-faint mt-1 font-mono text-xs">
                /{selectedArticle.categorySlug}/{selectedArticle.slug}
              </p>
            </div>
            <ol className="relative grid list-none grid-cols-4 p-0">
              <span
                className="cb-well absolute left-[12%] right-[12%] top-[13px] h-[3px] rounded-full"
                aria-hidden="true"
              >
                <span
                  className="block h-full rounded-full bg-[var(--cb-primary)] transition-all"
                  style={{
                    width: `${(STAGE_FLOW.indexOf(selectedArticle.status) / 3) * 100}%`,
                  }}
                />
              </span>
              {STAGE_FLOW.map((st, idx) => {
                const reach = STAGE_FLOW.indexOf(selectedArticle.status);
                const done = idx <= reach;
                return (
                  <li
                    key={st}
                    className="relative grid justify-items-center gap-1.5 text-center"
                  >
                    <span
                      className={`grid h-7 w-7 place-items-center rounded-full text-[11px] font-bold ${done ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "cb-faint bg-[var(--cb-surface)] shadow-[inset_0_0_0_1.5px_var(--cb-line-2)]"}`}
                    >
                      {done ? <Check size={14} /> : idx + 1}
                    </span>
                    <span className="text-[11px] font-medium">
                      {STAGE_LABEL[st]}
                    </span>
                  </li>
                );
              })}
            </ol>
            <div className="grid grid-cols-2 gap-3">
              <div className="cb-well rounded-[14px] p-3.5">
                <p className="cb-faint text-xs font-semibold">Word Count</p>
                <p className="text-base font-bold">
                  {selectedArticle.wordCount.toLocaleString()}
                </p>
              </div>
              <div className="cb-well rounded-[14px] p-3.5">
                <p className="cb-faint text-xs font-semibold">Views</p>
                <p className="text-base font-bold">
                  {selectedArticle.views.toLocaleString()}
                </p>
              </div>
            </div>
            <div className="cb-well rounded-[14px] p-3.5 text-xs">
              <p className="cb-faint font-semibold">Last Updated</p>
              <p className="mt-0.5 font-medium">
                {selectedArticle.scheduledLabel ?? selectedArticle.updatedLabel}
              </p>
            </div>
          </>
        )}
      </CorbelSheet>
    </div>
  );
}
