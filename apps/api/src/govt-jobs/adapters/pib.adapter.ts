import { parseRssOrAtomFeed } from "../parsers/rss.parser";
import type {
  ConfiguredGovtSource,
  GovtSourceAdapter,
  RawFetchedNotice,
  SafeFetchTextFn,
} from "./base.adapter";

export class PibAdapter implements GovtSourceAdapter {
  readonly sourceKey = "pib";

  async fetchItems(
    source: ConfiguredGovtSource,
    fetchText: SafeFetchTextFn,
  ): Promise<RawFetchedNotice[]> {
    const res = await fetchText(source.feedUrl, {
      allowedDomains: source.allowedDomains,
    });
    const entries = parseRssOrAtomFeed(res.body);

    return entries
      .filter((e) =>
        /recruit|vacanc|upsc|ssc|employment|appointment|exam|railway|rozgar|defence|police|cabinet|apprentice/i.test(
          `${e.title} ${e.description}`,
        ),
      )
      .map((e) => ({
        externalId: e.externalId,
        title: e.title,
        rawUrl: e.link,
        officialUrl: e.link,
        notificationPdfUrl: e.extractedPdfLinks[0] ?? null,
        description: e.description,
        publishedAt: e.publishedAt,
        categories: ["Central Government", ...e.categories],
        departmentHint: "Central Government",
        stateHint: "Central",
        rawDatesText: `${e.title} ${e.description}`,
      }));
  }
}
