"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  BlockButton,
  InitialsAvatar,
  focusRing,
} from "@/components/ui/app-dashboard-shell-utils/app-block-kit";
import { useAdminConsole } from "@/components/admin/AdminConsoleContext";
import { apiClient } from "@/lib/api-client";
import { READER_ACCOUNTS, type ReaderAccountFixture } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const READER_STATUS_STYLE: Record<
  ReaderAccountFixture["status"],
  { label: string; ink: string; soft: string }
> = {
  ACTIVE: {
    label: "Active",
    ink: "var(--blk-success)",
    soft: "var(--blk-success-soft)",
  },
  PENDING_VERIFICATION: {
    label: "Pending",
    ink: "var(--blk-warning)",
    soft: "var(--blk-warning-soft)",
  },
  SUSPENDED: {
    label: "Suspended",
    ink: "var(--blk-warning)",
    soft: "var(--blk-warning-soft)",
  },
  BANNED: {
    label: "Banned",
    ink: "var(--blk-error)",
    soft: "var(--blk-error-soft)",
  },
  DELETED: {
    label: "Deleted",
    ink: "var(--bjork-text-muted)",
    soft: "var(--bjork-surface-active)",
  },
};

export default function AdminReadersPage() {
  const { isAuthenticated } = useAuth();
  const { searchQuery, setSearchQuery, notify, registerExport } =
    useAdminConsole();

  const [readers, setReaders] =
    React.useState<ReaderAccountFixture[]>(READER_ACCOUNTS);
  const [statusFilter, setStatusFilter] = React.useState<
    "ALL" | ReaderAccountFixture["status"]
  >("ALL");

  React.useEffect(() => {
    if (!isAuthenticated) return;
    apiClient.admin
      .listReaders(searchQuery || undefined)
      .then((res) => {
        if (res.data.length > 0) {
          setReaders(
            res.data.map((r) => ({
              id: r.id,
              name: r.name,
              email: r.email,
              provider: "EMAIL" as const,
              status: r.status as ReaderAccountFixture["status"],
              subscriptionsCount: 0,
              reportsCount: 0,
              joinedAt: new Date(r.createdAt).toLocaleDateString(),
            })),
          );
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated, searchQuery]);

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return readers.filter(
      (r) =>
        (statusFilter === "ALL" || r.status === statusFilter) &&
        (!q ||
          r.name.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q)),
    );
  }, [readers, searchQuery, statusFilter]);

  const counts = React.useMemo(() => {
    const c: Record<string, number> = { ALL: readers.length };
    for (const r of readers) c[r.status] = (c[r.status] ?? 0) + 1;
    return c;
  }, [readers]);

  React.useEffect(() => {
    registerExport(() => {
      const csv = [
        ["Name", "Email", "Provider", "Subscriptions", "Reports", "Status"].join(
          ",",
        ),
        ...filtered.map((r) =>
          [
            `"${r.name}"`,
            r.email,
            r.provider,
            r.subscriptionsCount,
            r.reportsCount,
            r.status,
          ].join(","),
        ),
      ].join("\n");
      try {
        const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = "trendinglines-readers.csv";
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        /* ignore blocked download */
      }
      notify(`Exported ${filtered.length} reader accounts`);
    });
    return () => registerExport(null);
  }, [filtered, notify, registerExport]);

  const updateStatus = (id: string, status: ReaderAccountFixture["status"]) => {
    const target = readers.find((r) => r.id === id);
    setReaders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status } : r)),
    );
    if (isAuthenticated && !id.startsWith("rdr-")) {
      if (status === "BANNED") {
        void apiClient.admin
          .banReader(id, "Banned by Super Admin from Console")
          .catch(() => undefined);
      } else if (status === "SUSPENDED") {
        void apiClient.admin
          .updateReaderStatus(id, {
            status: "SUSPENDED",
            reason: "Suspended by Super Admin from Console",
          })
          .catch(() => undefined);
      } else if (status === "ACTIVE") {
        void apiClient.admin.restoreReader(id).catch(() => undefined);
      }
    }
    notify(`${target?.name ?? "Reader"} updated to ${status}`);
  };

  return (
    <>
      <div className="min-w-0">
        <h1 className="font-bjork-display text-[24px] font-bold italic leading-none tracking-[-0.02em] @3xl:text-[28px]">
          Reader Accounts
        </h1>
        <p className="mt-2 text-[13px] text-[color:var(--bjork-text-muted)]">
          Manage temporary suspensions, permanent bans with protected email hashes,
          and account restorations.
        </p>
      </div>

      <section
        aria-label="Reader governance table"
        className="min-w-0 rounded-[16px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] shadow-[var(--bjork-shadow-surface)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-4">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[13.5px] font-semibold">Registered Readers</h2>
            <span className="font-mono text-[11.5px] tabular-nums text-[color:var(--bjork-text-soft)]">
              {filtered.length}
            </span>
          </div>

          <div
            className="hide-scrollbar -mx-1 flex max-w-full items-center gap-1 overflow-x-auto px-1"
            role="group"
            aria-label="Filter readers by status"
          >
            {(["ALL", "ACTIVE", "SUSPENDED", "BANNED"] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={statusFilter === s}
                onClick={() => setStatusFilter(s)}
                className={cn(
                  "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[12px] transition-colors duration-150",
                  statusFilter === s
                    ? "border-[color:var(--bjork-border-strong)] bg-[var(--bjork-surface-active)] text-[color:var(--bjork-text)]"
                    : "border-transparent text-[color:var(--bjork-text-muted)] hover:bg-[var(--bjork-surface-hover)] hover:text-[color:var(--bjork-text)]",
                  focusRing,
                )}
              >
                {s !== "ALL" && (
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full"
                    style={{ background: READER_STATUS_STYLE[s].ink }}
                  />
                )}
                {s === "ALL" ? "All" : READER_STATUS_STYLE[s].label}
                <span className="font-mono text-[11px] tabular-nums text-[color:var(--bjork-text-soft)]">
                  {counts[s] ?? 0}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="px-4 pb-3 @2xl/main:hidden">
          <label className="relative flex items-center">
            <span className="sr-only">Search readers</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 size-[15px] text-[color:var(--bjork-text-soft)]"
            />
            <input
              data-mobile-search
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reader by name or email..."
              className="h-9 w-full rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] pl-8 pr-3 text-[13px] outline-none placeholder:text-[color:var(--bjork-text-soft)] focus-visible:border-[color:var(--bjork-accent)]"
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-[13px]">
            <thead>
              <tr className="border-y border-[color:var(--bjork-border)] bg-[var(--bjork-panel)] text-left text-[11px] uppercase tracking-[0.06em] text-[color:var(--bjork-text-soft)]">
                <th className="px-4 py-2.5 font-medium">Reader</th>
                <th className="px-3 py-2.5 font-medium">Auth Provider</th>
                <th className="px-3 py-2.5 font-medium">Activity</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 text-right font-medium">
                  Enforcement
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((rdr) => (
                <tr
                  key={rdr.id}
                  className="border-b border-[color:var(--bjork-border)] transition-colors duration-100 last:border-b-0 hover:bg-[var(--bjork-surface-hover)]"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <InitialsAvatar name={rdr.name} size={28} />
                      <div className="min-w-0">
                        <p className="font-medium leading-tight">{rdr.name}</p>
                        <p className="text-[11.5px] text-[color:var(--bjork-text-muted)]">
                          {rdr.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span className="rounded-[6px] bg-[var(--bjork-surface-active)] px-2 py-0.5 font-mono text-[11px] text-[color:var(--bjork-text-medium)]">
                      {rdr.provider}
                    </span>
                  </td>
                  <td className="px-3 py-3 font-mono text-[12px] text-[color:var(--bjork-text-muted)]">
                    {rdr.subscriptionsCount} subs · {rdr.reportsCount} reports
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2 py-[3px] text-[11.5px] font-medium"
                      style={{
                        background: READER_STATUS_STYLE[rdr.status].soft,
                        color: READER_STATUS_STYLE[rdr.status].ink,
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full"
                        style={{ background: READER_STATUS_STYLE[rdr.status].ink }}
                      />
                      {READER_STATUS_STYLE[rdr.status].label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      {rdr.status !== "ACTIVE" ? (
                        <BlockButton
                          size="sm"
                          variant="secondary"
                          onClick={() => updateStatus(rdr.id, "ACTIVE")}
                        >
                          Restore
                        </BlockButton>
                      ) : (
                        <>
                          <BlockButton
                            size="sm"
                            variant="secondary"
                            onClick={() => updateStatus(rdr.id, "SUSPENDED")}
                          >
                            Suspend
                          </BlockButton>
                          <BlockButton
                            size="sm"
                            variant="destructive"
                            onClick={() => updateStatus(rdr.id, "BANNED")}
                          >
                            Permanent Ban
                          </BlockButton>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-[13px] text-[color:var(--bjork-text-muted)]"
                  >
                    No reader accounts match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
