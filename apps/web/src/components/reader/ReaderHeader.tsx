"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Check, LogOut, Menu, Search, UserRound, X } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  formatNotificationAge,
  resolveNotificationHref,
  useNotifications,
} from "@/components/shared/useNotifications";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { BREAKING_TICKER_ITEMS, CATEGORIES } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export function ReaderHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const { items: notifications, unreadCount, markRead, markAllRead, removeNotification } =
    useNotifications(15);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [bellOpen, setBellOpen] = React.useState(false);
  const bellWrapRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setBellOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!bellOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (bellWrapRef.current && !bellWrapRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBellOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [bellOpen]);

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

            {isAuthenticated && (
              <div ref={bellWrapRef} className="relative">
                <button
                  type="button"
                  onClick={() => setBellOpen((prev) => !prev)}
                  aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
                  aria-expanded={bellOpen}
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-slate-200 hover:bg-white/10 transition-colors"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-[var(--brand-crimson)] px-1 text-[10px] font-bold leading-none text-white ring-2 ring-[var(--bg-brand-navy)]">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div
                    role="dialog"
                    aria-label="Reader notifications"
                    className="absolute right-0 top-[calc(100%+10px)] z-50 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl"
                  >
                    <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold">Notifications</span>
                        {unreadCount > 0 && (
                          <span className="rounded-full bg-[var(--brand-crimson)]/12 px-2 py-0.5 text-[11px] font-bold text-[var(--brand-crimson)]">
                            {unreadCount} new
                          </span>
                        )}
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void markAllRead()}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Mark all read
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border-subtle)]">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
                          You&apos;re all caught up — no notifications yet.
                        </div>
                      ) : (
                        notifications.slice(0, 8).map((n) => {
                          const targetHref = resolveNotificationHref(n, user?.role);
                          return (
                            <div
                              key={n.id}
                              className={`flex items-start gap-2.5 px-4 py-3 transition-colors hover:bg-[var(--bg-surface-muted)] ${
                                !n.readAt ? "bg-[var(--brand-primary)]/5" : ""
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  if (!n.readAt) void markRead(n.id);
                                  setBellOpen(false);
                                  router.push(targetHref);
                                }}
                                className="min-w-0 flex-1 text-left"
                              >
                                <div className="flex items-center gap-1.5">
                                  {!n.readAt && (
                                    <span
                                      aria-hidden="true"
                                      className="h-2 w-2 shrink-0 rounded-full bg-[var(--brand-crimson)]"
                                    />
                                  )}
                                  <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                                    {n.title}
                                  </p>
                                </div>
                                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                                  {n.body}
                                </p>
                                <p className="mt-1 text-[10.5px] text-[var(--text-muted)]">
                                  {formatNotificationAge(n.createdAt)}
                                </p>
                              </button>
                              <button
                                type="button"
                                aria-label="Dismiss notification"
                                onClick={() => void removeNotification(n.id)}
                                className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 px-4 py-2.5 text-center">
                      <Link
                        href="/account"
                        onClick={() => setBellOpen(false)}
                        className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                      >
                        Manage notifications &amp; alerts &rarr;
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}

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
