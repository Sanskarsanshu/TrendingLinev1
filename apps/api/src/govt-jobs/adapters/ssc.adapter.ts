import { extractNoticeLinksFromHtml } from "../parsers/html.parser";
import { parseFlexibleDate } from "../parsers/date.parser";
import type {
  ConfiguredGovtSource,
  GovtSourceAdapter,
  RawFetchedNotice,
  SafeFetchTextFn,
} from "./base.adapter";

export class SscAdapter implements GovtSourceAdapter {
  readonly sourceKey = "ssc";

  async fetchItems(
    source: ConfiguredGovtSource,
    fetchText: SafeFetchTextFn,
  ): Promise<RawFetchedNotice[]> {
    const items: RawFetchedNotice[] = [];
    const urls = [
      source.feedUrl || "https://ssc.gov.in/",
      "https://ssc.gov.in/home/notice-board",
      "https://ssc.gov.in/home/candidate-result",
    ];

    for (const url of urls) {
      try {
        const res = await fetchText(url, {
          allowedDomains: source.allowedDomains,
        });

        if (res.contentType.includes("json")) {
          const parsed = JSON.parse(res.body) as unknown;
          const rows = Array.isArray(parsed)
            ? parsed
            : Array.isArray((parsed as { data?: unknown[] })?.data)
              ? (parsed as { data: unknown[] }).data
              : [];
          for (const row of rows.slice(0, 30)) {
            if (!row || typeof row !== "object") continue;
            const rec = row as Record<string, unknown>;
            const title = String(rec.title ?? rec.headline ?? rec.subject ?? "").trim();
            const rawLink = String(rec.url ?? rec.pdfUrl ?? rec.filePath ?? "").trim();
            if (!title) continue;
            const resolved = rawLink ? new URL(rawLink, source.baseUrl).toString() : url;
            items.push({
              externalId: String(rec.id ?? resolved),
              title,
              rawUrl: resolved,
              officialUrl: resolved,
              notificationPdfUrl: resolved.toLowerCase().includes(".pdf") ? resolved : null,
              description: String(rec.description ?? title),
              publishedAt: parseFlexibleDate(String(rec.publishedAt ?? rec.createdAt ?? "")),
              categories: ["SSC"],
              departmentHint: "SSC",
              stateHint: "Central",
              rawDatesText: String(rec.description ?? title),
            });
          }
          continue;
        }

        const links = extractNoticeLinksFromHtml(res.body, source.baseUrl, {
          minTitleLength: 16,
          maxItems: 25,
        });
        for (const link of links) {
          if (
            !/cgl|chsl|mts|gd|cpo|je|stenographer|notice|result|answer|admit|exam|recruit/i.test(
              `${link.title} ${link.contextText}`,
            )
          ) {
            continue;
          }
          items.push({
            externalId: link.url,
            title: link.title,
            rawUrl: link.url,
            officialUrl: link.url,
            notificationPdfUrl: link.isPdf ? link.url : null,
            description: link.contextText,
            publishedAt: parseFlexibleDate(link.contextText),
            categories: ["SSC"],
            departmentHint: "SSC",
            stateHint: "Central",
            rawDatesText: link.contextText,
          });
        }
      } catch {
        // Continue gracefully if one SSC endpoint fails
      }
    }

    return items;
  }
}
