"use client";

import * as React from "react";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  BlockButton,
  focusRing,
} from "@/components/ui/app-dashboard-shell-utils/app-block-kit";
import { useAdminConsole } from "@/components/admin/AdminConsoleContext";
import { apiClient } from "@/lib/api-client";
import { AD_CAMPAIGNS, type AdCampaignFixture } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export default function AdminAdvertisementsPage() {
  const { isAuthenticated } = useAuth();
  const { searchQuery, notify, registerExport } = useAdminConsole();

  const [campaigns, setCampaigns] =
    React.useState<AdCampaignFixture[]>(AD_CAMPAIGNS);
  const [statusFilter, setStatusFilter] = React.useState<
    "ALL" | "ACTIVE" | "PAUSED"
  >("ALL");

  React.useEffect(() => {
    if (!isAuthenticated) return;
    apiClient.admin
      .listAdvertisements()
      .then((ads) => {
        if (ads.length > 0) {
          setCampaigns(
            ads.map((ad) => ({
              id: ad.id,
              title: ad.title,
              advertiser: ad.campaign.advertiser.name,
              placement: ad.placement,
              startsAt: new Date(ad.campaign.startsAt).toLocaleDateString(),
              endsAt: new Date(ad.campaign.endsAt).toLocaleDateString(),
              impressions: ad._count.events,
              clicks: 0,
              priority: ad.priority,
              status: ad.isActive ? "ACTIVE" : "PAUSED",
            })),
          );
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated]);

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return campaigns.filter(
      (c) =>
        (statusFilter === "ALL" || c.status === statusFilter) &&
        (!q ||
          c.title.toLowerCase().includes(q) ||
          c.advertiser.toLowerCase().includes(q) ||
          c.placement.toLowerCase().includes(q)),
    );
  }, [campaigns, searchQuery, statusFilter]);

  const summary = React.useMemo(() => {
    const active = campaigns.filter((c) => c.status === "ACTIVE").length;
    const impressions = campaigns.reduce((s, c) => s + c.impressions, 0);
    const clicks = campaigns.reduce((s, c) => s + c.clicks, 0);
    const ctr = ((clicks / Math.max(1, impressions)) * 100).toFixed(2);
    return { active, impressions, clicks, ctr };
  }, [campaigns]);

  React.useEffect(() => {
    registerExport(() => {
      const csv = [
        [
          "Campaign",
          "Advertiser",
          "Placement",
          "Impressions",
          "Clicks",
          "Status",
        ].join(","),
        ...filtered.map((c) =>
          [
            `"${c.title}"`,
            `"${c.advertiser}"`,
            c.placement,
            c.impressions,
            c.clicks,
            c.status,
          ].join(","),
        ),
      ].join("\n");
      try {
        const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = "trendinglines-advertisements.csv";
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        /* ignore blocked download */
      }
      notify(`Exported ${filtered.length} ad campaigns`);
    });
    return () => registerExport(null);
  }, [filtered, notify, registerExport]);

  const toggleStatus = (id: string) => {
    const target = campaigns.find((c) => c.id === id);
    const nextActive = target ? target.status !== "ACTIVE" : true;
    setCampaigns((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, status: nextActive ? "ACTIVE" : "PAUSED" }
          : c,
      ),
    );
    if (isAuthenticated && !id.startsWith("ad-")) {
      void apiClient.admin
        .updateAdvertisement(id, { isActive: nextActive })
        .catch(() => undefined);
    }
    notify(
      `${target?.title ?? "Campaign"} ${nextActive ? "activated" : "paused"}`,
    );
  };

  return (
    <>
      <div className="min-w-0">
        <h1 className="font-bjork-display text-[24px] font-bold italic leading-none tracking-[-0.02em] @3xl:text-[28px]">
          Advertisements
        </h1>
        <p className="mt-2 text-[13px] text-[color:var(--bjork-text-muted)]">
          Manage direct advertiser campaigns across labeled slots
          (`HOME_TOP_BANNER`, `HOME_SIDEBAR`, `ARTICLE_INLINE_1`,
          `SPONSORED_ARTICLE`).
        </p>
      </div>

      {/* Bjork Compact Summary Metrics */}
      <section className="grid grid-cols-2 gap-2.5 @3xl/main:gap-3 @5xl/main:grid-cols-4">
        {[
          { label: "Active campaigns", val: String(summary.active) },
          {
            label: "Total impressions",
            val: summary.impressions.toLocaleString("en-US"),
          },
          {
            label: "Total clicks",
            val: summary.clicks.toLocaleString("en-US"),
          },
          { label: "Blended CTR", val: `${summary.ctr}%` },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] p-4 shadow-[var(--bjork-shadow-surface)]"
          >
            <p className="text-[12.5px] font-medium text-[color:var(--bjork-text-muted)]">
              {item.label}
            </p>
            <p className="mt-2.5 text-[24px] font-semibold leading-none tracking-[-0.03em] tabular-nums">
              {item.val}
            </p>
          </div>
        ))}
      </section>

      <section
        id="placements"
        className="min-w-0 rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] shadow-[var(--bjork-shadow-surface)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-4">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[13.5px] font-semibold">Placement Inventory</h2>
            <span className="font-mono text-[11.5px] tabular-nums text-[color:var(--bjork-text-soft)]">
              {filtered.length}
            </span>
          </div>

          <div
            className="flex items-center gap-1"
            role="group"
            aria-label="Filter campaigns by status"
          >
            {(["ALL", "ACTIVE", "PAUSED"] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={statusFilter === s}
                onClick={() => setStatusFilter(s)}
                className={cn(
                  "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[12px] transition-colors duration-150",
                  statusFilter === s
                    ? "border-[color:var(--bjork-border-strong)] bg-[var(--bjork-surface-active)] text-[color:var(--bjork-text)]"
                    : "border-transparent text-[color:var(--bjork-text-muted)] hover:bg-[var(--bjork-surface-hover)] hover:text-[color:var(--bjork-text)]",
                  focusRing,
                )}
              >
                {s === "ALL" ? "All" : s === "ACTIVE" ? "Active" : "Paused"}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-[13px]">
            <thead>
              <tr className="border-y border-[color:var(--bjork-border)] bg-[var(--bjork-panel)] text-left text-[11px] uppercase tracking-[0.06em] text-[color:var(--bjork-text-soft)]">
                <th className="px-4 py-2.5 font-medium">
                  Campaign &amp; Advertiser
                </th>
                <th className="px-3 py-2.5 font-medium">Placement Slot</th>
                <th className="px-3 py-2.5 font-medium">
                  Impressions / Clicks
                </th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 text-right font-medium">Control</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((camp) => {
                const ctr = (
                  (camp.clicks / Math.max(1, camp.impressions)) *
                  100
                ).toFixed(2);
                const isActive = camp.status === "ACTIVE";
                return (
                  <tr
                    key={camp.id}
                    className="border-b border-[color:var(--bjork-border)] transition-colors duration-100 last:border-b-0 hover:bg-[var(--bjork-surface-hover)]"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium leading-tight">{camp.title}</p>
                      <p className="text-[11.5px] text-[color:var(--bjork-text-muted)]">
                        {camp.advertiser} · {camp.startsAt} → {camp.endsAt}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-[6px] bg-[var(--bjork-surface-active)] px-2 py-0.5 font-mono text-[11px] text-[color:var(--bjork-text-medium)]">
                        {camp.placement}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono text-[12px] tabular-nums text-[color:var(--bjork-text-muted)]">
                      {camp.impressions.toLocaleString("en-US")} imp ·{" "}
                      {camp.clicks.toLocaleString("en-US")} clicks ({ctr}% CTR)
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2 py-[3px] text-[11.5px] font-medium"
                        style={{
                          background: isActive
                            ? "var(--blk-success-soft)"
                            : "var(--blk-warning-soft)",
                          color: isActive
                            ? "var(--blk-success)"
                            : "var(--blk-warning)",
                        }}
                      >
                        <span
                          aria-hidden="true"
                          className="size-1.5 rounded-full"
                          style={{
                            background: isActive
                              ? "var(--blk-success)"
                              : "var(--blk-warning)",
                          }}
                        />
                        {isActive ? "Active" : "Paused"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <BlockButton
                        size="sm"
                        variant={isActive ? "secondary" : "primary"}
                        onClick={() => toggleStatus(camp.id)}
                      >
                        {isActive ? "Pause" : "Activate"}
                      </BlockButton>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
