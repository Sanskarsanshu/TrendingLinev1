import type { AdPlacementSlot } from "@trendinglines/shared-types";
import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

interface AdSlotProps {
  slot: AdPlacementSlot;
  title?: string;
  advertiser?: string;
  className?: string;
}

/**
 * Clearly distinguishable advertisement placement component.
 * Reserves layout dimensions to prevent CLS and never disguises ads as news.
 */
export function AdSlot({
  slot,
  title = "CloudScale Sovereign Compute — Deploy Verified Regional Clusters",
  advertiser = "CloudScale Systems",
  className,
}: AdSlotProps) {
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
            <span>{advertiser}</span>
          </div>
          <p className="mt-1 truncate text-sm font-semibold text-[var(--text-primary)]">
            {title}
          </p>
        </div>
        <a
          href="#ad-preview"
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
          <p className="text-[11px] font-medium text-white/75">{advertiser}</p>
          <p className="mt-1 text-base font-bold leading-snug">{title}</p>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <span>Partner Placement</span>
        <a
          href="#ad-preview"
          className="inline-flex items-center gap-1 font-semibold text-[var(--brand-primary)] hover:underline"
        >
          Visit partner <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>
    </aside>
  );
}
