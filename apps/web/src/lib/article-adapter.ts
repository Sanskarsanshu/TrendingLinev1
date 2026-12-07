import type { PublicArticleItem } from "@/lib/api-client";
import type { ArticleFixture } from "@/lib/mock-data";

const CATEGORY_GRADIENTS: Record<string, string> = {
  technology: "from-[#0b192c] via-[#132e57] to-[#175a67]",
  business: "from-[#1e293b] via-[#0f766e] to-[#115e59]",
  politics: "from-[#31102f] via-[#7f1d1d] to-[#991b1b]",
  world: "from-[#0f172a] via-[#1e3a8a] to-[#0369a1]",
  health: "from-[#064e3b] via-[#047857] to-[#0d9488]",
  science: "from-[#1e1b4b] via-[#3730a3] to-[#0e7490]",
  sports: "from-[#1c1917] via-[#b45309] to-[#c2410c]",
  "arts-culture": "from-[#3b0764] via-[#6b21a8] to-[#9d174d]",
};

function extractSectionsFromContentJson(
  contentJson: unknown,
  fallbackExcerpt: string,
): ArticleFixture["sections"] {
  if (!contentJson || typeof contentJson !== "object") {
    return fallbackExcerpt ? [{ paragraphs: [fallbackExcerpt] }] : [];
  }

  const obj = contentJson as {
    content?: Array<{
      type?: string;
      content?: Array<{ text?: string }>;
      text?: string;
    }>;
    sections?: ArticleFixture["sections"];
  };

  if (Array.isArray(obj.sections) && obj.sections.length > 0) {
    return obj.sections;
  }

  if (Array.isArray(obj.content)) {
    const paragraphs: string[] = [];
    for (const node of obj.content) {
      if (typeof node.text === "string" && node.text.trim()) {
        paragraphs.push(node.text.trim());
      } else if (Array.isArray(node.content)) {
        const line = node.content
          .map((c) => c.text ?? "")
          .join("")
          .trim();
        if (line) paragraphs.push(line);
      }
    }
    if (paragraphs.length > 0) {
      return [{ paragraphs }];
    }
  }

  return fallbackExcerpt ? [{ paragraphs: [fallbackExcerpt] }] : [];
}

export function mapPublicArticleToFixture(
  item: PublicArticleItem,
): ArticleFixture {
  const categorySlug = item.primaryCategory.slug;
  return {
    id: item.id,
    title: item.title,
    slug: item.slug,
    subtitle: item.subtitle ?? "",
    excerpt: item.excerpt ?? item.subtitle ?? "",
    categorySlug,
    categoryName: item.primaryCategory.name,
    authorId: item.author.id,
    authorName: item.author.name,
    authorRoleLabel: item.author.designation ?? item.author.role,
    publishedAt: item.publishedAt
      ? new Date(item.publishedAt).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "Recently published",
    readTimeMinutes: item.readingTimeMinutes || 1,
    views: item.stats.views,
    likes: item.stats.likes,
    commentsCount: item.stats.comments,
    isBreaking: item.isBreaking,
    isFeatured: item.isFeatured,
    tags: item.tags?.map((t) => t.name) ?? [],
    accentGradient:
      CATEGORY_GRADIENTS[categorySlug] ??
      "from-[#0b192c] via-[#132e57] to-[#175a67]",
    sections: extractSectionsFromContentJson(
      item.contentJson,
      item.excerpt ?? item.subtitle ?? "",
    ),
  };
}
