"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Bookmark,
  Check,
  ChevronRight,
  Flame,
  Globe,
  LogOut,
  Menu,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  formatNotificationAge,
  resolveNotificationHref,
  useNotifications,
} from "@/components/shared/useNotifications";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { apiClient } from "@/lib/api-client";
import { BREAKING_TICKER_ITEMS, CATEGORIES } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

interface NavCategoryItem {
  id: string;
  name: string;
  slug: string;
}

interface TickerStoryItem {
  id: string;
  headline: string;
  category: string;
  slug: string;
}

export function ReaderHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const {
    items: notifications,
    unreadCount,
    markRead,
    markAllRead,
    removeNotification,
  } = useNotifications(15);
  const [categories, setCategories] =
    React.useState<NavCategoryItem[]>(CATEGORIES);
  const [tickerItems, setTickerItems] = React.useState<TickerStoryItem[]>(
    BREAKING_TICKER_ITEMS,
  );
  const [editionDate, setEditionDate] = React.useState<string>("");
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searchDraft, setSearchDraft] = React.useState("");
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [bellOpen, setBellOpen] = React.useState(false);
  const bellWrapRef = React.useRef<HTMLDivElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    setBellOpen(false);
    setMobileOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    try {
      setEditionDate(
        new Intl.DateTimeFormat("en-IN", {
          weekday: "short",
          day: "2-digit",
          month: "short",
          year: "numeric",
        }).format(new Date()),
      );
    } catch {
      setEditionDate("");
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    apiClient.categories
      .list()
      .then((cats) => {
        if (active && cats.length > 0) {
          setCategories(
            cats.map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
          );
        }
      })
      .catch(() => undefined);

    apiClient.articles
      .recommended(8)
      .then((items) => {
        if (active && items.length > 0) {
          setTickerItems(
            items.slice(0, 6).map((a) => ({
              id: a.id,
              headline: a.title,
              category: a.primaryCategory.slug,
              slug: a.slug,
            })),
          );
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  React.useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !searchOpen &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "Escape") {
        setBellOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, [searchOpen]);

  React.useEffect(() => {
    if (!bellOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        bellWrapRef.current &&
        !bellWrapRef.current.contains(e.target as Node)
      ) {
        setBellOpen(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [bellOpen]);

  const submitQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchDraft.trim();
    setSearchOpen(false);
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  };

  return (
    <header className="sticky top-0 z-50 w-full shadow-sm">
      {/* Top Broadcast Utility Strip */}
      <div className="border-b border-white/10 bg-[#071120] text-slate-300">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-1.5 text-[11px] sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center gap-1.5 font-semibold text-white shrink-0">
              <Globe className="h-3 w-3 text-[var(--brand-crimson)]" aria-hidden="true" />
              Edition: Global &amp; India
            </span>
            {editionDate && (
              <span className="hidden sm:inline text-slate-400">
                {editionDate}
              </span>
            )}
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Verified Newsroom
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/account"
              className="hidden sm:inline-flex items-center gap-1 hover:text-white transition-colors"
            >
              <Bookmark className="h-3 w-3" aria-hidden="true" />
              Saved Stories
            </Link>
            <Link
              href="/editorial-policy"
              className="hidden md:inline hover:text-white transition-colors"
            >
              Editorial Standards
            </Link>
            <Link
              href="/rss.xml"
              className="hover:text-white transition-colors font-medium"
            >
              RSS
            </Link>
          </div>
        </div>
      </div>

      {/* Main Masthead */}
      <div className="bg-[var(--bg-brand-navy)] text-white border-b border-white/10">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label="Toggle navigation drawer"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 lg:hidden"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>

            <BrandLogo href="/" surface="dark" size="sm" />

            <form
              onSubmit={submitQuickSearch}
              className="hidden md:flex items-center rounded-full border border-white/15 bg-white/8 px-3 py-1.5 w-64 lg:w-72 focus-within:border-white/40 focus-within:bg-white/12 transition-colors"
            >
              <Search className="h-3.5 w-3.5 text-slate-300 shrink-0" aria-hidden="true" />
              <label htmlFor="header-quick-search" className="sr-only">
                Search TrendingLines
              </label>
              <input
                id="header-quick-search"
                type="search"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                placeholder="Search news, topics, authors..."
                className="ml-2 w-full bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none"
              />
              <kbd className="hidden lg:inline-block rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                /
              </kbd>
            </form>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Open search"
              className="inline-flex md:hidden h-9 w-9 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 transition-colors"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>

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
                          const targetHref = resolveNotificationHref(
                            n,
                            user?.role,
                          );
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
                className="hidden sm:inline-flex h-9 items-center rounded-lg bg-[var(--brand-crimson)] px-4 text-xs font-bold tracking-wide text-white shadow-sm hover:opacity-90 transition-opacity"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Section Navigation Strip (NDTV-style Crisp Category Rail) */}
      <div className="bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
        <nav
          aria-label="News sections"
          className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto hide-scrollbar px-4 sm:px-6"
        >
          <Link
            href="/"
            className={cn(
              "shrink-0 border-b-2 px-3 py-2.5 text-xs font-bold uppercase tracking-wide transition-colors",
              pathname === "/"
                ? "border-[var(--brand-crimson)] text-[var(--brand-crimson)]"
                : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
            )}
          >
            Top News
          </Link>
          {categories.map((cat) => {
            const href = `/categories/${cat.slug}`;
            const active = pathname === href;
            return (
              <Link
                key={cat.id}
                href={href}
                className={cn(
                  "shrink-0 border-b-2 px-3 py-2.5 text-xs font-semibold tracking-wide transition-colors whitespace-nowrap",
                  active
                    ? "border-[var(--brand-crimson)] text-[var(--brand-crimson)] font-bold"
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                )}
              >
                {cat.name}
              </Link>
            );
          })}
          <Link
            href="/search"
            className={cn(
              "ml-auto shrink-0 inline-flex items-center gap-1 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap",
              pathname === "/search"
                ? "border-[var(--brand-crimson)] text-[var(--brand-crimson)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            )}
          >
            Archive
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </nav>
      </div>

      {/* Slim Accessible Breaking / Trending Ticker Bar */}
      <div className="bg-[var(--bg-surface-muted)]/75 backdrop-blur-xs border-b border-[var(--border-subtle)] text-[var(--text-primary)]">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-1.5 sm:px-6">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[var(--brand-crimson)] px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-white uppercase">
            <Flame className="h-3 w-3" aria-hidden="true" />
            Breaking
          </span>

          <div className="tl-ticker-wrap min-w-0 flex-1 overflow-hidden">
            <div className="tl-ticker-track items-center gap-8 text-xs font-medium text-[var(--text-secondary)]">
              {[...tickerItems, ...tickerItems].map((item, idx) => (
                <Link
                  key={`${item.id}-${idx}`}
                  href={`/articles/${item.category}/${item.slug}`}
                  className="inline-flex items-center gap-2 whitespace-nowrap hover:text-[var(--brand-crimson)] transition-colors"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-crimson)]/70" />
                  {item.headline}
                </Link>
              ))}
            </div>
          </div>

          <span className="hidden md:inline-flex shrink-0 items-center gap-1.5 text-[10px] font-bold tracking-wider text-[var(--brand-crimson)] uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-crimson)] animate-ping" />
            Live Feed
          </span>
        </div>
      </div>

      {/* Expandable Mobile / Quick Search Bar */}
      {searchOpen && (
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 shadow-md">
          <form
            onSubmit={submitQuickSearch}
            className="mx-auto flex max-w-3xl items-center gap-2"
          >
            <Search
              className="h-4 w-4 text-[var(--text-muted)] shrink-0"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search breaking stories, topics, or journalists..."
              className="h-10 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] focus:outline-2 focus:outline-[var(--brand-primary)]"
            />
            <button
              type="submit"
              className="h-10 rounded-lg bg-[var(--brand-crimson)] px-4 text-xs font-bold text-white"
            >
              Search
            </button>
          </form>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-5 shadow-lg">
          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-3 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
            >
              Top News
            </Link>
            {categories.map((cat) => (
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
              {isAuthenticated && user
                ? `${user.name.split(" ")[0]}'s Account`
                : "Reader Account"}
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
                Sign In with Google / Email
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
