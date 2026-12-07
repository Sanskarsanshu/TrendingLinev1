export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return (base || "article").slice(0, 120);
}

/**
 * Recursively extracts plain text from TipTap/ProseMirror JSON documents,
 * block arrays, or raw strings for indexing and reading-time calculation.
 */
export function extractPlainTextFromContentJson(contentJson: unknown): string {
  if (contentJson === null || contentJson === undefined) return "";
  if (typeof contentJson === "string") return contentJson.trim();

  const parts: string[] = [];

  const visit = (node: unknown): void => {
    if (node === null || node === undefined) return;
    if (typeof node === "string") {
      const trimmed = node.trim();
      if (trimmed) parts.push(trimmed);
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    if (typeof node === "object") {
      const obj = node as Record<string, unknown>;
      if (typeof obj.text === "string" && obj.text.trim()) {
        parts.push(obj.text.trim());
      }
      if (typeof obj.body === "string" && obj.body.trim()) {
        parts.push(obj.body.trim());
      }
      if (Array.isArray(obj.content)) {
        for (const child of obj.content) visit(child);
      }
      if (Array.isArray(obj.blocks)) {
        for (const block of obj.blocks) visit(block);
      }
    }
  };

  visit(contentJson);
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

export function estimateReadingTimeMinutes(plainText: string): number {
  const trimmed = plainText.trim();
  if (!trimmed) return 1;
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

export function computeTrendingScore(input: {
  views: number;
  likes: number;
  comments: number;
  publishedAt: Date;
  now?: Date;
}): number {
  const nowMs = (input.now ?? new Date()).getTime();
  const publishedMs = input.publishedAt.getTime();
  const ageHours = Math.max(0, (nowMs - publishedMs) / 3_600_000);
  const engagement =
    Math.max(0, input.views) * 1 +
    Math.max(0, input.likes) * 4 +
    Math.max(0, input.comments) * 5;

  return Number((engagement / Math.pow(ageHours + 2, 1.35)).toFixed(4));
}

export function computeRecommendationScore(input: {
  baseTrendingScore: number;
  isFollowedCreator: boolean;
  isSubscribedCategory: boolean;
  isInterestCategory: boolean;
  isBreaking: boolean;
  isFeatured: boolean;
  alreadyRead: boolean;
}): number {
  let score = input.baseTrendingScore;
  if (input.isFollowedCreator) score += 35;
  if (input.isSubscribedCategory) score += 25;
  if (input.isInterestCategory) score += 18;
  if (input.isBreaking) score += 8;
  if (input.isFeatured) score += 5;
  if (input.alreadyRead) score -= 40;
  return Number(score.toFixed(4));
}
