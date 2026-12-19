"use client";

import * as React from "react";
import { Film } from "lucide-react";
import type { ArticleVideoItem } from "@/lib/mock-data";

function parseEmbedVideoUrl(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const host = u.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      const id = u.pathname.replace(/^\/+/, "").split("/")[0];
      return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)
        ? `https://www.youtube-nocookie.com/embed/${id}`
        : null;
    }

    if (host === "youtube.com" || host === "m.youtube.com") {
      if (u.pathname.startsWith("/embed/")) {
        const id = u.pathname.replace("/embed/", "").split("/")[0];
        return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)
          ? `https://www.youtube-nocookie.com/embed/${id}`
          : null;
      }
      if (u.pathname.startsWith("/shorts/")) {
        const id = u.pathname.replace("/shorts/", "").split("/")[0];
        return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)
          ? `https://www.youtube-nocookie.com/embed/${id}`
          : null;
      }
      const id = u.searchParams.get("v");
      return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)
        ? `https://www.youtube-nocookie.com/embed/${id}`
        : null;
    }

    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const parts = u.pathname.split("/").filter(Boolean);
      const id = parts[parts.length - 1];
      return id && /^\d{4,15}$/.test(id)
        ? `https://player.vimeo.com/video/${id}`
        : null;
    }
  } catch {
    return null;
  }
  return null;
}

function isSafeDirectVideoUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith("/uploads/") ||
    trimmed.startsWith("/assets/") ||
    trimmed.startsWith("blob:")
  ) {
    return true;
  }
  try {
    const u = new URL(trimmed);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function ArticleVideoPlayer({
  video,
  compact = false,
}: {
  video: ArticleVideoItem;
  compact?: boolean;
}) {
  const embedUrl = React.useMemo(() => parseEmbedVideoUrl(video.url), [video.url]);
  const directValid = React.useMemo(() => isSafeDirectVideoUrl(video.url), [video.url]);

  if (!embedUrl && !directValid) {
    return null;
  }

  return (
    <figure
      className={`not-prose overflow-hidden rounded-md border border-[var(--border-subtle,var(--cb-line))] bg-black/95 ${
        compact ? "" : "my-7"
      }`}
    >
      <div className="relative aspect-video w-full bg-black">
        {embedUrl ? (
          <iframe
            src={embedUrl}
            title={video.title || video.caption || "Article video dispatch"}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <video
            src={video.url}
            controls
            playsInline
            preload="metadata"
            className="h-full w-full object-contain"
          >
            Your browser does not support embedded HTML5 video playback.
          </video>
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
          {video.credit && (
            <span className="shrink-0 text-[11px] text-[var(--text-muted,var(--cb-faint))]">
              {video.credit}
            </span>
          )}
        </figcaption>
      )}
    </figure>
  );
}
