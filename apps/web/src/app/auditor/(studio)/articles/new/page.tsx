"use client";

import * as React from "react";
import {
  Bold,
  Calendar,
  Eye,
  Heading2,
  ImagePlus,
  Italic,
  Link2,
  List,
  Quote,
  Save,
  Send,
} from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { CorbelSheet } from "@/components/ui/corbel-sales-dashboard";
import { useAuditorStudio } from "@/components/auditor/AuditorStudioContext";
import { apiClient, ApiClientError } from "@/lib/api-client";
import { CATEGORIES } from "@/lib/mock-data";

export default function AuditorArticleComposerPage() {
  const { assignedCategories, isAuthenticated } = useAuth();
  const { toast, setArticles } = useAuditorStudio();
  const bodyRef = React.useRef<HTMLTextAreaElement>(null);

  const [title, setTitle] = React.useState(
    "Zero-Trust API Gateways for Multi-Portal Newsrooms",
  );
  const [subtitle, setSubtitle] = React.useState(
    "How server-side RBAC, rotating refresh families, and transactional outboxes eliminate editorial security drift.",
  );
  const [category, setCategory] = React.useState("technology");
  const [body, setBody] = React.useState(
    "Modern publishing platforms require strict isolation between public reader traffic, editorial studios, and platform administration.\n\nBy enforcing category-scoped permissions on every API route and validating structured rich-text JSON, teams protect both reader trust and newsroom velocity.",
  );
  const [seoTitle, setSeoTitle] = React.useState("");
  const [metaDesc, setMetaDesc] = React.useState(
    "Architecture patterns for secure multi-portal newsroom publishing with NestJS, PostgreSQL, and Next.js.",
  );
  const [scheduleAt, setScheduleAt] = React.useState("");
  const [format, setFormat] = React.useState<
    "standard" | "feature" | "photo-essay"
  >("standard");
  const [submitting, setSubmitting] = React.useState(false);
  const [featuredImageId, setFeaturedImageId] = React.useState<string | null>(
    null,
  );
  const [coverPreviewUrl, setCoverPreviewUrl] = React.useState<string | null>(
    null,
  );
  const [uploadingCover, setUploadingCover] = React.useState(false);
  const [previewOpen, setPreviewOpen] = React.useState(false);

  const selectableCategories =
    assignedCategories.length > 0
      ? assignedCategories
      : CATEGORIES.filter((c) => ["technology", "science"].includes(c.slug));

  React.useEffect(() => {
    if (
      assignedCategories.length > 0 &&
      !assignedCategories.some((c) => c.slug === category)
    ) {
      setCategory(assignedCategories[0]!.slug);
    }
  }, [assignedCategories, category]);

  const computedSlug = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");

  const wordCount = React.useMemo(
    () => body.trim().split(/\s+/).filter(Boolean).length,
    [body],
  );

  const buildContentJson = () => ({
    type: "doc",
    content: body
      .split(/\n\n+/)
      .filter((p) => p.trim())
      .map((para) => ({
        type: "paragraph",
        content: [{ type: "text", text: para.trim() }],
      })),
  });

  const insertSnippet = (snippet: string, label: string) => {
    const el = bodyRef.current;
    if (!el) {
      setBody((prev) => `${prev}${prev.endsWith("\n") ? "" : "\n\n"}${snippet}`);
      toast(`${label} inserted`);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = `${body.slice(0, start)}${snippet}${body.slice(end)}`;
    setBody(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const caret = start + snippet.length;
      el.setSelectionRange(caret, caret);
    });
    toast(`${label} inserted`);
  };

  const handleSaveOrPublish = async (mode: "draft" | "publish") => {
    const chosenCat = selectableCategories.find((c) => c.slug === category);
    const catName = chosenCat?.name ?? "Technology";

    if (!isAuthenticated) {
      const nextStatus =
        mode === "draft" ? "DRAFT" : scheduleAt ? "SCHEDULED" : "PUBLISHED";
      setArticles((prev) => [
        {
          id: `local-${Date.now()}`,
          title: title.trim() || "Untitled Story",
          slug: computedSlug || "untitled",
          categorySlug: category,
          categoryName: catName,
          status: nextStatus,
          views: 0,
          wordCount,
          updatedLabel: "Just now",
          scheduledLabel: scheduleAt
            ? new Date(scheduleAt).toLocaleString()
            : undefined,
        },
        ...prev,
      ]);
      toast(
        mode === "draft"
          ? "Draft saved to Studio queue (preview mode)"
          : scheduleAt
            ? "Scheduled release added to Studio queue (preview mode)"
            : "Published in Studio queue (preview mode)",
      );
      return;
    }

    if (!chosenCat) {
      toast("No assigned category selected");
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiClient.auditor.createArticle({
        title,
        subtitle,
        excerpt: metaDesc,
        contentJson: buildContentJson(),
        primaryCategoryId: chosenCat.id,
        ...(featuredImageId ? { featuredImageId } : {}),
        seoTitle: seoTitle || undefined,
        metaDescription: metaDesc || undefined,
      });

      let finalStatus: "DRAFT" | "SCHEDULED" | "PUBLISHED" = "DRAFT";
      if (mode === "publish") {
        if (scheduleAt) {
          await apiClient.auditor.scheduleArticle(
            created.id,
            new Date(scheduleAt).toISOString(),
          );
          finalStatus = "SCHEDULED";
          toast(`Scheduled (${created.slug})`);
        } else {
          await apiClient.auditor.publishArticle(created.id);
          finalStatus = "PUBLISHED";
          toast("Published & Outbox notifications queued");
        }
      } else {
        toast(`Draft saved + Revision #1 recorded (${created.slug})`);
      }

      setArticles((prev) => [
        {
          id: created.id,
          title,
          slug: created.slug,
          categorySlug: chosenCat.slug,
          categoryName: chosenCat.name,
          status: finalStatus,
          views: 0,
          wordCount,
          updatedLabel: "Just now",
          scheduledLabel: scheduleAt
            ? new Date(scheduleAt).toLocaleString()
            : undefined,
        },
        ...prev,
      ]);
    } catch (err) {
      toast(
        err instanceof ApiClientError
          ? err.message
          : "Failed to save article.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
    ] as const;
    if (!allowed.includes(file.type as (typeof allowed)[number])) {
      toast("Only JPEG, PNG, WEBP, or GIF images are allowed.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast("Image must be 5 MB or smaller.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) return;
      setCoverPreviewUrl(dataUrl);

      if (!isAuthenticated) {
        toast("Cover preview loaded locally (sign in as Auditor to persist)");
        return;
      }

      setUploadingCover(true);
      try {
        const asset = await apiClient.auditor.uploadMediaFile({
          filename: file.name,
          mimeType: file.type as (typeof allowed)[number],
          dataBase64: dataUrl,
          altText: title,
        });
        setFeaturedImageId(asset.id);
        toast(`Cover image uploaded (${Math.round(asset.sizeBytes / 1024)} KB)`);
      } catch (err) {
        toast(
          err instanceof ApiClientError ? err.message : "Image upload failed.",
        );
      } finally {
        setUploadingCover(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left Main Editor */}
        <div className="space-y-4 lg:col-span-8">
          <section className="cb-pane space-y-4 p-5 max-sm:p-4">
            <div className="space-y-1.5">
              <label
                htmlFor="composer-title"
                className="cb-faint block text-[11px] font-bold uppercase tracking-wider"
              >
                Headline
              </label>
              <input
                id="composer-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="cb-input !h-12 font-serif !text-xl font-semibold"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="composer-subtitle"
                className="cb-faint block text-[11px] font-bold uppercase tracking-wider"
              >
                Subtitle / Standfirst
              </label>
              <input
                id="composer-subtitle"
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="cb-input text-[13.5px]"
              />
            </div>

            {/* Editor Toolbar */}
            <div className="cb-well flex flex-wrap items-center gap-1 rounded-[14px] p-1.5">
              {[
                { label: "Heading 2", icon: Heading2, snippet: "\n\n## Section Heading\n" },
                { label: "Bold", icon: Bold, snippet: " **key point**" },
                { label: "Italic", icon: Italic, snippet: " *emphasis*" },
                { label: "Bullet List", icon: List, snippet: "\n- Key takeaway" },
                { label: "Blockquote", icon: Quote, snippet: "\n\n> Editorial quote\n" },
                {
                  label: "Insert Link",
                  icon: Link2,
                  snippet: " [source](https://trendinglines.com)",
                },
              ].map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.label}
                    type="button"
                    aria-label={tool.label}
                    title={tool.label}
                    onClick={() => insertSnippet(tool.snippet, tool.label)}
                    className="cb-muted inline-flex h-8 w-8 items-center justify-center rounded-[10px] transition-colors hover:bg-[var(--cb-glass-3)] hover:text-[var(--cb-text)]"
                  >
                    <Icon size={15} aria-hidden="true" />
                  </button>
                );
              })}
              <span className="cb-faint ml-auto px-2.5 text-[11px] font-semibold">
                {wordCount} words · TipTap JSON Mode
              </span>
            </div>

            <label htmlFor="composer-body" className="sr-only">
              Article body
            </label>
            <textarea
              ref={bodyRef}
              id="composer-body"
              rows={12}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-[16px] bg-[var(--cb-glass-2)] p-4 text-[15px] leading-relaxed text-[var(--cb-text)] shadow-[inset_0_0_0_1px_var(--cb-line-2)] placeholder:text-[var(--cb-faint)] focus:outline-none focus:shadow-[inset_0_0_0_1.5px_var(--cb-text)]"
            />
          </section>

          {/* Live Google SERP Preview */}
          <section className="cb-pane space-y-4 p-5 max-sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold">
                SEO Metadata &amp; Google SERP Preview
              </h2>
              <span className="cb-faint font-mono text-xs">
                {(seoTitle || title).length}/60 chars
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                aria-label="SEO Title"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder="Custom SEO title (optional)"
                className="cb-input text-[13.5px]"
              />
              <input
                type="text"
                aria-label="Canonical slug preview"
                readOnly
                value={`/${category}/${computedSlug || "untitled"}`}
                className="cb-input cb-well cb-muted font-mono !text-xs"
              />
            </div>

            <textarea
              rows={2}
              aria-label="Meta description"
              value={metaDesc}
              onChange={(e) => setMetaDesc(e.target.value)}
              className="w-full rounded-[14px] bg-[var(--cb-glass-2)] p-3 text-xs leading-relaxed text-[var(--cb-muted)] shadow-[inset_0_0_0_1px_var(--cb-line-2)] focus:outline-none focus:shadow-[inset_0_0_0_1.5px_var(--cb-text)]"
            />

            <div className="cb-well space-y-1 rounded-[16px] p-4">
              <p className="text-xs font-medium text-[var(--cb-up)]">
                https://trendinglines.com/{category}/{computedSlug || "untitled"}
              </p>
              <p className="text-[15px] font-semibold text-[var(--cb-primary-ink)]">
                {seoTitle || title}
              </p>
              <p className="cb-muted text-xs leading-relaxed">{metaDesc}</p>
            </div>
          </section>
        </div>

        {/* Right Publish & Attributes Sidebar */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="cb-pane space-y-4 p-5 max-sm:p-4">
            <h2 className="cb-faint text-xs font-bold uppercase tracking-wider">
              Publish Controls
            </h2>
            <div className="cb-well space-y-1.5 rounded-[14px] p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="cb-faint">Status</span>
                <strong>Draft</strong>
              </div>
              <div className="flex justify-between">
                <span className="cb-faint">Visibility</span>
                <strong>Public upon publish</strong>
              </div>
              <div className="flex justify-between">
                <span className="cb-faint">Outbox</span>
                <strong className="text-[var(--cb-primary-ink)]">
                  Deduplicated async queue
                </strong>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="schedule-at"
                className="cb-muted flex items-center gap-1.5 text-xs font-semibold"
              >
                <Calendar size={14} aria-hidden="true" />
                Schedule Publication (Optional)
              </label>
              <input
                id="schedule-at"
                type="datetime-local"
                value={scheduleAt}
                onChange={(e) => setScheduleAt(e.target.value)}
                className="cb-input text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSaveOrPublish("draft")}
                className="cb-btn disabled:opacity-60"
              >
                <Save size={15} aria-hidden="true" />
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="cb-btn"
              >
                <Eye size={15} aria-hidden="true" />
                Preview
              </button>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSaveOrPublish("publish")}
              className="cb-btn cb-btn-ink w-full disabled:opacity-60"
            >
              <Send size={15} aria-hidden="true" />
              {submitting
                ? "Submitting..."
                : scheduleAt
                  ? "Schedule Article"
                  : "Publish Now"}
            </button>
          </div>

          <div className="cb-pane space-y-3 p-5 max-sm:p-4">
            <h2 className="cb-faint text-xs font-bold uppercase tracking-wider">
              Assigned Category Scope
            </h2>
            <select
              aria-label="Primary category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="cb-input text-[13.5px]"
            >
              {selectableCategories.map((c) => (
                <option
                  key={c.id}
                  value={c.slug}
                  className="bg-[var(--cb-surface)]"
                >
                  {c.name} (Assigned)
                </option>
              ))}
            </select>
            <p className="cb-faint text-[11.5px]">
              Only categories assigned to your auditor profile are selectable.
            </p>
          </div>

          <div className="cb-pane space-y-3 p-5 max-sm:p-4">
            <h2 className="cb-faint text-xs font-bold uppercase tracking-wider">
              Featured Cover Image
            </h2>
            {coverPreviewUrl && (
              <div className="overflow-hidden rounded-[14px] border border-[var(--cb-line)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coverPreviewUrl}
                  alt="Selected article cover preview"
                  className="aspect-[16/9] w-full object-cover"
                />
              </div>
            )}
            <label className="cb-well flex cursor-pointer items-center justify-center gap-2 rounded-[14px] border border-dashed border-[var(--cb-line-2)] px-4 py-3 text-center text-xs font-semibold transition-colors hover:bg-[var(--cb-glass-2)]">
              <ImagePlus size={16} aria-hidden="true" />
              <span>
                {uploadingCover
                  ? "Validating magic bytes & uploading..."
                  : featuredImageId
                    ? "Replace cover image"
                    : "Upload cover (JPEG, PNG, WEBP, GIF <= 5 MB)"}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleCoverUpload}
                className="sr-only"
              />
            </label>
          </div>

          <div className="cb-pane space-y-3 p-5 max-sm:p-4">
            <h2 className="cb-faint text-xs font-bold uppercase tracking-wider">
              Editorial Format
            </h2>
            <div className="space-y-2 text-[13px]">
              {(
                [
                  { id: "standard", label: "Standard News Report" },
                  { id: "feature", label: "Magazine Longform Feature" },
                  { id: "photo-essay", label: "Scroll Photo Essay" },
                ] as const
              ).map((f) => (
                <label
                  key={f.id}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-[12px] px-3 py-2.5 transition-colors ${
                    format === f.id
                      ? "bg-[var(--cb-primary-soft)] font-semibold text-[var(--cb-primary-ink)]"
                      : "cb-well hover:bg-[var(--cb-glass-2)]"
                  }`}
                >
                  <input
                    type="radio"
                    name="format"
                    checked={format === f.id}
                    onChange={() => setFormat(f.id)}
                  />
                  <span>{f.label}</span>
                </label>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Live Article Preview Sheet */}
      <CorbelSheet
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Article Preview"
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <span className="cb-faint text-xs">
              {wordCount} words · {format}
            </span>
            <button
              type="button"
              className="cb-btn cb-btn-ink"
              onClick={() => setPreviewOpen(false)}
            >
              Back to Editor
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[var(--cb-primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--cb-primary-ink)]">
              {selectableCategories.find((c) => c.slug === category)?.name ??
                "Technology"}
            </span>
            <span className="cb-faint font-mono text-xs">
              /{category}/{computedSlug || "untitled"}
            </span>
          </div>
          {coverPreviewUrl && (
            <div className="overflow-hidden rounded-[14px] border border-[var(--cb-line)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={coverPreviewUrl}
                alt="Cover preview"
                className="aspect-[16/9] w-full object-cover"
              />
            </div>
          )}
          <h3 className="font-serif text-xl font-bold leading-snug">
            {title || "Untitled Story"}
          </h3>
          {subtitle && <p className="cb-muted text-sm">{subtitle}</p>}
          <div className="space-y-3 border-t border-[var(--cb-line)] pt-3 text-sm leading-relaxed">
            {body
              .split(/\n\n+/)
              .filter((p) => p.trim())
              .map((para, idx) => (
                <p key={idx}>{para.trim()}</p>
              ))}
          </div>
        </div>
      </CorbelSheet>
    </div>
  );
}
