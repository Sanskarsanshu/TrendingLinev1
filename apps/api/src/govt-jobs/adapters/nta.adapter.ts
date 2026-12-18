import { extractNoticeLinksFromHtml } from "../parsers/html.parser";
import { parseFlexibleDate } from "../parsers/date.parser";
import type {
  ConfiguredGovtSource,
  GovtSourceAdapter,
  RawFetchedNotice,
  SafeFetchTextFn,
} from "./base.adapter";

export class NtaAdapter implements GovtSourceAdapter {
  readonly sourceKey = "nta";

  async fetchItems(
    source: ConfiguredGovtSource,
    fetchText: SafeFetchTextFn,
  ): Promise<RawFetchedNotice[]> {
    const res = await fetchText(source.feedUrl || "https://exams.nta.ac.in/", {
      allowedDomains: source.allowedDomains,
    });
    const links = extractNoticeLinksFromHtml(res.body, source.baseUrl, {
      minTitleLength: 16,
      maxItems: 30,
    });

    return links
      .filter((link) =>
        /ugc|net|jee|neet|cuet|nta|public notice|admit|result|answer key|scorecard|city|exam/i.test(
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
        categories: ["NTA"],
        departmentHint: "NTA",
        stateHint: "Central",
        rawDatesText: link.contextText,
      }));
  }
}
