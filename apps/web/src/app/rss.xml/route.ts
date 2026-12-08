import { resolveMediaUrl } from "@/lib/api-client";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
  absoluteUrl,
  escapeXml,
  fetchPublicArticlesServer,
} from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const articles = await fetchPublicArticlesServer(30);
  const feedUrl = absoluteUrl("/rss.xml");
  const lastBuildDate = new Date().toUTCString();

  const itemsXml = articles
    .map((article) => {
      const articleUrl = absoluteUrl(
        `/articles/${article.primaryCategory.slug}/${article.slug}`,
      );
      const descriptionText =
        article.metaDescription ??
        article.excerpt ??
        article.subtitle ??
        article.title;
      const pubDate = new Date(
        article.publishedAt ?? article.createdAt ?? Date.now(),
      ).toUTCString();
      const imageUrl = article.featuredImage?.publicUrl
        ? absoluteUrl(
            resolveMediaUrl(article.featuredImage.publicUrl) ??
              article.featuredImage.publicUrl,
          )
        : null;

      return [
        "    <item>",
        `      <title>${escapeXml(article.title)}</title>`,
        `      <link>${escapeXml(articleUrl)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(articleUrl)}</guid>`,
        `      <pubDate>${escapeXml(pubDate)}</pubDate>`,
        `      <dc:creator>${escapeXml(article.author.name)}</dc:creator>`,
        `      <category>${escapeXml(article.primaryCategory.name)}</category>`,
        `      <description>${escapeXml(descriptionText)}</description>`,
        ...(imageUrl
          ? [
              `      <media:content url="${escapeXml(imageUrl)}" medium="image" />`,
            ]
          : []),
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${escapeXml(SITE_NAME)}</title>
    <link>${escapeXml(SITE_URL)}</link>
    <description>${escapeXml(SITE_DESCRIPTION)}</description>
    <language>en-us</language>
    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>
`;

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
