import { extractNoticeLinksFromHtml } from "../parsers/html.parser";
import { parseFlexibleDate } from "../parsers/date.parser";
import type {
  ConfiguredGovtSource,
  GovtSourceAdapter,
  RawFetchedNotice,
  SafeFetchTextFn,
} from "./base.adapter";

export class IbpsAdapter implements GovtSourceAdapter {
  readonly sourceKey = "ibps";

  async fetchItems(
    source: ConfiguredGovtSource,
    fetchText: SafeFetchTextFn,
  ): Promise<RawFetchedNotice[]> {
    const res = await fetchText(source.feedUrl || "https://www.ibps.in/", {
      allowedDomains: source.allowedDomains,
    });
    const links = extractNoticeLinksFromHtml(res.body, source.baseUrl, {
      selectors: [
        "main a[href]",
        ".entry-content a[href]",
        ".news-ticker a[href]",
        "article a[href]",
        "ul li a[href]",
      ],
      minTitleLength: 16,
      maxItems: 30,
    });

    return links
      .filter((link) =>
        /crp|po|clerk|csa|so|rrb|specialist|notification|result|score|call letter|admit|interview|recruit/i.test(
          `${link.title} ${link.contextText}`,
        ),
      )
      .map((link) => ({
        externalId: link.url,
        title: link.title,
        rawUrl: link.url,
        officialUrl: link.url,
        notificationPdfUrl: link.isPdf ? link.url : null,
        description: link.contextText,
        publishedAt: parseFlexibleDate(link.contextText),
        categories: ["Banking", "IBPS"],
        departmentHint: "Banking",
        stateHint: "Central",
        rawDatesText: link.contextText,
      }));
  }
}
