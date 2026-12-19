"use client";

import * as React from "react";
import { ExternalLink, Film, Play } from "lucide-react";
import type { ArticleVideoItem } from "@/lib/mock-data";

export interface ResolvedVideoSource {
  kind: "embed" | "direct" | "external";
  src: string;
  platform: string;
}

function parseYoutubeStartSeconds(raw: string | null): number | null {
  if (!raw) return null;
  if (/^\d+$/.test(raw)) return Number(raw);
  const match = raw.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/i);
  if (!match) return null;
  const h = Number(match[1] ?? 0);
  const m = Number(match[2] ?? 0);
  const s = Number(match[3] ?? 0);
  const total = h * 3600 + m * 60 + s;
  return total > 0 ? total : null;
}

export function resolveVideoPlaybackSource(
  rawUrl: string,
  mimeType?: string,
): ResolvedVideoSource | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (
    trimmed.startsWith("/uploads/") ||
    trimmed.startsWith("/assets/") ||
    trimmed.startsWith("blob:") ||
    mimeType?.startsWith("video/")
  ) {
    return { kind: "direct", src: trimmed, platform: "TrendingLines Video" };
  }

  let u: URL;
  try {
    u = new URL(trimmed);
  } catch {
    return null;
  }

  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^www\./, "").toLowerCase();

  // YouTube (watch, shorts, live, embed, youtu.be)
  if (
    host === "youtu.be" ||
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "youtube-nocookie.com"
  ) {
    let id: string | undefined;
    if (host === "youtu.be") {
      id = u.pathname.replace(/^\/+/, "").split("/")[0];
    } else if (
      u.pathname.startsWith("/embed/") ||
      u.pathname.startsWith("/shorts/") ||
      u.pathname.startsWith("/live/")
    ) {
      id = u.pathname.split("/").filter(Boolean)[1];
    } else {
      id = u.searchParams.get("v") ?? undefined;
    }

    if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
      const startSec = parseYoutubeStartSeconds(
        u.searchParams.get("t") ?? u.searchParams.get("start"),
      );
      const query = startSec ? `?start=${startSec}&rel=0` : "?rel=0";
      return {
        kind: "embed",
        src: `https://www.youtube.com/embed/${id}${query}`,
        platform: "YouTube",
      };
    }
  }

  // Vimeo
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const parts = u.pathname.split("/").filter(Boolean);
    const id = parts[parts.length - 1];
    if (id && /^\d{4,15}$/.test(id)) {
      return {
        kind: "embed",
        src: `https://player.vimeo.com/video/${id}`,
        platform: "Vimeo",
      };
    }
  }

  // Dailymotion
  if (host === "dailymotion.com" || host === "dai.ly") {
    let id: string | undefined;
    if (host === "dai.ly") {
      id = u.pathname.replace(/^\/+/, "").split("/")[0];
    } else if (u.pathname.includes("/video/")) {
      id = u.pathname.split("/video/")[1]?.split("_")[0]?.split("/")[0];
    }
    if (id && /^[a-zA-Z0-9]{4,20}$/.test(id)) {
      return {
        kind: "embed",
        src: `https://www.dailymotion.com/embed/video/${id}`,
        platform: "Dailymotion",
      };
    }
  }

  // Google Drive preview
  if (host === "drive.google.com" && u.pathname.includes("/file/d/")) {
    const id = u.pathname.split("/file/d/")[1]?.split("/")[0];
    if (id && /^[a-zA-Z0-9_-]{10,80}$/.test(id)) {
      return {
        kind: "embed",
        src: `https://drive.google.com/file/d/${id}/preview`,
        platform: "Google Drive",
      };
    }
  }

  // Streamable
  if (host === "streamable.com") {
    const id = u.pathname.replace(/^\/+(?:e\/)?/, "").split("/")[0];
    if (id && /^[a-zA-Z0-9]{4,20}$/.test(id)) {
      return {
        kind: "embed",
        src: `https://streamable.com/e/${id}`,
        platform: "Streamable",
      };
    }
  }

  // Instagram Reel / Post
  if (host === "instagram.com") {
    const parts = u.pathname.split("/").filter(Boolean);
    if ((parts[0] === "reel" || parts[0] === "p" || parts[0] === "tv") && parts[1]) {
      const id = parts[1];
      if (/^[a-zA-Z0-9_-]{5,30}$/.test(id)) {
        return {
          kind: "embed",
          src: `https://www.instagram.com/${parts[0]}/${id}/embed`,
          platform: "Instagram",
        };
      }
    }
  }

  // Facebook video / watch
  if (host === "facebook.com" || host === "fb.watch" || host === "m.facebook.com") {
    return {
      kind: "embed",
      src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(trimmed)}&show_text=false`,
      platform: "Facebook",
    };
  }

  // Direct video files (.mp4, .webm, .mov, .m4v, .ogg)
  if (/\.(mp4|webm|mov|m4v|ogg|ogv)(?:$|\?)/i.test(u.pathname)) {
    return { kind: "direct", src: trimmed, platform: "Direct Video" };
  }

  // Any other external HTTP/HTTPS video page
  return {
    kind: "external",
    src: trimmed,
    platform: host.replace(/\..+$/, "").toUpperCase() || "External Video",
  };
}

export function ArticleVideoPlayer({
  video,
  compact = false,
  noMargin = false,
  posterUrl,
}: {
  video: ArticleVideoItem;
  compact?: boolean;
  noMargin?: boolean;
  posterUrl?: string;
}) {
  const source = React.useMemo(
    () => resolveVideoPlaybackSource(video.url, video.mimeType),
    [video.url, video.mimeType],
  );

  if (!source) {
    return null;
  }

  return (
    <figure
      className={`not-prose overflow-hidden rounded-md border border-[var(--border-subtle,var(--cb-line))] bg-black/95 ${
        compact || noMargin ? "" : "my-7"
      }`}
    >
      <div className="relative aspect-video w-full bg-black">
        {source.kind === "embed" ? (
          <iframe
            src={source.src}
            title={video.title || video.caption || `${source.platform} video`}
            className="h-full w-full border-0"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        ) : source.kind === "direct" ? (
          <video
            src={source.src}
            poster={posterUrl}
            controls
            playsInline
            preload="metadata"
            className="h-full w-full object-contain"
          >
            Your browser does not support embedded HTML5 video playback.
          </video>
        ) : (
          <div className="relative flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
            {posterUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={posterUrl}
                alt={video.caption || "Video poster"}
                className="absolute inset-0 h-full w-full object-cover opacity-35"
              />
            )}
            <div className="relative z-10 flex flex-col items-center gap-3">
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#c81e2b] text-white shadow-lg">
                <Play className="h-6 w-6 fill-current" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-white/80">
                  {source.platform} Video Link
                </p>
                <p className="mt-1 max-w-md text-sm font-semibold text-white">
                  {video.title || video.caption}
                </p>
              </div>
              <a
                href={source.src}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-white px-4 py-2 text-xs font-bold text-[#0b192c] hover:bg-white/90"
              >
                Watch on {source.platform}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        )}
      </div>

      {(video.title || video.caption || video.credit) && (
        <figcaption className="flex flex-col gap-0.5 bg-[var(--bg-surface,var(--cb-well))] px-4 py-2.5 text-xs text-[var(--text-secondary,var(--cb-muted))] sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-2 font-medium text-[var(--text-primary,var(--cb-text))]">
            <Film className="h-3.5 w-3.5 shrink-0 text-[#c81e2b]" aria-hidden="true" />
            <span>
              {video.title ? <strong className="mr-1.5">{video.title}:</strong> : null}
              {video.caption}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2 text-[11px] text-[var(--text-muted,var(--cb-faint))]">
            <span>{video.credit || source.platform}</span>
            {source.kind === "embed" && (
              <a
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#c81e2b] hover:underline"
              >
                Open source
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </span>
        </figcaption>
      )}
    </figure>
  );
}
