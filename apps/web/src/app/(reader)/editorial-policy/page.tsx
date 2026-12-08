import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";

export const metadata: Metadata = {
  title: "Editorial & Corrections Policy",
  description:
    "How TrendingLines Auditors verify reporting, issue transparent corrections, and separate advertising from newsroom decisions.",
};

export default function EditorialPolicyPage() {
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
        <Badge tone="crimson">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Newsroom Charter
        </Badge>
        <h1 className="font-serif text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl">
          Editorial Independence &amp; Corrections Policy
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Verified journalism, revision accountability, and reader transparency.
        </p>
      </header>

      <div className="prose dark:prose-invert max-w-none text-[var(--text-primary)]">
        <h2>1. Scoped Auditor Accountability</h2>
        <p>
          Every story published on TrendingLines is authored and reviewed by credentialed section Auditors operating strictly within their assigned subject domains and audited permissions. Every edit creates an immutable revision record.
        </p>

        <h2>2. Separation of News &amp; Advertising</h2>
        <p>
          Advertising slots and partner briefs are always labeled <em>Sponsored</em> or <em>Advertisement</em> and managed independently from editorial reporting. Advertisers never hold approval rights over newsroom coverage.
        </p>

        <h2>3. Fast &amp; Transparent Corrections</h2>
        <p>
          When a factual error is identified by readers or our editorial desk, the canonical article is updated promptly with a clear change summary logged in the article&apos;s revision history. To flag an inaccuracy, use the <strong>Report article</strong> button on any story or email{" "}
          <a href="mailto:contact@trendinglines.com">contact@trendinglines.com</a>.
        </p>
      </div>
    </div>
  );
}
