"use client";

import * as React from "react";
import { Megaphone } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { apiClient } from "@/lib/api-client";
import { AD_CAMPAIGNS, type AdCampaignFixture } from "@/lib/mock-data";

export default function AdminAdvertisementsPage() {
  const { isAuthenticated } = useAuth();
  const [campaigns, setCampaigns] =
    React.useState<AdCampaignFixture[]>(AD_CAMPAIGNS);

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
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-center gap-3">
        <Megaphone className="h-6 w-6 text-[var(--brand-primary)]" aria-hidden="true" />
        <div>
          <h1 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
            Advertisement &amp; Placement Manager
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Manage direct advertiser campaigns and named placements (`HOME_TOP_BANNER`, `HOME_SIDEBAR`, `ARTICLE_INLINE_1`, `SPONSORED_ARTICLE`). All ads remain visibly labeled.
          </p>
        </div>
      </div>

      <div
        id="placements"
        className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      >
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
            <tr>
              <th className="px-5 py-3.5">Campaign &amp; Advertiser</th>
              <th className="px-4 py-3.5">Placement Slot</th>
              <th className="px-4 py-3.5">Impressions / Clicks</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-5 py-3.5 text-right">Control</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {campaigns.map((camp) => {
              const ctr = ((camp.clicks / Math.max(1, camp.impressions)) * 100).toFixed(2);
              return (
                <tr key={camp.id}>
                  <td className="px-5 py-4">
                    <p className="font-bold text-[var(--text-primary)]">
                      {camp.title}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {camp.advertiser} · {camp.startsAt} → {camp.endsAt}
                    </p>
                  </td>
                  <td className="px-4 py-4">
                    <span className="rounded-md bg-[var(--bg-surface-muted)] px-2.5 py-1 font-mono text-xs">
                      {camp.placement}
                    </span>
                  </td>
                  <td className="px-4 py-4 font-mono text-xs text-[var(--text-secondary)]">
                    {camp.impressions.toLocaleString()} imp ·{" "}
                    {camp.clicks.toLocaleString()} clicks ({ctr}% CTR)
                  </td>
                  <td className="px-4 py-4">
                    <Badge tone={camp.status === "ACTIVE" ? "success" : "warning"}>
                      {camp.status}
                    </Badge>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleStatus(camp.id)}
                    >
                      {camp.status === "ACTIVE" ? "Pause" : "Activate"}
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
