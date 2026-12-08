import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { Badge } from "@/components/ui/Badge";

export const metadata: Metadata = {
  title: "Terms & Policies",
  description:
    "Terms of Service, community discussion standards, and intellectual property guidelines for TrendingLines.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Homepage
      </Link>

      <header className="space-y-3 border-b border-[var(--border-subtle)] pb-6">
        <Badge tone="navy">
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          Terms &amp; Policies
        </Badge>
        <h1 className="font-serif text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl">
          Terms of Service &amp; Community Standards
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Effective December 2026 · TrendingLines Publishing Platform
        </p>
      </header>

      <div className="prose dark:prose-invert max-w-none text-[var(--text-primary)]">
        <h2>1. Reader Accounts &amp; Conduct</h2>
        <p>
          Readers must verify their email address before participating in discussions. Comments containing harassment, impersonation, automated spam, or malicious links may be hidden by scoped section Auditors or escalated to the Super Admin Moderation Desk.
        </p>

        <h2>2. Moderation &amp; Appeals</h2>
        <p>
          Every article and comment features a direct <strong>Report</strong> control. Submitted reports generate traceable moderation cases reviewed against published editorial guidelines. Repeated violations may result in account suspension or email restriction.
        </p>

        <h2>3. Intellectual Property</h2>
        <p>
          Original reporting, photographs, visual dossiers, and software architecture published on TrendingLines remain protected by copyright. Short excerpts with clear attribution and canonical links are welcome.
        </p>

        <h2>4. Sponsored Content Separation</h2>
        <p>
          Commercial partner placements are clearly distinguished from independent newsroom journalism. Read our full{" "}
          <Link href="/editorial-policy">Editorial &amp; Corrections Policy</Link> for details.
        </p>
      </div>
    </div>
  );
}
