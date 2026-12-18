import { extractNoticeLinksFromHtml } from "../parsers/html.parser";
import { parseFlexibleDate } from "../parsers/date.parser";
import type {
  ConfiguredGovtSource,
  GovtSourceAdapter,
  RawFetchedNotice,
  SafeFetchTextFn,
} from "./base.adapter";

export class RrbAdapter implements GovtSourceAdapter {
  readonly sourceKey = "rrb";

  async fetchItems(
    source: ConfiguredGovtSource,
    fetchText: SafeFetchTextFn,
  ): Promise<RawFetchedNotice[]> {
    const items: RawFetchedNotice[] = [];
    const seen = new Set<string>();

    for (const url of [
      source.feedUrl || "https://www.rrbapply.gov.in/",
      "https://indianrailways.gov.in/railwayboard/view_section.jsp?lang=0&id=0,7,1281",
    ]) {
      try {
        const res = await fetchText(url, {
          allowedDomains: source.allowedDomains,
        });
        const links = extractNoticeLinksFromHtml(res.body, url, {
          minTitleLength: 14,
          maxItems: 25,
        });
        for (const link of links) {
          if (
            !/cen|rrb|ntpc|alp|technician|group\s*d|rpf|je|recruit|admit|result|notice|corrigendum|apply/i.test(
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
            categories: ["Railway", "RRB"],
            departmentHint: "Railway",
            stateHint: "Central",
            rawDatesText: link.contextText,
          });
        }
      } catch {
        // Isolate portal failure cleanly
      }
    }

    return items;
  }
}
