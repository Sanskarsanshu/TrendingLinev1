import { extractNoticeLinksFromHtml } from "../parsers/html.parser";
import { parseFlexibleDate } from "../parsers/date.parser";
import type {
  ConfiguredGovtSource,
  GovtSourceAdapter,
  RawFetchedNotice,
  SafeFetchTextFn,
} from "./base.adapter";

export class UpscAdapter implements GovtSourceAdapter {
  readonly sourceKey = "upsc";

  async fetchItems(
    source: ConfiguredGovtSource,
    fetchText: SafeFetchTextFn,
  ): Promise<RawFetchedNotice[]> {
    const pages = [
      source.feedUrl || "https://www.upsc.gov.in/active-examinations",
      "https://www.upsc.gov.in/advertisements",
      "https://www.upsc.gov.in/whats-new",
    ];
    const items: RawFetchedNotice[] = [];
    const seen = new Set<string>();

    for (const pageUrl of pages) {
      try {
        const res = await fetchText(pageUrl, {
          allowedDomains: source.allowedDomains,
        });
        const links = extractNoticeLinksFromHtml(res.body, source.baseUrl, {
          selectors: [
            ".view-content a[href]",
            ".views-row a[href]",
            "main table a[href]",
            "main ul li a[href]",
          ],
          minTitleLength: 18,
          maxItems: 25,
        });

        for (const link of links) {
          if (
            !/exam|recruit|advt|civil|nda|cds|capf|engineering|result|admit|interview|cut[-\s]?off|answer\s*key|notification|vacancy/i.test(
              `${link.title} ${link.contextText}`,
            )
          ) {
            continue;
          }
          if (seen.has(link.url)) continue;
          seen.add(link.url);

          items.push({
            externalId: link.url,
            title: link.title,
            rawUrl: link.url,
            officialUrl: link.url,
            notificationPdfUrl: link.isPdf ? link.url : null,
            description: link.contextText,
            publishedAt: parseFlexibleDate(link.contextText),
            categories: ["UPSC"],
            departmentHint: "UPSC",
            stateHint: "Central",
            rawDatesText: link.contextText,
          });
        }
      } catch {
        // Isolate sub-page failure cleanly inside adapter
      }
    }

    return items;
  }
}
