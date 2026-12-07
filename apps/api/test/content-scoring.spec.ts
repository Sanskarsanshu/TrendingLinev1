import { describe, expect, it } from "vitest";
import {
  computeRecommendationScore,
  computeTrendingScore,
  estimateReadingTimeMinutes,
  extractPlainTextFromContentJson,
  slugify,
} from "../src/common/utils/content";

describe("Content Helpers & Scoring", () => {
  it("computes trending score with engagement weights and recency decay", () => {
    const now = new Date("2026-12-07T12:00:00Z");
    const freshScore = computeTrendingScore({
      views: 100,
      likes: 10,
      comments: 4,
      publishedAt: new Date("2026-12-07T11:00:00Z"),
      now,
    });
    const staleScore = computeTrendingScore({
      views: 100,
      likes: 10,
      comments: 4,
      publishedAt: new Date("2026-12-05T12:00:00Z"),
      now,
    });

    expect(freshScore).toBeGreaterThan(staleScore);
    expect(freshScore).toBeGreaterThan(0);
  });

  it("ranks followed creator > subscribed category > explicit interest > completed penalty", () => {
    const followedCreator = computeRecommendationScore({
      baseTrendingScore: 10,
      isFollowedCreator: true,
      isSubscribedCategory: false,
      isInterestCategory: false,
      isBreaking: false,
      isFeatured: false,
      alreadyRead: false,
    });
    const subscribedCategory = computeRecommendationScore({
      baseTrendingScore: 10,
      isFollowedCreator: false,
      isSubscribedCategory: true,
      isInterestCategory: false,
      isBreaking: false,
      isFeatured: false,
      alreadyRead: false,
    });
    const interestCategory = computeRecommendationScore({
      baseTrendingScore: 10,
      isFollowedCreator: false,
      isSubscribedCategory: false,
      isInterestCategory: true,
      isBreaking: false,
      isFeatured: false,
      alreadyRead: false,
    });
    const alreadyRead = computeRecommendationScore({
      baseTrendingScore: 10,
      isFollowedCreator: false,
      isSubscribedCategory: false,
      isInterestCategory: true,
      isBreaking: false,
      isFeatured: false,
      alreadyRead: true,
    });

    expect(followedCreator).toBeGreaterThan(subscribedCategory);
    expect(subscribedCategory).toBeGreaterThan(interestCategory);
    expect(interestCategory).toBeGreaterThan(alreadyRead);
    expect(alreadyRead).toBeLessThan(0);
  });

  it("extracts plain text recursively from TipTap JSON and estimates reading time", () => {
    const words = Array.from({ length: 440 }, (_, i) => `word${i}`).join(" ");
    const doc = {
      type: "doc",
      content: [
        {
          type: "heading",
          content: [{ type: "text", text: "Distributed Consensus Systems" }],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: words }],
        },
      ],
    };

    const plain = extractPlainTextFromContentJson(doc);
    expect(plain).toContain("Distributed Consensus Systems");
    expect(estimateReadingTimeMinutes(plain)).toBeGreaterThanOrEqual(2);
    expect(slugify("Breaking: Zero-Trust APIs & OAuth 2.1!")).toBe(
      "breaking-zero-trust-apis-oauth-21",
    );
  });
});
