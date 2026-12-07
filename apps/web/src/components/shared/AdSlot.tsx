"use client";

import * as React from "react";
import type { AdPlacementSlot } from "@trendinglines/shared-types";
import { ExternalLink } from "lucide-react";
import { apiClient, type ActiveAdPlacement } from "@/lib/api-client";
import { cn } from "@/lib/utils";

interface AdSlotProps {
  slot: AdPlacementSlot;
  title?: string;
  advertiser?: string;
  className?: string;
}

/**
 * Clearly distinguishable advertisement placement component.
 * Fetches live active placements from /ads/placements/:slot and falls back
 * gracefully to clean editorial sponsor reserves when offline or empty.
 */
export function AdSlot({
  slot,
  title = "CloudScale Sovereign Compute — Deploy Verified Regional Clusters",
  advertiser = "CloudScale Systems",
  className,
}: AdSlotProps) {
  const [liveAd, setLiveAd] = React.useState<ActiveAdPlacement | null>(null);
  const impressionTracked = React.useRef<string | null>(null);

  React.useEffect(() => {
    let active = true;
    apiClient.ads
      .getPlacement(slot)
      .then((ad) => {
        if (!active || !ad) return;
        setLiveAd(ad);
        if (impressionTracked.current !== ad.id) {
          impressionTracked.current = ad.id;
          void apiClient.ads.recordEvent(ad.id, "IMPRESSION").catch(() => undefined);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [slot]);

  const resolvedTitle = liveAd?.title ?? title;
  const resolvedAdvertiser =
    liveAd?.campaign?.advertiser?.name ?? advertiser;
  const destinationHref = liveAd?.destinationUrl ?? "#ad-preview";

  const handleClick = () => {
    if (liveAd) {
      void apiClient.ads.recordEvent(liveAd.id, "CLICK").catch(() => undefined);
    }
  };

  const isBanner =
    slot === "HOME_TOP_BANNER" ||
    slot === "CATEGORY_BANNER" ||
    slot === "FOOTER_BANNER";

  if (isBanner) {
    return (
      <aside
        aria-label="Sponsored advertisement"
        data-ad-slot={slot}
        className={cn(
          "mx-auto flex min-h-[90px] w-full max-w-[728px] flex-col justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-5 py-3 sm:flex-row sm:items-center",
          className,
        )}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[10px] font-bold tracking-widest text-[var(--text-muted)] uppercase">
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-800 dark:text-amber-300">
              Advertisement
            </span>
            <span>{resolvedAdvertiser}</span>
          </div>
          <p className="mt-1 truncate text-sm font-semibold text-[var(--text-primary)]">
            {resolvedTitle}
          </p>
        </div>
        <a
          href={destinationHref}
          target={liveAd ? "_blank" : undefined}
          rel={liveAd ? "noopener noreferrer sponsored" : undefined}
          onClick={handleClick}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--bg-canvas)]"
        >
          Learn more <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Sponsored advertisement"
      data-ad-slot={slot}
      className={cn(
        "flex min-h-[250px] flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-5",
        className,
      )}
    >
      <div>
        <div className="flex items-center justify-between text-[10px] font-bold tracking-widest text-[var(--text-muted)] uppercase">
          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-800 dark:text-amber-300">
            Sponsored
          </span>
          <span>{slot.replaceAll("_", " ")}</span>
        </div>
        <div className="mt-4 rounded-lg bg-gradient-to-br from-[#0b192c] to-[#175a67] p-4 text-white">
          <p className="text-[11px] font-medium text-white/75">{resolvedAdvertiser}</p>
          <p className="mt-1 text-base font-bold leading-snug">{resolvedTitle}</p>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <span>Partner Placement</span>
        <a
          href={destinationHref}
          target={liveAd ? "_blank" : undefined}
          rel={liveAd ? "noopener noreferrer sponsored" : undefined}
          onClick={handleClick}
          className="inline-flex items-center gap-1 font-semibold text-[var(--brand-primary)] hover:underline"
        >
          Visit partner <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>
    </aside>
  );
}
