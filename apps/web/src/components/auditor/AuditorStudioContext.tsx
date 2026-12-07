"use client";

import * as React from "react";
import type {
  CorbelPalette,
  CorbelTheme,
} from "@/components/ui/corbel-sales-dashboard";
import { ARTICLES, AUDITOR_KANBAN_ITEMS } from "@/lib/mock-data";

export type EditorialScope = "all" | "technology" | "science";
export type PipelineStage = "DRAFT" | "IN_REVIEW" | "SCHEDULED" | "PUBLISHED";

export interface StudioArticleRow {
  id: string;
  title: string;
  slug: string;
  categorySlug: string;
  categoryName: string;
  status: PipelineStage;
  views: number;
  wordCount: number;
  updatedLabel: string;
  scheduledLabel?: string;
}

export const STAGE_FLOW: PipelineStage[] = [
  "DRAFT",
  "IN_REVIEW",
  "SCHEDULED",
  "PUBLISHED",
];

export const STAGE_LABEL: Record<PipelineStage, string> = {
  DRAFT: "Draft",
  IN_REVIEW: "In review",
  SCHEDULED: "Scheduled",
  PUBLISHED: "Published",
};

export const STAGE_DOT: Record<PipelineStage, string> = {
  DRAFT: "var(--cb-faint)",
  IN_REVIEW: "var(--cb-warn)",
  SCHEDULED: "var(--cb-sea)",
  PUBLISHED: "var(--cb-up)",
};

export const FALLBACK_ARTICLES: StudioArticleRow[] = [
  ...AUDITOR_KANBAN_ITEMS.map((kb, idx) => ({
    id: kb.id,
    title: kb.title,
    slug: ARTICLES[idx % ARTICLES.length]!.slug,
    categorySlug: kb.category.toLowerCase(),
    categoryName: kb.category,
    status: kb.status,
    views: kb.status === "PUBLISHED" ? 14200 + idx * 1850 : 0,
    wordCount: kb.wordCount,
    updatedLabel: kb.updatedAgo,
    scheduledLabel: kb.scheduledLabel,
  })),
  ...ARTICLES.slice(0, 4).map((a) => ({
    id: a.id,
    title: a.title,
    slug: a.slug,
    categorySlug: a.categorySlug,
    categoryName: a.categoryName,
    status: "PUBLISHED" as PipelineStage,
    views: a.views,
    wordCount: a.readTimeMinutes * 220,
    updatedLabel: a.publishedAt,
  })),
];

export interface AuditorStudioContextValue {
  theme: CorbelTheme;
  setThemeTo: (next: CorbelTheme, btn?: HTMLElement | null) => void;
  palette: CorbelPalette;
  setPalette: (p: CorbelPalette) => void;
  toast: (text: string) => void;
  liveReaders: number;
  auditorName: string;
  scopeLabel: string;
  avatarUrl: string | null;
  setAvatarUrl: (url: string | null) => void;
  articles: StudioArticleRow[];
  setArticles: React.Dispatch<React.SetStateAction<StudioArticleRow[]>>;
  openQueueCount: number;
  pendingCommentsCount: number;
  setPendingCommentsCount: React.Dispatch<React.SetStateAction<number>>;
}

export const AuditorStudioContext =
  React.createContext<AuditorStudioContextValue | null>(null);

export function useAuditorStudio(): AuditorStudioContextValue {
  const ctx = React.useContext(AuditorStudioContext);
  if (!ctx) {
    throw new Error("useAuditorStudio must be used inside AuditorShell.");
  }
  return ctx;
}
