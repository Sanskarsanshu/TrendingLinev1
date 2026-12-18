import { extractNoticeLinksFromHtml } from "../parsers/html.parser";
import { parseFlexibleDate } from "../parsers/date.parser";
import type {
  ConfiguredGovtSource,
  GovtSourceAdapter,
  RawFetchedNotice,
  SafeFetchTextFn,
} from "./base.adapter";

export class NcsAdapter implements GovtSourceAdapter {
  readonly sourceKey = "ncs";

  async fetchItems(
    source: ConfiguredGovtSource,
    fetchText: SafeFetchTextFn,
  ): Promise<RawFetchedNotice[]> {
    const res = await fetchText(source.feedUrl, {
      allowedDomains: source.allowedDomains,
    });
    const links = extractNoticeLinksFromHtml(res.body, source.baseUrl, {
      minTitleLength: 14,
      maxItems: 25,
    });

    return links
      .filter((link) =>
        /vacanc|recruit|job|ministry|state|commission|department|govt/i.test(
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
        categories: ["Central Government", "NCS"],
        departmentHint: "Central Government",
        stateHint: "Central",
        rawDatesText: link.contextText,
      }));
  }
}
