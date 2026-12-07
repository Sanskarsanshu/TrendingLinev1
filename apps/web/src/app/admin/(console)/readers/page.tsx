"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { apiClient } from "@/lib/api-client";
import { READER_ACCOUNTS, type ReaderAccountFixture } from "@/lib/mock-data";

export default function AdminReadersPage() {
  const { isAuthenticated } = useAuth();
  const [readers, setReaders] =
    React.useState<ReaderAccountFixture[]>(READER_ACCOUNTS);
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    if (!isAuthenticated) return;
    apiClient.admin
      .listReaders(search || undefined)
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
  }, [isAuthenticated, search]);

  const filtered = readers.filter(
    (r) =>
      !search.trim() ||
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.email.toLowerCase().includes(search.toLowerCase()),
  );

  const updateStatus = (id: string, status: ReaderAccountFixture["status"]) => {
    setReaders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status } : r)),
    );
    if (!isAuthenticated || id.startsWith("rdr-")) return;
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
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
          Reader Account Governance
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Distinguish temporary suspension, permanent ban (retaining protected email hash to prevent re-registration bypass), and privacy deletion.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search reader by name or email..."
          className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-9 pr-3 text-sm"
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
            <tr>
              <th className="px-5 py-3.5">Reader</th>
              <th className="px-4 py-3.5">Auth Provider</th>
              <th className="px-4 py-3.5">Subscriptions / Reports</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-5 py-3.5 text-right">Enforcement</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {filtered.map((rdr) => (
              <tr key={rdr.id}>
                <td className="px-5 py-4">
                  <p className="font-bold text-[var(--text-primary)]">{rdr.name}</p>
                  <p className="text-xs text-[var(--text-muted)]">{rdr.email}</p>
                </td>
                <td className="px-4 py-4">
                  <Badge tone="neutral">{rdr.provider}</Badge>
                </td>
                <td className="px-4 py-4 text-xs text-[var(--text-secondary)]">
                  {rdr.subscriptionsCount} subs · {rdr.reportsCount} reports
                </td>
                <td className="px-4 py-4">
                  <Badge
                    tone={
                      rdr.status === "ACTIVE"
                        ? "success"
                        : rdr.status === "SUSPENDED"
                          ? "warning"
                          : "danger"
                    }
                  >
                    {rdr.status}
                  </Badge>
                </td>
                <td className="px-5 py-4 text-right">
                  <div className="inline-flex flex-wrap justify-end gap-2">
                    {rdr.status !== "ACTIVE" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateStatus(rdr.id, "ACTIVE")}
                      >
                        Restore
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateStatus(rdr.id, "SUSPENDED")}
                        >
                          Suspend
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => updateStatus(rdr.id, "BANNED")}
                        >
                          Permanent Ban
                        </Button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
