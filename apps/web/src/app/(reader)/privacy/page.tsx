import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";

export const metadata: Metadata = {
  title: "Privacy Notice",
  description:
    "How TrendingLines collects, protects, and lets you anonymize your data under DPDPA privacy standards.",
};

export default function PrivacyNoticePage() {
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
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          DPDPA Privacy Notice
        </Badge>
        <h1 className="font-serif text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl">
          Privacy &amp; Data Protection Policy
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Effective December 2026 · TrendingLines Independent News &amp; Editorial
        </p>
      </header>

      <div className="prose dark:prose-invert max-w-none text-[var(--text-primary)]">
        <h2>1. Information We Collect</h2>
        <p>
          When you register as a TrendingLines reader or subscribe to briefings, we collect only the details needed to deliver your reading experience: your name, verified email address, optional profile bio, selected topic interests, and saved bookmarks.
        </p>

        <h2>2. Authentication Cookies &amp; Session Security</h2>
        <p>
          Sessions are secured with short-lived access tokens kept in browser memory alongside rotating <code>HttpOnly</code> refresh cookies and anti-CSRF tokens. Passwords are hashed using Argon2id and are never stored in plain text or recorded in audit logs.
        </p>

        <h2>3. Zero Hidden Cross-Site Tracking</h2>
        <p>
          Sponsored partner placements (labeled explicitly as <em>Sponsored</em> or <em>Advertisement</em>) log only aggregate slot impressions and clicks without selling personal reading profiles to third-party data brokers.
        </p>

        <h2>4. Your Rights Under DPDPA (Access, Export, Anonymization)</h2>
        <p>
          You can inspect active sessions, revoke all device sessions across browsers, unsubscribe with one click from any email digest, or trigger permanent DPDPA account anonymization directly inside{" "}
          <Link href="/account">Account &rarr; Profile &amp; Security</Link>.
        </p>

        <h2>5. Contact &amp; Grievance Officer</h2>
        <p>
          For privacy requests or data protection inquiries, write to{" "}
          <a href="mailto:contact@trendinglines.com">contact@trendinglines.com</a>.
        </p>
      </div>
    </div>
  );
}
