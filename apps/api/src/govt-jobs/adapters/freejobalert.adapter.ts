import { parseRssOrAtomFeed } from "../parsers/rss.parser";
import type {
  ConfiguredGovtSource,
  GovtSourceAdapter,
  RawFetchedNotice,
  SafeFetchTextFn,
} from "./base.adapter";

export class FreeJobAlertAdapter implements GovtSourceAdapter {
  readonly sourceKey = "freejobalert-rss";

  async fetchItems(
    source: ConfiguredGovtSource,
    fetchText: SafeFetchTextFn,
  ): Promise<RawFetchedNotice[]> {
    const res = await fetchText(source.feedUrl, {
      allowedDomains: source.allowedDomains,
    });
    const entries = parseRssOrAtomFeed(res.body);

    return entries.slice(0, 35).map((e) => ({
      externalId: e.externalId,
      title: e.title,
      rawUrl: e.link,
      officialUrl: e.extractedOfficialLinks[0] ?? null,
      notificationPdfUrl: e.extractedPdfLinks[0] ?? null,
      description: e.description,
      publishedAt: e.publishedAt,
      categories: e.categories,
      rawDatesText: `${e.title} ${e.description}`,
    }));
  }
}
