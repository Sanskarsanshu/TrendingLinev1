"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ExternalLink,
  Pin,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  apiClient,
  ApiClientError,
  type GovtAdminOverview,
  type GovtNoticeItem,
  type GovtRawDiscoveryItem,
  type GovtSourceItemDto,
  type GovtSyncRunItem,
} from "@/lib/api-client";

interface Props {
  mode: "admin" | "editor";
}

export function GovtJobsStaffConsole({ mode }: Props) {
  const { isAuthenticated } = useAuth();
  const [overview, setOverview] = React.useState<GovtAdminOverview | null>(null);
  const [notices, setNotices] = React.useState<GovtNoticeItem[]>([]);
  const [sources, setSources] = React.useState<GovtSourceItemDto[]>([]);
  const [runs, setRuns] = React.useState<GovtSyncRunItem[]>([]);
  const [rawItems, setRawItems] = React.useState<GovtRawDiscoveryItem[]>([]);
  const [activeTab, setActiveTab] = React.useState<
    "notices" | "sources" | "runs" | "raw" | "create"
  >("notices");
  const [syncingAll, setSyncingAll] = React.useState(false);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  // Manual Notice Form State
  const [title, setTitle] = React.useState("");
  const [noticeType, setNoticeType] = React.useState("JOB_NOTIFICATION");
  const [department, setDepartment] = React.useState("UPSC");
  const [organization, setOrganization] = React.useState("Union Public Service Commission");
  const [vacanciesText, setVacanciesText] = React.useState("");
  const [qualification, setQualification] = React.useState("");
  const [officialUrl, setOfficialUrl] = React.useState("");
  const [lastDate, setLastDate] = React.useState("");
  const [summary, setSummary] = React.useState("");

  // Add Source Form State (Admin only)
  const [srcKey, setSrcKey] = React.useState("");
  const [srcName, setSrcName] = React.useState("");
  const [srcUrl, setSrcUrl] = React.useState("");
  const [srcDomain, setSrcDomain] = React.useState("");
  const [srcOfficial, setSrcOfficial] = React.useState(true);

  const loadData = React.useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const [ov, listRes, srcs, syncRuns, raws] = await Promise.all([
        apiClient.adminGovtJobs.getOverview().catch(() => null),
        apiClient.govtJobs.list({ limit: 40 }).catch(() => ({ data: [] as GovtNoticeItem[] })),
        apiClient.adminGovtJobs.listSources().catch(() => []),
        apiClient.adminGovtJobs.listSyncRuns(20).catch(() => []),
        apiClient.adminGovtJobs.listRawItems(25).catch(() => []),
      ]);
      if (ov) setOverview(ov);
      setNotices(listRes.data);
      setSources(srcs);
      setRuns(syncRuns);
      setRawItems(raws);
    } catch {
      /* ignore transient */
    }
  }, [isAuthenticated]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSyncAll = async () => {
    setSyncingAll(true);
    setFeedback(null);
    try {
      const res = await apiClient.adminGovtJobs.triggerSync(true);
      const inserted = res.results.reduce((s, r) => s + r.inserted, 0);
      const updated = res.results.reduce((s, r) => s + r.updated, 0);
      const failed = res.results.filter((r) => r.status === "FAILED").length;
      setFeedback(
        `Sync complete across ${res.totalSources} sources: +${inserted} new, ${updated} revised, ${failed} failed.`,
      );
      await loadData();
    } catch (err) {
      setFeedback(
        err instanceof ApiClientError ? err.message : "Failed to trigger sync.",
      );
    } finally {
      setSyncingAll(false);
    }
  };

  const handleSingleSync = async (id: string) => {
    setFeedback(null);
    try {
      const res = await apiClient.adminGovtJobs.triggerSourceSync(id);
      setFeedback(
        `${res.sourceName}: ${res.status} (fetched ${res.fetched}, inserted ${res.inserted}, updated ${res.updated})`,
      );
      await loadData();
    } catch (err) {
      setFeedback(
        err instanceof ApiClientError ? err.message : "Source sync failed.",
      );
    }
  };

  const handleVerifyNotice = async (id: string) => {
    try {
      await apiClient.adminGovtJobs.verifyNotice(id, {
        verificationStatus: "OFFICIALLY_VERIFIED",
        notes: "Verified by editorial staff",
      });
      setFeedback("Notice marked as OFFICIALLY_VERIFIED.");
      await loadData();
    } catch {
      setFeedback("Could not verify notice.");
    }
  };

  const handlePinToggle = async (id: string) => {
    try {
      await apiClient.adminGovtJobs.togglePin(id);
      await loadData();
    } catch {
      setFeedback("Could not update pin state.");
    }
  };

  const handleRejectNotice = async (id: string) => {
    try {
      await apiClient.adminGovtJobs.rejectNotice(
        id,
        "Rejected during editorial verification review",
      );
      setFeedback("Notice rejected and hidden from public listings.");
      await loadData();
    } catch {
      setFeedback("Could not reject notice.");
    }
  };

  const handleCreateManualNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiClient.adminGovtJobs.createNotice({
        title,
        type: noticeType,
        department,
        organization,
        vacanciesText: vacanciesText || null,
        qualification: qualification || null,
        officialUrl: officialUrl || null,
        applyUrl: officialUrl || null,
        lastDate: lastDate ? new Date(`${lastDate}T18:00:00Z`).toISOString() : null,
        summary: summary || null,
        verificationStatus: officialUrl ? "OFFICIALLY_VERIFIED" : "PENDING_VERIFICATION",
      });
      setTitle("");
      setVacanciesText("");
      setQualification("");
      setOfficialUrl("");
      setLastDate("");
      setSummary("");
      setFeedback("Published official government notice & notified subscribers.");
      setActiveTab("notices");
      await loadData();
    } catch (err) {
      setFeedback(
        err instanceof ApiClientError ? err.message : "Could not publish notice.",
      );
    }
  };

  const handleCreateSource = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const origin = new URL(srcUrl).origin;
      await apiClient.adminGovtJobs.createSource({
        key: srcKey,
        name: srcName,
        sourceType: srcOfficial ? "OFFICIAL_GOVERNMENT" : "THIRD_PARTY_RSS",
        extractionMethod: "RSS",
        baseUrl: origin,
        feedUrl: srcUrl,
        allowedDomains: [srcDomain || new URL(srcUrl).hostname],
        isOfficialAuthority: srcOfficial,
        pollingIntervalMinutes: 30,
      });
      setSrcKey("");
      setSrcName("");
      setSrcUrl("");
      setSrcDomain("");
      setFeedback("Added configured source to registry.");
      await loadData();
    } catch (err) {
      setFeedback(
        err instanceof ApiClientError ? err.message : "Failed to add source.",
      );
    }
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {mode === "admin"
              ? "Government Jobs Intelligence & Source Manager"
              : "Government Jobs & Exam Results Verification"}
          </h1>
          <p className="text-xs opacity-75">
            Verify discovered vacancies, manage revisions, track portal health, and publish official notifications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/categories/government-jobs" target="_blank">
            <Button variant="outline" size="sm" iconRight={<ExternalLink />}>
              Open Public Hub
            </Button>
          </Link>
          {mode === "admin" && (
            <Button
              variant="crimson"
              size="sm"
              loading={syncingAll}
              iconLeft={<RefreshCw />}
              onClick={() => void handleSyncAll()}
            >
              Sync All Portals Now
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-medium">
          {feedback}
        </div>
      )}

      {/* KPI Cards */}
      {overview && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Total / Healthy Sources", val: `${overview.healthySources} / ${overview.totalSources}` },
            { label: "Failing Sources", val: overview.failedSources },
            { label: "Pending Verification", val: overview.pendingVerification },
            { label: "Officially Verified", val: overview.verifiedNotices },
            { label: "Discovered Last 24h", val: overview.fetchedToday },
            { label: "Published Notices", val: overview.publishedNotices },
            { label: "Notification Failures", val: overview.notificationFailures },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider opacity-70">
                {k.label}
              </p>
              <p className="mt-1 text-2xl font-bold">{k.val}</p>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-2">
        {(
          [
            { id: "notices", label: `Verification Queue (${notices.length})` },
            { id: "create", label: "Publish Official Notice" },
            ...(mode === "admin"
              ? [
                  { id: "sources" as const, label: `Sources (${sources.length})` },
                  { id: "runs" as const, label: `Sync History (${runs.length})` },
                ]
              : []),
            { id: "raw", label: `Raw Discoveries (${rawItems.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
              activeTab === t.id
                ? "bg-[var(--brand-primary)] text-white"
                : "border border-[var(--border-subtle)] opacity-80 hover:opacity-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Notices Moderation Queue */}
      {activeTab === "notices" && (
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)]">
          {notices.length === 0 ? (
            <p className="p-8 text-center text-xs opacity-70">
              No government notices yet. Click &ldquo;Sync All Portals Now&rdquo; (Admin) or publish a manual notice.
            </p>
          ) : (
            notices.map((n) => (
              <div
                key={n.id}
                className="flex flex-col justify-between gap-3 p-4 lg:flex-row lg:items-center"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      tone={
                        n.verificationStatus === "OFFICIALLY_VERIFIED"
                          ? "success"
                          : n.verificationStatus === "CORRECTED"
                            ? "warning"
                            : "neutral"
                      }
                    >
                      {n.verificationStatus}
                    </Badge>
                    <Badge tone="navy">{n.department}</Badge>
                    <Badge tone="crimson">{n.type}</Badge>
                    {n.isPinned && <Badge tone="warning">Pinned</Badge>}
                  </div>
                  <Link
                    href={`/govt-jobs/${n.slug}`}
                    target="_blank"
                    className="block text-sm font-bold hover:underline"
                  >
                    {n.title}
                  </Link>
                  <p className="text-[11px] opacity-70">
                    Source: {n.sourceName} · Rev v{n.currentRevision}
                    {n.vacanciesText ? ` · ${n.vacanciesText}` : ""}
                    {n.officialUrl ? ` · ${n.officialUrl}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {n.verificationStatus !== "OFFICIALLY_VERIFIED" && (
                    <Button
                      size="sm"
                      variant="primary"
                      iconLeft={<ShieldCheck />}
                      onClick={() => void handleVerifyNotice(n.id)}
                    >
                      Verify Official
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    iconLeft={<Pin />}
                    onClick={() => void handlePinToggle(n.id)}
                  >
                    {n.isPinned ? "Unpin" : "Pin"}
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    iconLeft={<Trash2 />}
                    onClick={() => void handleRejectNotice(n.id)}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Manual Notice Creation */}
      {activeTab === "create" && (
        <form
          onSubmit={handleCreateManualNotice}
          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 max-w-3xl"
        >
          <h2 className="text-base font-bold">Publish Verified Govt Job / Result Notice</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold">Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. SSC CGL 2026 Tier-1 Final Result Declared"
                className="h-10 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Notice Type</label>
              <select
                value={noticeType}
                onChange={(e) => setNoticeType(e.target.value)}
                className="h-10 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
              >
                <option value="JOB_NOTIFICATION">Job Notification</option>
                <option value="RESULT">Exam Result</option>
                <option value="ADMIT_CARD">Admit Card</option>
                <option value="ANSWER_KEY">Answer Key</option>
                <option value="DATE_EXTENSION">Last Date Extended</option>
                <option value="EXAM_DATE">Exam Schedule / Postponed</option>
                <option value="SYLLABUS">Syllabus</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Department / Board</label>
              <input
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="UPSC, SSC, Railway, Banking, State PSC..."
                className="h-10 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Organization</label>
              <input
                required
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="h-10 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Vacancies (optional)</label>
              <input
                value={vacanciesText}
                onChange={(e) => setVacanciesText(e.target.value)}
                placeholder="e.g. 5,000 Posts"
                className="h-10 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Qualification (optional)</label>
              <input
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                placeholder="e.g. Graduate / B.Tech"
                className="h-10 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Last Date (optional)</label>
              <input
                type="date"
                value={lastDate}
                onChange={(e) => setLastDate(e.target.value)}
                className="h-10 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold">Official Portal / PDF URL</label>
              <input
                type="url"
                value={officialUrl}
                onChange={(e) => setOfficialUrl(e.target.value)}
                placeholder="https://upsc.gov.in/..."
                className="h-10 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold">Summary</label>
              <textarea
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-sm"
              />
            </div>
          </div>
          <Button type="submit" variant="crimson" iconLeft={<Check />}>
            Publish &amp; Notify Subscribers
          </Button>
        </form>
      )}

      {/* Admin Source Management */}
      {mode === "admin" && activeTab === "sources" && (
        <div className="space-y-5">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)]">
            {sources.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">{s.name}</span>
                    <Badge tone={s.isOfficialAuthority ? "success" : "neutral"}>
                      {s.isOfficialAuthority ? "Official Authority" : "Discovery RSS"}
                    </Badge>
                    {s.consecutiveFailures > 0 && (
                      <Badge tone="warning">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        {s.consecutiveFailures} failures
                      </Badge>
                    )}
                  </div>
                  <p className="text-[11px] opacity-70 break-all">
                    {s.feedUrl} · Last success:{" "}
                    {s.lastSuccessAt
                      ? new Date(s.lastSuccessAt).toLocaleString()
                      : "Never"}
                    {s.lastError ? ` · Error: ${s.lastError}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    iconLeft={<RefreshCw />}
                    onClick={() => void handleSingleSync(s.id)}
                  >
                    Sync
                  </Button>
                  <Button
                    size="sm"
                    variant={s.isActive ? "outline" : "primary"}
                    onClick={() =>
                      void apiClient.adminGovtJobs
                        .updateSource(s.id, { isActive: !s.isActive })
                        .then(() => loadData())
                    }
                  >
                    {s.isActive ? "Disable" : "Enable"}
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleCreateSource}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3 max-w-2xl"
          >
            <h3 className="text-sm font-bold">Register New Portal / RSS Feed</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={srcKey}
                onChange={(e) => setSrcKey(e.target.value)}
                placeholder="Key slug (e.g. bpsc)"
                className="h-9 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              <input
                required
                value={srcName}
                onChange={(e) => setSrcName(e.target.value)}
                placeholder="Display Name (e.g. Bihar PSC)"
                className="h-9 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              <input
                required
                type="url"
                value={srcUrl}
                onChange={(e) => setSrcUrl(e.target.value)}
                placeholder="Feed / Announcements URL"
                className="h-9 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              <input
                value={srcDomain}
                onChange={(e) => setSrcDomain(e.target.value)}
                placeholder="Allowlisted domain (e.g. bpsc.bih.nic.in)"
                className="h-9 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={srcOfficial}
                onChange={(e) => setSrcOfficial(e.target.checked)}
              />
              Official Government / Examination Authority
            </label>
            <div>
              <Button type="submit" size="sm" iconLeft={<Plus />}>
                Add Source
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Sync Run Logs */}
      {mode === "admin" && activeTab === "runs" && (
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)]">
          {runs.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-3.5 text-xs">
              <div>
                <span className="font-bold">{r.source.name}</span>{" "}
                <span className="opacity-70">({r.triggeredBy})</span>
                {r.errorMessage && (
                  <p className="text-red-600 dark:text-red-400">{r.errorMessage}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Badge
                  tone={
                    r.status === "SUCCESS"
                      ? "success"
                      : r.status === "FAILED"
                        ? "danger"
                        : "warning"
                  }
                >
                  {r.status}
                </Badge>
                <span className="opacity-75">
                  +{r.insertedCount} new / {r.updatedCount} upd / {r.skippedCount} skip
                </span>
                <span className="opacity-60">
                  {new Date(r.startedAt).toLocaleString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Raw Discovery Items */}
      {activeTab === "raw" && (
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)]">
          {rawItems.map((raw) => (
            <div key={raw.id} className="p-3.5 text-xs space-y-1">
              <div className="flex items-center gap-2">
                <Badge tone={raw.source.isOfficialAuthority ? "success" : "neutral"}>
                  {raw.source.name}
                </Badge>
                {raw.notice && (
                  <Link
                    href={`/govt-jobs/${raw.notice.slug}`}
                    className="font-bold text-[var(--brand-primary)] hover:underline"
                  >
                    Linked Notice ({raw.notice.verificationStatus})
                  </Link>
                )}
              </div>
              <p className="font-semibold">{raw.title}</p>
              <a
                href={raw.rawUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="opacity-70 hover:underline break-all"
              >
                {raw.rawUrl}
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
