import { describe, expect, it } from "vitest";
import { resolveVideoPlaybackSource } from "../src/components/shared/ArticleVideoPlayer";

describe("resolveVideoPlaybackSource", () => {
  it("resolves YouTube watch, shortlink, shorts, and timestamp URLs to privacy-enhanced embeds", () => {
    expect(
      resolveVideoPlaybackSource("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=45s"),
    ).toEqual({
      kind: "embed",
      src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=45",
      platform: "YouTube",
    });

    expect(resolveVideoPlaybackSource("https://youtu.be/dQw4w9WgXcQ")).toEqual({
      kind: "embed",
      src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      platform: "YouTube",
    });

    expect(
      resolveVideoPlaybackSource("https://www.youtube.com/shorts/abcDEF12345"),
    ).toEqual({
      kind: "embed",
      src: "https://www.youtube-nocookie.com/embed/abcDEF12345",
      platform: "YouTube",
    });
  });

  it("resolves Vimeo, Dailymotion, Google Drive, Instagram Reels, and direct MP4/uploads", () => {
    expect(resolveVideoPlaybackSource("https://vimeo.com/76979871")).toEqual({
      kind: "embed",
      src: "https://player.vimeo.com/video/76979871",
      platform: "Vimeo",
    });

    expect(
      resolveVideoPlaybackSource("https://www.dailymotion.com/video/x8abc12"),
    ).toEqual({
      kind: "embed",
      src: "https://www.dailymotion.com/embed/video/x8abc12",
      platform: "Dailymotion",
    });

    expect(
      resolveVideoPlaybackSource("https://drive.google.com/file/d/1AbCdEfGhIjK_987654/view"),
    ).toEqual({
      kind: "embed",
      src: "https://drive.google.com/file/d/1AbCdEfGhIjK_987654/preview",
      platform: "Google Drive",
    });

    expect(
      resolveVideoPlaybackSource("https://www.instagram.com/reel/CxYz123AbC/"),
    ).toEqual({
      kind: "embed",
      src: "https://www.instagram.com/reel/CxYz123AbC/embed",
      platform: "Instagram",
    });

    expect(resolveVideoPlaybackSource("/uploads/staff/clip.mp4")).toEqual({
      kind: "direct",
      src: "/uploads/staff/clip.mp4",
      platform: "TrendingLines Video",
    });

    expect(resolveVideoPlaybackSource("https://cdn.example.com/news/clip.webm")).toEqual({
      kind: "direct",
      src: "https://cdn.example.com/news/clip.webm",
      platform: "Direct Video",
    });
  });

  it("falls back to external card for unknown HTTPS video pages and blocks javascript URLs", () => {
    expect(resolveVideoPlaybackSource("https://video.example.org/watch/live-brief")).toEqual({
      kind: "external",
      src: "https://video.example.org/watch/live-brief",
      platform: "VIDEO",
    });

    expect(resolveVideoPlaybackSource("javascript:alert(1)")).toBeNull();
  });
});
