import { describe, expect, it } from "vitest";
import {
  deriveDraftTitle,
  getComposerDraftStorageKey,
  hasMeaningfulComposerContent,
  stripEphemeralBlobUrls,
  type ComposerDraftSnapshot,
} from "../src/lib/composer-autosave";

const baseSnapshot: ComposerDraftSnapshot = {
  title: "",
  subtitle: "",
  category: "technology",
  body: "",
  seoTitle: "",
  metaDesc: "",
  scheduleAt: "",
  format: "standard",
  featuredImageId: null,
  coverPreviewUrl: null,
  coverCaption: "",
  coverCredit: "",
  leadVideo: null,
  gallery: [],
  videos: [],
  savedAt: "2026-12-19T10:00:00.000Z",
};

describe("Composer Auto-Save Helpers", () => {
  it("scopes draft storage keys by editor userId and article mode", () => {
    expect(getComposerDraftStorageKey("ed-1", "create")).toBe(
      "tl_composer_autosave_v1:ed-1:new",
    );
    expect(getComposerDraftStorageKey("ed-1", "edit", "art-99")).toBe(
      "tl_composer_autosave_v1:ed-1:art-99",
    );
    expect(getComposerDraftStorageKey(undefined, "create")).toBe(
      "tl_composer_autosave_v1:anon:new",
    );
  });

  it("strips transient blob URLs while keeping uploaded/https media intact", () => {
    const cleaned = stripEphemeralBlobUrls({
      ...baseSnapshot,
      coverPreviewUrl: "blob:http://localhost:3000/temp-cover",
      featuredImageId: "img-temp",
      leadVideo: {
        url: "https://youtu.be/-VbTMbR2K3w",
        caption: "Lead video",
      },
      gallery: [
        { id: "g1", url: "blob:http://localhost:3000/g1", caption: "Temp" },
        { id: "g2", url: "http://localhost:4000/uploads/ed/pic.webp", caption: "Saved" },
      ],
      videos: [
        { id: "v1", url: "blob:http://localhost:3000/v1", caption: "Temp vid" },
        { id: "v2", url: "https://youtu.be/-VbTMbR2K3w", caption: "YT" },
      ],
    });

    expect(cleaned.coverPreviewUrl).toBeNull();
    expect(cleaned.featuredImageId).toBeNull();
    expect(cleaned.leadVideo?.url).toBe("https://youtu.be/-VbTMbR2K3w");
    expect(cleaned.gallery).toHaveLength(1);
    expect(cleaned.gallery[0]?.id).toBe("g2");
    expect(cleaned.videos).toHaveLength(1);
    expect(cleaned.videos[0]?.id).toBe("v2");
  });

  it("detects meaningful content and derives readable fallback draft titles", () => {
    expect(hasMeaningfulComposerContent(baseSnapshot)).toBe(false);
    expect(
      hasMeaningfulComposerContent({ ...baseSnapshot, body: "Draft paragraph" }),
    ).toBe(true);

    expect(deriveDraftTitle("  Breaking Tech Policy  ", "Some body")).toBe(
      "Breaking Tech Policy",
    );
    expect(
      deriveDraftTitle("", "## Sovereign Cloud Strategy\nDetails here."),
    ).toBe("Sovereign Cloud Strategy");
    expect(deriveDraftTitle("", "")).toMatch(/^Untitled Draft \(/);
  });
});
