"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from "motion/react";
import {
  Bell,
  Check,
  Clock,
  ExternalLink,
  FileText,
  Landmark,
  LayoutGrid,
  LogOut,
  MessageSquareWarning,
  Moon,
  PenSquare,
  Send,
  Settings,
  Sun,
  UserCircle2,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  formatNotificationAge,
  resolveNotificationHref,
  useNotifications,
} from "@/components/shared/useNotifications";
import {
  CORBEL_STYLE,
  CorbelAvatar,
  CorbelOdometer,
  CorbelPillTabs,
  CorbelRiseTitle,
  type CorbelPalette,
  type CorbelTheme,
  type PillItem,
} from "@/components/ui/corbel-sales-dashboard";
import {
  EditorStudioContext,
  FALLBACK_ARTICLES,
  STAGE_FLOW,
  type PipelineStage,
  type StudioArticleRow,
} from "@/components/editor/EditorStudioContext";
import { apiClient } from "@/lib/api-client";
import { COMMENTS_FIXTURE } from "@/lib/mock-data";

type StudioSection =
  | "overview"
  | "articles"
  | "compose"
  | "govt-jobs"
  | "comments"
  | "settings"
  | "profile";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const BACK: [number, number, number, number] = [0.22, 1, 0.36, 1];

const SECTION_ROUTES: Record<StudioSection, string> = {
  overview: "/editor/dashboard",
  articles: "/editor/articles",
  compose: "/editor/articles/new",
  "govt-jobs": "/editor/govt-jobs",
  comments: "/editor/comments",
  settings: "/editor/settings",
  profile: "/editor/profile",
};

const SECTION_TITLES: Record<StudioSection, string> = {
  overview: "Editorial Overview",
  articles: "Articles & Pipeline",
  compose: "Compose Article",
  "govt-jobs": "Govt Jobs Verification",
  comments: "Comment Moderation",
  settings: "Studio Settings",
  profile: "Editor Profile",
};

const VALID_PALETTES: readonly CorbelPalette[] = [
  "mono",
  "pastel",
  "ocean",
  "sage",
];
const PALETTE_STORAGE_KEY = "tl-editor-palette";
const AVATAR_STORAGE_KEY = "tl-editor-avatar";

const initialsOf = (name: string) =>
  name
    .replace(/&/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");

function StudioMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M4.5 3.5h15v4.2h-4.6v4.4h-4.4v4.4H6.6v4h-2.1z"
        fill="currentColor"
      />
    </svg>
  );
}

function resolveSection(pathname: string): StudioSection {
  if (pathname.startsWith("/editor/articles/new")) return "compose";
  if (pathname.startsWith("/editor/articles")) return "articles";
  if (pathname.startsWith("/editor/govt-jobs")) return "govt-jobs";
  if (pathname.startsWith("/editor/comments")) return "comments";
  if (pathname.startsWith("/editor/settings")) return "settings";
  if (pathname.startsWith("/editor/profile")) return "profile";
  return "overview";
}

export function EditorShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, assignedCategories, isAuthenticated, logout } = useAuth();
  const reduce = useReducedMotion();

  const rootRef = React.useRef<HTMLDivElement>(null);
  const mainRef = React.useRef<HTMLElement>(null);

  const [theme, setTheme] = React.useState<CorbelTheme>("light");
  const [palette, setPaletteState] = React.useState<CorbelPalette>("pastel");
  const [bell, setBell] = React.useState(false);
  const {
    items: notifications,
    unreadCount,
    markRead,
    markAllRead,
  } = useNotifications(15);
  const [toasts, setToasts] = React.useState<{ id: number; text: string }[]>(
    [],
  );
  const [liveReaders, setLiveReaders] = React.useState(1284);
  const [articles, setArticles] =
    React.useState<StudioArticleRow[]>(FALLBACK_ARTICLES);
  const [pendingCommentsCount, setPendingCommentsCount] = React.useState(
    () => COMMENTS_FIXTURE.filter((c) => c.status !== "VISIBLE").length,
  );
  const [avatarUrl, setAvatarUrlState] = React.useState<string | null>(null);

  const activeSection = resolveSection(pathname);
  const editorName = user?.name ?? "Tech by Sanskar";
  const scopeLabel =
    assignedCategories.length > 0
      ? assignedCategories.map((c) => c.name).join(" & ")
      : "Technology & Science";

  // Sync persisted palette and avatar preference on mount
  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PALETTE_STORAGE_KEY);
      if (saved && VALID_PALETTES.includes(saved as CorbelPalette)) {
        setPaletteState(saved as CorbelPalette);
      }
      const savedAvatar = window.localStorage.getItem(AVATAR_STORAGE_KEY);
      if (savedAvatar) {
        setAvatarUrlState(savedAvatar);
      }
    } catch {
      /* ignore storage access errors */
    }
  }, []);

  React.useEffect(() => {
    if (user?.profileImageUrl) {
      setAvatarUrlState(user.profileImageUrl);
    }
  }, [user?.profileImageUrl]);

  const setAvatarUrl = React.useCallback((next: string | null) => {
    setAvatarUrlState(next);
    try {
      if (next) {
        window.localStorage.setItem(AVATAR_STORAGE_KEY, next);
      } else {
        window.localStorage.removeItem(AVATAR_STORAGE_KEY);
      }
    } catch {
      /* ignore storage access errors */
    }
  }, []);

  const setPalette = React.useCallback((next: CorbelPalette) => {
    setPaletteState(next);
    try {
      window.localStorage.setItem(PALETTE_STORAGE_KEY, next);
    } catch {
      /* ignore storage access errors */
    }
  }, []);

  // Sync with site's `html.dark` class on mount/change
  React.useEffect(() => {
    const html = document.documentElement;
    const sync = () =>
      setTheme(html.classList.contains("dark") ? "dark" : "light");
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(html, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);

  // Live reader odometer pulse
  React.useEffect(() => {
    let seed = 172;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const t = window.setInterval(
      () =>
        setLiveReaders((n) =>
          Math.max(1090, Math.min(1510, n + Math.round((rand() - 0.46) * 38))),
        ),
      2600,
    );
    return () => window.clearInterval(t);
  }, []);

  // Hydrate studio queue & moderation counts when signed in
  React.useEffect(() => {
    if (!isAuthenticated) return;

    apiClient.editor
      .listArticles({ page: 1 })
      .then((res) => {
        if (res.data.length > 0) {
          setArticles(
            res.data.map((a) => ({
              id: a.id,
              title: a.title,
              slug: a.slug,
              categorySlug: a.primaryCategory.slug,
              categoryName: a.primaryCategory.name,
              status: STAGE_FLOW.includes(a.status as PipelineStage)
                ? (a.status as PipelineStage)
                : "DRAFT",
              views: a._count.views,
              wordCount: (a.readingTimeMinutes || 1) * 220,
              updatedLabel: new Date(a.updatedAt).toLocaleDateString(),
              scheduledLabel: a.scheduledAt
                ? new Date(a.scheduledAt).toLocaleString()
                : undefined,
            })),
          );
        }
      })
      .catch(() => undefined);

    apiClient.editor
      .listComments()
      .then((res) => {
        if (res.data.length > 0) {
          setPendingCommentsCount(
            res.data.filter((c) => c.status !== "VISIBLE").length,
          );
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated]);

  // Reset scroll position and close alert popover on route change
  React.useEffect(() => {
    setBell(false);
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  // Close notifications popover on outside click or Escape
  React.useEffect(() => {
    if (!bell) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target?.closest("[data-cb-bell]")) setBell(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBell(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [bell]);

  const toast = React.useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text }]);
    window.setTimeout(
      () => setToasts((t) => t.filter((x) => x.id !== id)),
      2800,
    );
  }, []);

  const setThemeTo = React.useCallback(
    (next: CorbelTheme, btn?: HTMLElement | null) => {
      if (next === theme) return;
      const flip = () => {
        if (rootRef.current) rootRef.current.dataset.theme = next;
        document.documentElement.classList.toggle("dark", next === "dark");
        setTheme(next);
      };
      const doc = document as Document & {
        startViewTransition?: (cb: () => void) => { ready: Promise<void> };
      };
      if (!doc.startViewTransition || reduce || !btn) {
        flip();
        return;
      }
      const r = btn.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const end = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );
      doc
        .startViewTransition(flip)
        .ready.then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${end}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 620,
              easing: "cubic-bezier(.65,0,.35,1)",
              pseudoElement: "::view-transition-new(root)",
            },
          );
        })
        .catch(() => {});
    },
    [reduce, theme],
  );

  const openQueueCount = React.useMemo(
    () => articles.filter((a) => a.status !== "PUBLISHED").length,
    [articles],
  );

  const tabItems: PillItem<StudioSection>[] = [
    { id: "overview", label: "Overview" },
    { id: "articles", label: "Articles", count: openQueueCount },
    { id: "compose", label: "Compose" },
    { id: "govt-jobs", label: "Govt Jobs" },
    { id: "comments", label: "Comments", count: pendingCommentsCount },
    { id: "settings", label: "Settings" },
    { id: "profile", label: "Profile" },
  ];

  const iconForNotification = (type: string): LucideIcon => {
    switch (type) {
      case "CONTENT_FLAGGED":
      case "ARTICLE_COMMENT_RECEIVED":
      case "ESCALATION_RESOLVED":
        return MessageSquareWarning;
      case "SCHEDULED_ARTICLE_PUBLISHED":
      case "ARTICLE_PUBLISHED":
        return Send;
      case "ADMIN_ARTICLE_ACTION":
        return FileText;
      case "EDITOR_SCOPE_UPDATED":
      case "SECURITY_ALERT":
        return Settings;
      default:
        return Clock;
    }
  };

  const dockItems: {
    id: string;
    label: string;
    icon: LucideIcon;
    active?: boolean;
    onClick?: (el: HTMLButtonElement) => void;
    href?: string;
    bell?: boolean;
  }[] = [
    {
      id: "overview",
      label: "Overview",
      icon: LayoutGrid,
      href: "/editor/dashboard",
      active: activeSection === "overview",
    },
    {
      id: "articles",
      label: "Articles",
      icon: FileText,
      href: "/editor/articles",
      active: activeSection === "articles",
    },
    {
      id: "compose",
      label: "Compose Article",
      icon: PenSquare,
      href: "/editor/articles/new",
      active: activeSection === "compose",
    },
    {
      id: "govt-jobs",
      label: "Govt Jobs Verification",
      icon: Landmark,
      href: "/editor/govt-jobs",
      active: activeSection === "govt-jobs",
    },
    {
      id: "comments",
      label: "Moderation",
      icon: MessageSquareWarning,
      href: "/editor/comments",
      active: activeSection === "comments",
    },
    {
      id: "settings",
      label: "Settings",
      icon: Settings,
      href: "/editor/settings",
      active: activeSection === "settings",
    },
    {
      id: "profile",
      label: "Profile",
      icon: UserCircle2,
      href: "/editor/profile",
      active: activeSection === "profile",
    },
    {
      id: "bell",
      label: "Notifications",
      icon: Bell,
      active: bell,
      bell: true,
      onClick: () => setBell((b) => !b),
    },
    {
      id: "theme",
      label: theme === "dark" ? "Light theme" : "Dark theme",
      icon: theme === "dark" ? Sun : Moon,
      onClick: (el) => setThemeTo(theme === "dark" ? "light" : "dark", el),
    },
    {
      id: "public",
      label: "Public Site",
      icon: ExternalLink,
      href: "/",
    },
  ];

  const contextValue = React.useMemo(
    () => ({
      theme,
      setThemeTo,
      palette,
      setPalette,
      toast,
      liveReaders,
      editorName,
      scopeLabel,
      avatarUrl,
      setAvatarUrl,
      articles,
      setArticles,
      openQueueCount,
      pendingCommentsCount,
      setPendingCommentsCount,
    }),
    [
      theme,
      setThemeTo,
      palette,
      setPalette,
      toast,
      liveReaders,
      editorName,
      scopeLabel,
      avatarUrl,
      setAvatarUrl,
      articles,
      openQueueCount,
      pendingCommentsCount,
    ],
  );

  return (
    <EditorStudioContext.Provider value={contextValue}>
      <MotionConfig reducedMotion="user">
        <div
          ref={rootRef}
          data-theme={theme}
          data-palette={palette}
          className="cb relative isolate min-h-[100dvh] w-full min-w-0 overflow-x-clip lg:h-[100dvh] lg:overflow-hidden"
        >
          <style>{CORBEL_STYLE}</style>
          <div
            className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden lg:absolute"
            aria-hidden="true"
          >
            <i />
            <i />
            <i />
          </div>

          <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-[100rem] flex-col lg:h-full">
            {/* Floating Left / Bottom Corbel Dock */}
            <div className="fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 flex justify-center lg:absolute lg:inset-x-auto lg:bottom-0 lg:left-5 lg:top-0 lg:items-center">
              <motion.nav
                aria-label="Editor studio tools"
                data-cb-bell=""
                className="relative flex gap-1 rounded-full bg-[var(--cb-dock)] p-1.5 text-[var(--cb-on-dock)] shadow-[0_20px_40px_-18px_rgba(10,20,30,.5)] lg:flex-col lg:p-2 [.cb[data-theme=dark]_&]:shadow-[inset_0_0_0_1px_var(--cb-line),0_20px_40px_-18px_rgba(0,0,0,.6)] [.cb[data-theme=dark]_&]:backdrop-blur-[18px]"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.7, ease: EXPO, delay: 0.1 }}
              >
                {dockItems.map((item) => {
                  const Icon = item.icon;
                  const inner = (
                    <>
                      <Icon size={18} aria-hidden="true" />
                      {item.bell && unreadCount > 0 && (
                        <span
                          className="absolute right-[11px] top-[10px] h-2 w-2 rounded-full bg-[var(--cb-down)] shadow-[0_0_0_2px_var(--cb-dock)]"
                          aria-hidden="true"
                        />
                      )}
                      <span className="cb-tipr">{item.label}</span>
                    </>
                  );

                  return (
                    <div key={item.id} className="contents">
                      {item.id === "bell" && (
                        <span
                          className="mx-1 my-2.5 w-px bg-white/15 lg:mx-2.5 lg:my-1 lg:h-px lg:w-auto"
                          aria-hidden="true"
                        />
                      )}
                      {item.href ? (
                        <Link
                          href={item.href}
                          aria-label={item.label}
                          aria-current={item.active ? "page" : undefined}
                          className="cb-dock-btn"
                        >
                          {inner}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          aria-label={item.label}
                          aria-expanded={item.bell ? bell : undefined}
                          onClick={(e) => item.onClick?.(e.currentTarget)}
                          className="cb-dock-btn"
                        >
                          {inner}
                        </button>
                      )}
                    </div>
                  );
                })}

                <AnimatePresence>
                  {bell && (
                    <div className="absolute bottom-[calc(100%+10px)] left-1/2 w-[min(360px,calc(100vw-24px))] -translate-x-1/2 lg:bottom-auto lg:left-[calc(100%+14px)] lg:top-1/2 lg:translate-x-0 lg:-translate-y-1/2">
                      <motion.div
                        role="dialog"
                        aria-label="Studio notifications"
                        className="cb-float overflow-hidden rounded-[22px] text-[var(--cb-text)]"
                        initial={{ opacity: 0, scale: 0.95, y: 8 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.97, y: 4 }}
                        transition={{ duration: 0.35, ease: BACK }}
                      >
                        <div className="flex items-center justify-between border-b border-[var(--cb-line)] px-4 py-3.5">
                          <b className="text-sm font-bold">
                            Studio Alerts {unreadCount > 0 ? `(${unreadCount})` : ""}
                          </b>
                          {unreadCount > 0 && (
                            <button
                              type="button"
                              className="text-[12.5px] font-semibold text-[var(--cb-primary-ink)] hover:underline"
                              onClick={() => void markAllRead()}
                            >
                              Mark all read
                            </button>
                          )}
                        </div>
                        <ul className="m-0 max-h-80 list-none overflow-y-auto p-0">
                          {notifications.length === 0 ? (
                            <li className="px-4 py-7 text-center text-xs cb-faint">
                              No studio notifications yet.
                            </li>
                          ) : (
                            notifications.slice(0, 10).map((n) => {
                              const on = !n.readAt;
                              const Icon = iconForNotification(n.type);
                              const targetHref = resolveNotificationHref(n, user?.role);
                              return (
                                <li
                                  key={n.id}
                                  className={`border-b border-[var(--cb-line)] last:border-b-0 ${on ? "bg-[color-mix(in_srgb,var(--cb-primary-soft)_55%,transparent)]" : ""}`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (on) void markRead(n.id);
                                      setBell(false);
                                      router.push(targetHref);
                                    }}
                                    className="flex w-full gap-[11px] px-4 py-3 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--cb-line)_35%,transparent)]"
                                  >
                                    <span className="cb-well grid h-8 w-8 flex-none place-items-center rounded-full text-[var(--cb-primary)]">
                                      <Icon size={16} aria-hidden="true" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                      <p className="text-[13.5px] font-medium leading-snug">
                                        {n.title}
                                      </p>
                                      <p className="mt-0.5 line-clamp-2 text-[12px] cb-muted">
                                        {n.body}
                                      </p>
                                      <small className="cb-faint text-xs">
                                        {formatNotificationAge(n.createdAt)}
                                        {on ? " · new" : ""}
                                      </small>
                                    </span>
                                  </button>
                                </li>
                              );
                            })
                          )}
                        </ul>
                      </motion.div>
                    </div>
                  )}
                </AnimatePresence>
              </motion.nav>
            </div>

            {/* Corbel Integrated Top Navigation Strip (Zero legacy Header) */}
            <motion.div
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5 px-4 pb-3 pt-4 sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:gap-5 lg:pb-5 lg:pl-[104px] lg:pr-7 lg:pt-[22px]"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EXPO }}
            >
              <Link
                href="/editor/dashboard"
                className="inline-flex min-w-0 items-center gap-2.5 rounded-[14px] text-left"
                aria-label="TrendingLines Studio Overview"
              >
                <span className="grid h-10 w-10 flex-none place-items-center rounded-[13px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)]">
                  <StudioMark className="h-5 w-5" />
                </span>
                <span className="grid min-w-0 leading-[1.2]">
                  <b className="truncate text-[17px] font-bold tracking-[-0.02em] max-md:text-[15px]">
                    TrendingLines Studio
                  </b>
                  <small className="cb-muted whitespace-nowrap text-xs max-xl:hidden">
                    {scopeLabel}
                  </small>
                </span>
              </Link>

              <div className="hidden min-w-0 justify-self-center lg:block">
                <CorbelPillTabs<StudioSection>
                  variant="ink"
                  label="Editor Studio sections"
                  value={activeSection}
                  onSelect={(next) => router.push(SECTION_ROUTES[next])}
                  items={tabItems}
                />
              </div>

              <div className="flex items-center gap-2.5 justify-self-end">
                <Link
                  href="/editor/profile"
                  className="grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-[var(--cb-glass-2)] p-0.5 shadow-[inset_0_0_0_1px_var(--cb-rim)] transition-transform hover:scale-105"
                  title={`${editorName} — Open Profile`}
                  aria-label="Open Editor profile"
                >
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={avatarUrl}
                      alt={editorName}
                      className="h-[34px] w-[34px] rounded-full object-cover"
                    />
                  ) : (
                    <CorbelAvatar
                      m={{
                        initials: initialsOf(editorName) || "TS",
                        name: editorName,
                        hue: 188,
                      }}
                      size={34}
                    />
                  )}
                </Link>
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={() => void logout()}
                    aria-label="Sign out"
                    title="Sign out"
                    className="cb-btn cb-btn-sm px-2.5"
                  >
                    <LogOut size={14} aria-hidden="true" />
                  </button>
                ) : (
                  <Link
                    href="/editor/login"
                    aria-label="Editor login"
                    title="Editor login"
                    className="cb-btn cb-btn-sm px-2.5"
                  >
                    <LogOut size={14} aria-hidden="true" />
                  </Link>
                )}
              </div>
            </motion.div>

            {/* Main Scrollable Studio Workspace (Zero Footer) */}
            <main
              ref={mainRef}
              className="cb-scroll min-w-0 flex-1 px-4 pb-[120px] sm:px-6 lg:overflow-y-auto lg:pb-10 lg:pl-[104px] lg:pr-7"
            >
              <div className="mb-5 flex min-h-12 flex-wrap items-center gap-x-[clamp(20px,2.4vw,36px)] gap-y-3 max-md:mb-4">
                <CorbelRiseTitle
                  key={activeSection}
                  text={SECTION_TITLES[activeSection]}
                />

                <div
                  className="ml-auto inline-flex h-[34px] items-center gap-[7px] rounded-full bg-[var(--cb-mint)] pl-3 pr-[13px] text-[13.5px] font-semibold text-[#14202a] [.cb[data-palette=mono][data-theme=dark]_&]:bg-[var(--cb-glass-2)] [.cb[data-palette=mono][data-theme=dark]_&]:text-[var(--cb-text)] [.cb[data-palette=mono]:not([data-theme=dark])_&]:shadow-[inset_0_0_0_1px_var(--cb-line)]"
                  title="Active readers reading articles in your categories"
                >
                  <span
                    className="cb-ping relative h-[7px] w-[7px] rounded-full bg-current"
                    aria-hidden="true"
                  />
                  <CorbelOdometer value={liveReaders} />
                  <span className="font-medium max-md:hidden">live readers</span>
                </div>
              </div>

              {children}
            </main>
          </div>

          {/* Floating Corbel Toasts */}
          <div
            className="pointer-events-none fixed inset-x-3 bottom-[92px] z-[90] grid justify-items-center gap-2 lg:bottom-[18px]"
            role="status"
            aria-live="polite"
          >
            <AnimatePresence>
              {toasts.map((t) => (
                <motion.div
                  key={t.id}
                  layout
                  className="pointer-events-auto flex max-w-[min(400px,calc(100vw-36px))] items-center gap-2.5 rounded-full bg-[var(--cb-pill)] py-2.5 pl-2.5 pr-4 text-[13.5px] font-semibold text-[var(--cb-on-pill)] shadow-[var(--cb-shadow-pop)]"
                  initial={{ opacity: 0, y: 16, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  transition={{ duration: 0.45, ease: BACK }}
                >
                  <span className="grid h-[26px] w-[26px] flex-none place-items-center rounded-full bg-[var(--cb-mint)] text-[#14202a]">
                    <Check size={14} strokeWidth={2.4} aria-hidden="true" />
                  </span>
                  {t.text}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </MotionConfig>
    </EditorStudioContext.Provider>
  );
}
