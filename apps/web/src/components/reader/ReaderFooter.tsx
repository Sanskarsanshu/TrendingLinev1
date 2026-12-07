"use client";

import * as React from "react";
import Link from "next/link";
import { Mail, MapPin, Phone, Send } from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { CATEGORIES } from "@/lib/mock-data";

export function ReaderFooter() {
  const [email, setEmail] = React.useState("");
  const [subscribed, setSubscribed] = React.useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail("");
  };

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-brand-navy)] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand & Verified Contacts */}
          <div className="lg:col-span-4 space-y-4">
            <BrandLogo href="/" surface="dark" size="md" />
            <p className="max-w-sm text-sm leading-relaxed text-slate-300/90">
              Independent journalism, real-time briefings, and creator-led analysis across Technology, Business, Politics, World affairs, and Science.
            </p>
            <ul className="space-y-2 text-sm text-slate-300">
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-[var(--brand-crimson)]" aria-hidden="true" />
                <a href="mailto:contact@trendinglines.com" className="hover:text-white hover:underline">
                  contact@trendinglines.com
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-[var(--brand-crimson)]" aria-hidden="true" />
                <a href="tel:+919852943905" className="hover:text-white hover:underline">
                  +91 9852943905
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 text-[var(--brand-crimson)]" aria-hidden="true" />
                <span>India</span>
              </li>
            </ul>
          </div>

          {/* Categories */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-bold tracking-wider text-white uppercase">
              Sections
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {CATEGORIES.map((cat) => (
                <li key={cat.id}>
                  <Link
                    href={`/categories/${cat.slug}`}
                    className="text-slate-300 hover:text-white transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Editorial & Governance */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-bold tracking-wider text-white uppercase">
              Publication &amp; Staff
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/search" className="text-slate-300 hover:text-white">
                  Search Archive
                </Link>
              </li>
              <li>
                <Link href="/account" className="text-slate-300 hover:text-white">
                  Manage Subscriptions
                </Link>
              </li>
              <li>
                <a href="#editorial-policy" className="text-slate-300 hover:text-white">
                  Editorial &amp; Corrections Policy
                </a>
              </li>
              <li>
                <a href="#privacy" className="text-slate-300 hover:text-white">
                  Privacy &amp; DPDPA Notice
                </a>
              </li>
              <li>
                <Link href="/auditor/login" className="text-slate-400 hover:text-white">
                  Auditor Studio Login
                </Link>
              </li>
              <li>
                <Link href="/admin/login" className="text-slate-400 hover:text-white">
                  Super Admin Console
                </Link>
              </li>
            </ul>
          </div>

          {/* Reader Newsletter */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-xs font-bold tracking-wider text-white uppercase">
              Daily Briefing
            </h3>
            <p className="text-sm leading-relaxed text-slate-300">
              Subscribe to category &amp; creator alerts with zero duplicate emails.
            </p>
            <form onSubmit={handleSubscribe} className="flex gap-2">
              <label htmlFor="reader-footer-email" className="sr-only">
                Email address
              </label>
              <input
                id="reader-footer-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-10 min-w-0 flex-1 rounded-lg border border-white/15 bg-white/10 px-3 text-base sm:text-sm text-white placeholder:text-slate-400 focus:outline-2 focus:outline-white"
              />
              <button
                type="submit"
                aria-label="Subscribe to briefing"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-crimson)] text-white hover:opacity-90 transition-opacity"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
            {subscribed && (
              <p className="text-xs font-medium text-emerald-300">
                Preferences queued — manage your topics in Account.
              </p>
            )}
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row">
          <p>© {new Date().getFullYear()} TrendingLines. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="https://x.com/TrendingLinenew"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white"
            >
              X / Twitter
            </a>
            <a
              href="https://www.linkedin.com/company/trending-lines/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white"
            >
              LinkedIn
            </a>
            <a
              href="https://www.instagram.com/trendinglinesnews/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white"
            >
              Instagram
            </a>
            <a
              href="http://www.youtube.com/@TrendingLinesNews"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white"
            >
              YouTube
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
