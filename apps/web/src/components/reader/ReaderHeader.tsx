"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, Search, UserRound, X } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { BREAKING_TICKER_ITEMS, CATEGORIES } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export function ReaderHeader() {
  const pathname = usePathname();
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-50 w-full shadow-sm">
      {/* Main Deep Navy Header */}
      <div className="bg-[var(--bg-brand-navy)] text-white border-b border-white/10">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <BrandLogo href="/" surface="dark" size="sm" />
            <nav
              aria-label="Primary categories"
              className="hidden lg:flex items-center gap-1"
            >
              <Link
                href="/"
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  pathname === "/"
                    ? "bg-white/10 text-white"
                    : "text-slate-300 hover:bg-white/5 hover:text-white",
                )}
              >
                Home
              </Link>
              {CATEGORIES.map((cat) => {
                const href = `/categories/${cat.slug}`;
                const active = pathname === href;
                return (
                  <Link
                    key={cat.id}
                    href={href}
                    className={cn(
                      "rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-white/10 text-white border-b-2 border-[var(--brand-crimson)]"
                        : "text-slate-300 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    {cat.name}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/search"
              aria-label="Search articles"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 transition-colors"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </Link>

            <ThemeToggle className="text-slate-200 border-white/15 hover:bg-white/10" />

            <Link
              href="/account"
              aria-label="Reader account"
              className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-semibold text-slate-100 hover:bg-white/10 transition-colors"
            >
              <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
              {isAuthenticated && user ? user.name.split(" ")[0] : "Account"}
            </Link>

            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => void logout()}
                className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </button>
            ) : (
              <Link
                href="/login"
                className="hidden sm:inline-flex h-9 items-center rounded-lg bg-[var(--brand-crimson)] px-4 text-xs font-semibold text-white shadow-sm hover:opacity-90 transition-opacity"
              >
                Subscribe / Sign In
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label="Toggle navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-white hover:bg-white/10 lg:hidden"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Slim Accessible Breaking / Trending Ticker Bar */}
      <div className="bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] text-[var(--text-primary)]">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 sm:px-6">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[var(--brand-crimson)] px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-white uppercase">
            Trending
          </span>

          <div className="tl-ticker-wrap min-w-0 flex-1 overflow-hidden">
            <div className="tl-ticker-track items-center gap-8 text-xs font-medium text-[var(--text-secondary)]">
              {[...BREAKING_TICKER_ITEMS, ...BREAKING_TICKER_ITEMS].map(
                (item, idx) => (
                  <Link
                    key={`${item.id}-${idx}`}
                    href={`/articles/${item.category}/${item.slug}`}
                    className="inline-flex items-center gap-2 whitespace-nowrap hover:text-[var(--brand-crimson)] transition-colors"
                  >
                    <span className="h-1 w-1 rounded-full bg-[var(--text-muted)]" />
                    {item.headline}
                  </Link>
                ),
              )}
            </div>
          </div>

          <span className="hidden md:inline-flex shrink-0 items-center gap-1.5 text-[11px] font-bold tracking-wide text-[var(--brand-crimson)] uppercase">
            <span className="h-2 w-2 rounded-full bg-[var(--brand-crimson)]" />
            Live Updates
          </span>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-5 shadow-lg">
          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-3 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
            >
              Home
            </Link>
            {CATEGORIES.map((cat) => (
              <Link
                key={cat.id}
                href={`/categories/${cat.slug}`}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
              >
                {cat.name}
              </Link>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-2">
            <Link
              href="/account"
              onClick={() => setMobileOpen(false)}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-sm font-semibold text-[var(--text-primary)]"
            >
              {isAuthenticated && user ? `${user.name.split(" ")[0]}'s Account` : "Reader Account"}
            </Link>
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  void logout();
                }}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] text-sm font-semibold text-white"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign Out
              </button>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[var(--brand-crimson)] text-sm font-semibold text-white"
              >
                Subscribe / Sign In
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
