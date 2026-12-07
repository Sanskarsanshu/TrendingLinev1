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
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/components/shared/AuthProvider";
import { apiClient, ApiClientError } from "@/lib/api-client";
import { CATEGORIES } from "@/lib/mock-data";

export default function AuditorArticleComposerPage() {
  const { assignedCategories, isAuthenticated } = useAuth();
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
  const [format, setFormat] = React.useState<"standard" | "feature" | "photo-essay">(
    "standard",
  );
  const [savedNotice, setSavedNotice] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [featuredImageId, setFeaturedImageId] = React.useState<string | null>(
    null,
  );
  const [coverPreviewUrl, setCoverPreviewUrl] = React.useState<string | null>(
    null,
  );
  const [uploadingCover, setUploadingCover] = React.useState(false);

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

  const triggerAction = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 3200);
  };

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

  const handleSaveOrPublish = async (mode: "draft" | "publish") => {
    if (!isAuthenticated) {
      triggerAction(
        mode === "draft"
          ? "Preview Draft saved locally (sign in as Auditor to persist)"
          : scheduleAt
            ? "Preview scheduled locally"
            : "Preview published locally",
      );
      return;
    }

    const chosenCat = selectableCategories.find((c) => c.slug === category);
    if (!chosenCat) {
      triggerAction("No assigned category selected");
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

      if (mode === "publish") {
        if (scheduleAt) {
          await apiClient.auditor.scheduleArticle(
            created.id,
            new Date(scheduleAt).toISOString(),
          );
          triggerAction(`Scheduled (${created.slug})`);
        } else {
          await apiClient.auditor.publishArticle(created.id);
          triggerAction("Published & Outbox notifications queued");
        }
      } else {
        triggerAction(`Draft saved + Revision #1 recorded (${created.slug})`);
      }
    } catch (err) {
      triggerAction(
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
      triggerAction("Only JPEG, PNG, WEBP, or GIF images are allowed.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      triggerAction("Image must be 5 MB or smaller.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) return;
      setCoverPreviewUrl(dataUrl);

      if (!isAuthenticated) {
        triggerAction("Cover preview loaded locally (sign in as Auditor to persist)");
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
        triggerAction(`Cover image uploaded (${Math.round(asset.sizeBytes / 1024)} KB)`);
      } catch (err) {
        triggerAction(
          err instanceof ApiClientError ? err.message : "Image upload failed.",
        );
      } finally {
        setUploadingCover(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
            Compose Article
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Structured TipTap-ready editor workspace with live Google SERP preview &amp; revision tracking.
          </p>
        </div>
        {savedNotice && <Badge tone="success">{savedNotice}</Badge>}
      </div>

      {/* 2-Column Workspace (Article creation and publishing system.jpg) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Main Editor */}
        <div className="space-y-5 lg:col-span-8">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="composer-title"
                className="text-xs font-bold text-[var(--text-muted)] uppercase"
              >
                Headline
              </label>
              <input
                id="composer-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 font-serif text-xl font-semibold text-[var(--text-primary)] focus:outline-2 focus:outline-[var(--brand-teal)]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="composer-subtitle"
                className="text-xs font-bold text-[var(--text-muted)] uppercase"
              >
                Subtitle / Standfirst
              </label>
              <input
                id="composer-subtitle"
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-secondary)]"
              />
            </div>

            {/* Editor Toolbar (explicit type="button" on every control) */}
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-2">
              {[
                { label: "Heading 2", icon: Heading2 },
                { label: "Bold", icon: Bold },
                { label: "Italic", icon: Italic },
                { label: "Bullet List", icon: List },
                { label: "Blockquote", icon: Quote },
                { label: "Insert Link", icon: Link2 },
                { label: "Add Media", icon: ImagePlus },
              ].map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.label}
                    type="button"
                    aria-label={tool.label}
                    title={tool.label}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </button>
                );
              })}
              <span className="ml-auto px-2 text-[11px] font-medium text-[var(--text-muted)]">
                TipTap JSON Schema Mode
              </span>
            </div>

            <label htmlFor="composer-body" className="sr-only">
              Article body
            </label>
            <textarea
              id="composer-body"
              rows={12}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-base leading-relaxed text-[var(--text-primary)] focus:outline-2 focus:outline-[var(--brand-teal)]"
            />
          </div>

          {/* Live Google SERP Preview (reusing Settings.jsx UX concept) */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                SEO Metadata &amp; Google SERP Preview
              </h2>
              <span className="font-mono text-xs text-[var(--text-muted)]">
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
                className="h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
              />
              <input
                type="text"
                aria-label="Canonical slug preview"
                readOnly
                value={`/${category}/${computedSlug || "untitled"}`}
                className="h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 font-mono text-xs text-[var(--text-secondary)]"
              />
            </div>

            <textarea
              rows={2}
              aria-label="Meta description"
              value={metaDesc}
              onChange={(e) => setMetaDesc(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-secondary)]"
            />

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-1">
              <p className="text-xs text-emerald-700 dark:text-emerald-400">
                https://trendinglines.com/{category}/{computedSlug || "untitled"}
              </p>
              <p className="text-base font-medium text-blue-700 dark:text-blue-400">
                {seoTitle || title}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">{metaDesc}</p>
            </div>
          </div>
        </div>

        {/* Right Publish & Attributes Sidebar */}
        <aside className="space-y-5 lg:col-span-4">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <h2 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">
              Publish Controls
            </h2>
            <div className="space-y-2 text-xs text-[var(--text-secondary)]">
              <p>
                Status: <strong className="text-[var(--text-primary)]">Draft</strong>
              </p>
              <p>
                Visibility: <strong className="text-[var(--text-primary)]">Public upon publish</strong>
              </p>
              <p>
                Notification Outbox:{" "}
                <strong className="text-[var(--brand-teal)]">
                  Deduplicated async queue
                </strong>
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="schedule-at"
                className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]"
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Schedule Publication (Optional)
              </label>
              <input
                id="schedule-at"
                type="datetime-local"
                value={scheduleAt}
                onChange={(e) => setScheduleAt(e.target.value)}
                className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <Button
                variant="outline"
                iconLeft={<Save />}
                loading={submitting}
                onClick={() => void handleSaveOrPublish("draft")}
              >
                Save Draft
              </Button>
              <Button
                variant="outline"
                iconLeft={<Eye />}
                onClick={() => triggerAction("Private preview ready")}
              >
                Preview
              </Button>
            </div>
            <Button
              variant="teal"
              className="w-full"
              iconLeft={<Send />}
              loading={submitting}
              onClick={() => void handleSaveOrPublish("publish")}
            >
              {scheduleAt ? "Schedule Article" : "Publish Now"}
            </Button>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <h2 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">
              Assigned Category Scope
            </h2>
            <select
              aria-label="Primary category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
            >
              {selectableCategories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name} (Assigned)
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[var(--text-muted)]">
              Only categories assigned to your auditor profile are selectable.
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <h2 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">
              Featured Cover Image
            </h2>
            {coverPreviewUrl && (
              <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coverPreviewUrl}
                  alt="Selected article cover preview"
                  className="aspect-[16/9] w-full object-cover"
                />
              </div>
            )}
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--brand-teal)] hover:text-[var(--text-primary)]">
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              <span>
                {uploadingCover
                  ? "Validating magic bytes & uploading..."
                  : featuredImageId
                    ? "Replace cover image"
                    : "Upload cover image (JPEG, PNG, WEBP, GIF ≤ 5 MB)"}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleCoverUpload}
                className="sr-only"
              />
            </label>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <h2 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">
              Editorial Format
            </h2>
            <div className="space-y-2 text-sm">
              {(
                [
                  { id: "standard", label: "Standard News Report" },
                  { id: "feature", label: "Magazine Longform Feature" },
                  { id: "photo-essay", label: "Scroll Photo Essay" },
                ] as const
              ).map((f) => (
                <label
                  key={f.id}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] px-3 py-2"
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
    </div>
  );
}
