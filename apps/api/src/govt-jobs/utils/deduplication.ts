import { createHash } from "node:crypto";

export function extractAdvertisementNumber(text: string): string | null {
  const withoutUrls = text.replace(/https?:\/\/\S+/gi, " ");
  const patterns = [
    /\b(?:Advt\.?|Advertisement|CEN|F\.?\s*No\.?|Notification)\s*(?:No\.?|Number)?\s*[:\-]?\s*([A-Z0-9\/\-_.]*\d[A-Z0-9\/\-_.]{1,30})/i,
    /\b(?:CEN|ADVT)\s*[-\/]?\s*(\d{1,3}\/\d{4}(?:-[A-Z0-9]+)?)\b/i,
  ];
  for (const re of patterns) {
    const m = withoutUrls.match(re);
    if (m?.[1]) {
      const cleaned = m[1].replace(/[.,;:]+$/, "").toUpperCase();
      if (cleaned.length >= 4 && /\d/.test(cleaned)) return cleaned;
    }
  }
  return null;
}

export function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/\b(apply online|apply offline|walkin|last date|recruitment|notification|declared|out|released|download|pdf|official|latest)\b/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export function buildCanonicalExternalKey(input: {
  department: string;
  advertisementNumber?: string | null;
  officialUrl?: string | null;
  title: string;
  publishedAt?: Date | null;
}): string {
  const dept = input.department.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
  if (input.advertisementNumber) {
    return `${dept}:advt:${input.advertisementNumber.toLowerCase()}`;
  }
  if (input.officialUrl) {
    const urlHash = createHash("sha256")
      .update(input.officialUrl.trim().toLowerCase())
      .digest("hex")
      .slice(0, 20);
    return `${dept}:url:${urlHash}`;
  }
  const year = (input.publishedAt ?? new Date()).getUTCFullYear();
  const titleSlug = normalizeTitleKey(input.title);
  const hash = createHash("sha256")
    .update(`${dept}:${year}:${titleSlug}`)
    .digest("hex")
    .slice(0, 16);
  return `${dept}:${year}:${hash}`;
}

export function buildNoticeSlug(title: string, externalKey: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 160);
  const suffix = createHash("sha256")
    .update(externalKey)
    .digest("hex")
    .slice(0, 8);
  return `${base || "govt-notice"}-${suffix}`;
}

export function buildContentHash(payload: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex");
}
