import { extractNoticeLinksFromHtml } from "../parsers/html.parser";
import { parseFlexibleDate } from "../parsers/date.parser";
import type {
  ConfiguredGovtSource,
  GovtSourceAdapter,
  RawFetchedNotice,
  SafeFetchTextFn,
} from "./base.adapter";

export class KpscAdapter implements GovtSourceAdapter {
  readonly sourceKey = "kpsc";

  async fetchItems(
    source: ConfiguredGovtSource,
    fetchText: SafeFetchTextFn,
  ): Promise<RawFetchedNotice[]> {
    const res = await fetchText(source.feedUrl || "https://kpsc.kar.nic.in/", {
      allowedDomains: source.allowedDomains,
    });
    const links = extractNoticeLinksFromHtml(res.body, source.baseUrl, {
      minTitleLength: 14,
      maxItems: 30,
    });

    return links
      .filter((link) =>
        /notification|recruitment|result|selection|list|admit|hall ticket|key|apply|post|kpsc/i.test(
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
        categories: ["State PSC", "Karnataka"],
        departmentHint: "State PSC",
        stateHint: "Karnataka",
        rawDatesText: link.contextText,
      }));
  }
}
