import { load } from "cheerio";
import { stripUnsafeHtml } from "../utils/url-validator";

export interface ParsedHtmlLinkEntry {
  title: string;
  url: string;
  contextText: string;
  isPdf: boolean;
}

export function extractNoticeLinksFromHtml(
  html: string,
  baseUrl: string,
  options: {
    selectors?: string[];
    minTitleLength?: number;
    maxItems?: number;
  } = {},
): ParsedHtmlLinkEntry[] {
  const $ = load(html);
  const minTitleLength = options.minTitleLength ?? 16;
  const maxItems = options.maxItems ?? 40;
  const seen = new Set<string>();
  const results: ParsedHtmlLinkEntry[] = [];

  const selectorList =
    options.selectors && options.selectors.length > 0
      ? options.selectors.join(", ")
      : "main a[href], article a[href], .views-row a[href], table a[href], ul li a[href], .whats-new a[href], .view-content a[href]";

  let anchors = $(selectorList).toArray();
  if (anchors.length === 0) {
    anchors = $("a[href]").toArray();
  }

  for (const el of anchors) {
    if (results.length >= maxItems) break;
    const node = $(el);
    const rawHref = node.attr("href")?.trim();
    if (
      !rawHref ||
      rawHref.startsWith("#") ||
      rawHref.startsWith("javascript:") ||
      rawHref.startsWith("mailto:")
    ) {
      continue;
    }

    let resolvedUrl: string;
    try {
      resolvedUrl = new URL(rawHref, baseUrl).toString();
    } catch {
      continue;
    }

    const title = stripUnsafeHtml(node.text());
    if (
      title.length < minTitleLength ||
      /^(home|about us|contact|skip to|sitemap|privacy policy|terms|copyright|read more|view all|click here|hindi|english)$/i.test(
        title,
      )
    ) {
      continue;
    }

    const dedupKey = `${resolvedUrl}::${title.toLowerCase()}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    const parentText = stripUnsafeHtml(
      node.closest("tr, li, .views-row, article, div").text(),
    ).slice(0, 600);

    results.push({
      title: title.slice(0, 340),
      url: resolvedUrl,
      contextText: parentText || title,
      isPdf: resolvedUrl.toLowerCase().includes(".pdf"),
    });
  }

  return results;
}
