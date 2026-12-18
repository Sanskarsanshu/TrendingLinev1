"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeIndianRupee,
  Bell,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  GraduationCap,
  History,
  ListChecks,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Table2,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  apiClient,
  type GovtNoticeDetailResponse,
} from "@/lib/api-client";

function fmtDate(iso?: string | null) {
  if (!iso) return "To be notified";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "To be notified";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getDeadlineStatus(lastDateIso?: string | null): {
  label: string;
  tone: "crimson" | "warning" | "neutral" | "teal";
  isClosed: boolean;
} | null {
  if (!lastDateIso) return null;
  const target = new Date(lastDateIso);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const targetDay = new Date(target);
  targetDay.setHours(0, 0, 0, 0);
  const diffDays = Math.round(
    (targetDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diffDays < 0) {
    return { label: "Application Closed", tone: "neutral", isClosed: true };
  }
  if (diffDays === 0) {
    return { label: "Last Day Today!", tone: "crimson", isClosed: false };
  }
  if (diffDays <= 5) {
    return {
      label: `${diffDays} day${diffDays === 1 ? "" : "s"} left`,
      tone: "crimson",
      isClosed: false,
    };
  }
  if (diffDays <= 14) {
    return { label: `${diffDays} days left`, tone: "warning", isClosed: false };
  }
  return { label: `${diffDays} days remaining`, tone: "teal", isClosed: false };
}

function cleanDisplaySummary(raw?: string | null): string | null {
  if (!raw) return null;
  let text = raw.replace(/\s+/g, " ").trim();
  const checkIdx = text.indexOf("✅");
  if (checkIdx > 25) {
    text = text.slice(0, checkIdx).trim();
  }
  text = text.replace(/^[✅📌🔔👉\s]+/, "").trim();
  if (text.length > 420) {
    const cut = text.slice(0, 420);
    const period = cut.lastIndexOf(".");
    text = period > 120 ? cut.slice(0, period + 1) : `${cut.trim()}...`;
  }
  return text || null;
}

function formatAgeText(
  ageText?: string | null,
  min?: number | null,
  max?: number | null,
): string {
  if (ageText) return ageText;
  if (min && max) return `${min} to ${max} Years (relaxation as per Govt rules)`;
  if (max) return `Maximum ${max} Years`;
  if (min) return `Minimum ${min} Years`;
  return "Refer to official notification PDF";
}

export function GovtNoticeDetailClient() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug ?? "";
  const { isAuthenticated } = useAuth();
  const [data, setData] = React.useState<GovtNoticeDetailResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [subscribed, setSubscribed] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [shareUrl, setShareUrl] = React.useState("");
  const [feedback, setFeedback] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      setShareUrl(window.location.href);
    }
    if (!slug) return;
    setLoading(true);
    apiClient.govtJobs
      .getBySlug(slug)
      .then((res) => setData(res))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [slug]);

  const notice = data?.notice;

  React.useEffect(() => {
    if (!isAuthenticated || !notice) return;
    apiClient.govtJobs
      .listSubscriptions()
      .then((subs) => {
        setSubscribed(
          subs.some(
            (s) =>
              (s.scopeType === "NOTICE" && s.scopeValue === notice.id) ||
              (s.scopeType === "DEPARTMENT" &&
                s.scopeValue === notice.department),
          ),
        );
      })
      .catch(() => undefined);
  }, [isAuthenticated, notice]);

  const toggleFollowNotice = async () => {
    if (!notice) return;
    if (!isAuthenticated) {
      setFeedback("Sign in to follow official updates & deadline extensions.");
      return;
    }
    const next = !subscribed;
    setSubscribed(next);
    try {
      await apiClient.govtJobs.updateSubscription({
        scopeType: "NOTICE",
        scopeValue: notice.id,
        subscribed: next,
      });
      setFeedback(
        next
          ? "Subscribed to date changes, admit cards & results for this recruitment."
          : "Unsubscribed from alerts for this notice.",
      );
    } catch {
      setSubscribed(!next);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 text-sm text-[var(--text-muted)]">
        Loading recruitment details, important dates, salary &amp; eligibility...
      </div>
    );
  }

  if (!notice) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 space-y-4">
        <p className="text-lg font-bold text-[var(--text-primary)]">
          Recruitment notice not found
        </p>
        <Link
          href="/categories/government-jobs"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-primary)] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Government Jobs Hub
        </Link>
      </div>
    );
  }

  const meta = notice.extraMetadataJson ?? null;
  const deadline = getDeadlineStatus(notice.lastDate);
  const summaryText = cleanDisplaySummary(meta?.cleanSummary ?? notice.summary);
  const importantDates = meta?.importantDates ?? [];
  const importantLinks = meta?.importantLinks ?? [];
  const howToApplySteps = meta?.howToApplySteps ?? [];
  const tables = meta?.tables ?? [];
  const vacanciesDisplay =
    notice.vacanciesCount !== null
      ? notice.vacanciesCount.toLocaleString("en-IN")
      : notice.vacanciesText || "Refer Notice";
  const salaryDisplay =
    meta?.salaryText || "As per Government Pay Matrix / Authority Rules";
  const ageDisplay = formatAgeText(
    meta?.ageLimitText,
    notice.ageLimitMin,
    notice.ageLimitMax,
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] pb-3 text-xs font-medium text-[var(--text-muted)]"
      >
        <Link href="/" className="hover:text-[var(--brand-primary)]">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <Link
          href="/categories/government-jobs"
          className="font-bold text-[var(--brand-crimson)] hover:underline"
        >
          Government Jobs
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="truncate max-w-md text-[var(--text-secondary)]">
          {notice.title}
        </span>
      </nav>

      {/* Verification Status Banner */}
      {notice.verificationStatus === "OFFICIALLY_VERIFIED" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200">
          <span className="inline-flex items-center gap-2 font-bold">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            Officially Verified Notice — Evidence matched against{" "}
            {notice.source?.name ?? notice.sourceName}
          </span>
          {notice.officialUrl && (
            <a
              href={notice.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold underline"
            >
              Verify on Official Portal
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>
      ) : notice.verificationStatus === "WITHDRAWN" ? (
        <div className="flex items-center gap-2 rounded-md border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs font-bold text-red-800 dark:text-red-200">
          <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          Notice Withdrawn / Cancelled by issuing authority.
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          <span className="inline-flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Discovered from {notice.sourceName} (
            {notice.verificationStatus.replace(/_/g, " ")}). Cross-check
            official notification before applying.
          </span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Dossier */}
        <div className="lg:col-span-8 space-y-6">
          {/* Hero Header */}
          <header className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="crimson">{notice.type.replace(/_/g, " ")}</Badge>
              <Badge tone="navy">{notice.department}</Badge>
              {notice.state && <Badge tone="neutral">{notice.state}</Badge>}
              {notice.advertisementNumber && (
                <Badge tone="teal">Advt: {notice.advertisementNumber}</Badge>
              )}
              {deadline && <Badge tone={deadline.tone}>{deadline.label}</Badge>}
            </div>

            <h1 className="font-serif text-2xl sm:text-3xl font-bold leading-snug text-[var(--text-primary)]">
              {notice.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
              <span>
                Authority:{" "}
                <strong className="text-[var(--text-primary)]">
                  {notice.organization}
                </strong>
              </span>
              {meta?.postName && (
                <span>
                  Post:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {meta.postName}
                  </strong>
                </span>
              )}
              <span>Published {fmtDate(notice.publishedAt)}</span>
              <span>Revision v{notice.currentRevision}</span>
            </div>

            {summaryText && (
              <p className="border-l-2 border-[var(--brand-crimson)] pl-3.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {summaryText}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-2">
              {notice.applyUrl && (
                <a
                  href={notice.applyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button
                    variant="primary"
                    size="sm"
                    iconRight={<ExternalLink />}
                  >
                    Apply / Official Link
                  </Button>
                </a>
              )}
              <Button
                variant={subscribed ? "outline" : "crimson"}
                size="sm"
                iconLeft={subscribed ? <Check /> : <Bell />}
                onClick={() => void toggleFollowNotice()}
              >
                {subscribed ? "Tracking Updates" : "Track This Exam"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                iconLeft={copied ? <Check /> : <Copy />}
                onClick={() => void handleCopy()}
              >
                {copied ? "Copied" : "Copy Link"}
              </Button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `${notice.title}\n${shareUrl}`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="outline" size="sm">
                  WhatsApp
                </Button>
              </a>
            </div>

            {feedback && (
              <p className="text-xs font-medium text-[var(--brand-primary)]">
                {feedback}
              </p>
            )}
          </header>

          {/* SECTION 1: UNIFIED IMPORTANT NUMBERS, PAY, DATES & SCHEDULE MILESTONES CARD */}
          <section className="overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {/* Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-6 py-4">
              <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                <Calendar
                  className="h-4 w-4 text-[var(--brand-crimson)]"
                  aria-hidden="true"
                />
                Important Numbers, Pay &amp; Dates
              </h2>
              {deadline && (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--brand-crimson)]/30 bg-[var(--brand-crimson)]/10 px-2.5 py-1 text-[11px] font-bold text-[var(--brand-crimson)]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {deadline.label}
                </span>
              )}
            </div>

            <div className="p-6 space-y-6">
              {/* Band 1: Important Numbers & Pay */}
              <div className="space-y-3">
                <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  <BadgeIndianRupee className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                  Important Numbers &amp; Pay
                </p>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="flex flex-col justify-between rounded-md border border-[#0b192c] bg-[#0b192c] p-4 text-white">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                      <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Number of Posts
                    </p>
                    <div className="mt-2">
                      <p className="break-words font-serif text-2xl font-bold leading-tight text-white">
                        {vacanciesDisplay}
                      </p>
                      {notice.vacanciesText &&
                        notice.vacanciesCount !== null && (
                          <p className="mt-0.5 break-words text-xs text-slate-300">
                            {notice.vacanciesText}
                          </p>
                        )}
                    </div>
                  </div>

                  <div className="flex flex-col justify-between rounded-md border border-emerald-500/35 bg-emerald-500/10 p-4">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      <BadgeIndianRupee className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Salary / Pay Scale
                    </p>
                    <p className="mt-2 break-words text-base font-extrabold leading-snug text-[var(--text-primary)]">
                      {salaryDisplay}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="min-w-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Application Fee
                    </p>
                    <p className="mt-1 break-words text-xs font-bold leading-relaxed text-[var(--text-primary)]">
                      {notice.applicationFee ||
                        "As per authority rules"}
                    </p>
                  </div>

                  <div className="min-w-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3">
                    <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                      Job Location
                    </p>
                    <p className="mt-1 break-words text-xs font-bold text-[var(--text-primary)]">
                      {meta?.jobLocation || notice.state || "All India"}
                    </p>
                  </div>

                  <div className="min-w-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3">
                    <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      <Briefcase className="h-3 w-3 shrink-0" aria-hidden="true" />
                      Employment Type
                    </p>
                    <p className="mt-1 break-words text-xs font-bold text-[var(--text-primary)]">
                      {notice.employmentType || "Government"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Band 2: Important Dates */}
              <div className="border-t border-[var(--border-subtle)] pt-5 space-y-3">
                <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  <Calendar className="h-3.5 w-3.5 text-[var(--brand-crimson)]" aria-hidden="true" />
                  Important Dates
                </p>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Start Date
                    </p>
                    <p className="mt-1 text-sm font-bold text-[var(--text-primary)]">
                      {fmtDate(notice.applicationStartDate)}
                    </p>
                  </div>

                  <div className="rounded-md border border-[var(--brand-crimson)]/45 bg-[var(--brand-crimson)]/5 p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--brand-crimson)]">
                      Last / End Date
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-[var(--text-primary)]">
                      {fmtDate(notice.lastDate)}
                    </p>
                  </div>

                  <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Exam Date
                    </p>
                    <p className="mt-1 text-sm font-bold text-[var(--text-primary)]">
                      {fmtDate(notice.examDate)}
                    </p>
                  </div>

                  <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Result Date
                    </p>
                    <p className="mt-1 text-sm font-bold text-[var(--text-primary)]">
                      {fmtDate(notice.resultDate)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Band 3: Schedule Milestones */}
              {importantDates.length > 0 && (
                <div className="border-t border-[var(--border-subtle)] pt-5 space-y-3">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                    Schedule Milestones
                  </p>
                  <div className="overflow-hidden rounded-md border border-[var(--border-subtle)]">
                    <dl className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs">
                      {importantDates.slice(0, 10).map((row, idx) => (
                        <div
                          key={`${row.label}-${idx}`}
                          className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] sm:items-center sm:gap-4"
                        >
                          <dt className="min-w-0 break-words font-medium text-[var(--text-secondary)]">
                            {row.label}
                          </dt>
                          <dd className="min-w-0 break-words font-bold text-[var(--text-primary)] sm:text-right">
                            {row.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* SECTION 2: ELIGIBILITY CRITERIA */}
          <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
            <div className="border-b border-[var(--border-subtle)] pb-3">
              <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                <GraduationCap
                  className="h-4 w-4 text-[var(--brand-crimson)]"
                  aria-hidden="true"
                />
                Eligibility Criteria &amp; Selection Process
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--brand-crimson)]">
                  Educational Qualification
                </p>
                <p className="text-sm font-semibold leading-relaxed text-[var(--text-primary)]">
                  {meta?.qualification ||
                    notice.qualification ||
                    "Refer to the official advertisement PDF for detailed post-wise qualifications."}
                </p>
              </div>

              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                  Age Limit &amp; Relaxation
                </p>
                <p className="text-sm font-semibold leading-relaxed text-[var(--text-primary)]">
                  {ageDisplay}
                </p>
                {notice.ageRelaxation && (
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    Relaxation: {notice.ageRelaxation}
                  </p>
                )}
              </div>
            </div>

            {notice.selectionProcess && (
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-1.5">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  <CheckCircle2
                    className="h-3.5 w-3.5 text-emerald-600"
                    aria-hidden="true"
                  />
                  Selection Process
                </p>
                <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                  {notice.selectionProcess}
                </p>
              </div>
            )}

            {notice.examPattern && (
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Exam Pattern
                </p>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {notice.examPattern}
                </p>
              </div>
            )}
          </section>

          {/* SECTION 3: POST-WISE / UNIT-WISE VACANCY & DETAILS TABLES */}
          {tables.length > 0 && (
            <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5">
              <div className="border-b border-[var(--border-subtle)] pb-3">
                <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                  <Table2
                    className="h-4 w-4 text-[var(--brand-primary)]"
                    aria-hidden="true"
                  />
                  Detailed Post-Wise Breakdown
                </h2>
              </div>

              {tables.map((tbl, tIdx) => (
                <div key={`${tbl.title}-${tIdx}`} className="space-y-2">
                  {tbl.title && (
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      {tbl.title}
                    </h3>
                  )}
                  <div className="overflow-x-auto rounded-md border border-[var(--border-subtle)]">
                    <table className="w-full text-left text-xs">
                      {tbl.headers.length > 0 && (
                        <thead className="bg-[#0b192c] text-white">
                          <tr>
                            {tbl.headers.map((h, hIdx) => (
                              <th
                                key={`${h}-${hIdx}`}
                                className="px-3.5 py-2.5 font-bold uppercase tracking-wider text-[11px]"
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                      )}
                      <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                        {tbl.rows.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className="hover:bg-[var(--bg-surface)] transition-colors"
                          >
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`px-3.5 py-2.5 text-[var(--text-primary)] ${
                                  cIdx === 0 ? "font-semibold" : ""
                                }`}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </section>
          )}

          {/* SECTION 4: HOW TO APPLY STEPS */}
          {howToApplySteps.length > 0 && (
            <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
              <div className="border-b border-[var(--border-subtle)] pb-3">
                <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                  <ListChecks
                    className="h-4 w-4 text-[var(--brand-crimson)]"
                    aria-hidden="true"
                  />
                  How to Apply Online
                </h2>
              </div>
              <ol className="space-y-2.5">
                {howToApplySteps.map((step, sIdx) => (
                  <li key={sIdx} className="flex items-start gap-3 text-sm">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#0b192c] text-[11px] font-bold text-white">
                      {sIdx + 1}
                    </span>
                    <span className="leading-relaxed text-[var(--text-secondary)]">
                      {step}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* SECTION 5: REVISION HISTORY */}
          <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
              <History
                className="h-4 w-4 text-[var(--brand-primary)]"
                aria-hidden="true"
              />
              Notice Revision &amp; Correction Log
            </h2>
            {data.notice.revisions.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                Initial published revision (v{notice.currentRevision}) — no
                corrections detected yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.notice.revisions.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>Revision v{rev.revisionNumber}</span>
                      <span className="text-[var(--text-muted)]">
                        {new Date(rev.detectedAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[var(--text-secondary)]">
                      {rev.changeSummary}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Action Links & Related Notices */}
        <aside className="min-w-0 lg:col-span-4 space-y-5">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
              Official Actions &amp; Documents
            </h3>
            <div className="flex flex-col gap-2">
              {notice.applyUrl && (
                <a
                  href={notice.applyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button
                    variant="crimson"
                    className="w-full"
                    iconRight={<ExternalLink />}
                  >
                    Apply / Visit Portal
                  </Button>
                </a>
              )}
              {notice.notificationPdfUrl && (
                <a
                  href={notice.notificationPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button
                    variant="outline"
                    className="w-full"
                    iconLeft={<FileText />}
                  >
                    Official Notification PDF
                  </Button>
                </a>
              )}
              {notice.resultUrl && (
                <a
                  href={notice.resultUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button
                    variant="primary"
                    className="w-full"
                    iconRight={<ExternalLink />}
                  >
                    Check Official Result
                  </Button>
                </a>
              )}
              {notice.admitCardUrl && (
                <a
                  href={notice.admitCardUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button
                    variant="outline"
                    className="w-full"
                    iconRight={<ExternalLink />}
                  >
                    Download Admit Card
                  </Button>
                </a>
              )}
              {notice.answerKeyUrl && (
                <a
                  href={notice.answerKeyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button
                    variant="outline"
                    className="w-full"
                    iconRight={<ExternalLink />}
                  >
                    View Answer Key
                  </Button>
                </a>
              )}
            </div>

            {importantLinks.length > 0 && (
              <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Extracted Recruitment Links
                </p>
                <div className="space-y-1.5">
                  {importantLinks.slice(0, 6).map((lnk, lIdx) => (
                    <a
                      key={`${lnk.url}-${lIdx}`}
                      href={lnk.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)]"
                    >
                      <span className="truncate">{lnk.label}</span>
                      <ExternalLink
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {data.notice.sourceItems.length > 0 && (
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                Source Evidence ({data.notice.sourceItems.length})
              </h3>
              {data.notice.sourceItems.map((si) => (
                <div
                  key={si.id}
                  className="border-t border-[var(--border-subtle)] pt-2 first:border-t-0 first:pt-0 text-xs"
                >
                  <p className="font-semibold text-[var(--text-primary)]">
                    {si.source.name}
                  </p>
                  <a
                    href={si.resolvedOfficialUrl ?? si.rawUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-[var(--brand-primary)] hover:underline break-all"
                  >
                    {si.resolvedOfficialUrl ?? si.rawUrl}
                  </a>
                </div>
              ))}
            </div>
          )}

          {data.related.length > 0 && (
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                More from {notice.department}
              </h3>
              <div className="divide-y divide-[var(--border-subtle)]">
                {data.related.map((r) => (
                  <Link
                    key={r.id}
                    href={`/govt-jobs/${r.slug}`}
                    className="block break-words py-2.5 first:pt-0 last:pb-0 text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)]"
                  >
                    {r.title}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
