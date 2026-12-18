import { load } from "cheerio";
import { parseFlexibleDate } from "./date.parser";
import { isOfficialGovernmentDomain } from "../utils/official-domain-validator";
import { stripUnsafeHtml } from "../utils/url-validator";

export interface ParsedFeedEntry {
  externalId: string;
  title: string;
  link: string;
  description: string;
  publishedAt: Date | null;
  categories: string[];
  extractedOfficialLinks: string[];
  extractedPdfLinks: string[];
}

export function parseRssOrAtomFeed(xml: string): ParsedFeedEntry[] {
  const $ = load(xml, { xmlMode: true });
  const entries: ParsedFeedEntry[] = [];

  const nodes = $("item").length > 0 ? $("item").toArray() : $("entry").toArray();
  for (const el of nodes) {
    const item = $(el);
    const title = stripUnsafeHtml(item.find("title").first().text());
    let link = item.find("link").first().attr("href")?.trim() || item.find("link").first().text().trim();
    if (!link) {
      link = item.find("guid").first().text().trim();
    }
    const guid = item.find("guid").first().text().trim() || item.find("id").first().text().trim() || link;

    const rawDesc =
      item.find("content\\:encoded").first().text() ||
      item.find("description").first().text() ||
      item.find("content").first().text() ||
      item.find("summary").first().text();

    const description = stripUnsafeHtml(rawDesc).slice(0, 2000);
    const pubRaw =
      item.find("pubDate").first().text() ||
      item.find("updated").first().text() ||
      item.find("published").first().text();
    const publishedAt = parseFlexibleDate(pubRaw);

    const categories = item
      .find("category")
      .toArray()
      .map((c) => stripUnsafeHtml($(c).attr("term") || $(c).text()))
      .filter(Boolean);

    const extractedOfficialLinks: string[] = [];
    const extractedPdfLinks: string[] = [];

    if (rawDesc) {
      const descDoc = load(rawDesc);
      for (const a of descDoc("a[href]").toArray()) {
        const href = descDoc(a).attr("href")?.trim();
        if (!href || (!href.startsWith("http://") && !href.startsWith("https://"))) {
          continue;
        }
        if (href.toLowerCase().includes(".pdf")) {
          extractedPdfLinks.push(href);
        }
        if (isOfficialGovernmentDomain(href)) {
          extractedOfficialLinks.push(href);
        }
      }
    }

    if (link && isOfficialGovernmentDomain(link)) {
      extractedOfficialLinks.unshift(link);
    }

    if (title && link) {
      entries.push({
        externalId: guid || link,
        title: title.slice(0, 340),
        link,
        description,
        publishedAt,
        categories,
        extractedOfficialLinks: Array.from(new Set(extractedOfficialLinks)),
        extractedPdfLinks: Array.from(new Set(extractedPdfLinks)),
      });
    }
  }

  return entries;
}
