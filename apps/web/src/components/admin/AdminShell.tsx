"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Check,
  ChevronsUpDown,
  Download,
  ExternalLink,
  KeyRound,
  Landmark,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Search,
  ShieldAlert,
  Sun,
  UserCircle2,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  formatNotificationAge,
  resolveNotificationHref,
  useNotifications,
} from "@/components/shared/useNotifications";
import {
  WorkspaceMark,
  type DashboardRange,
} from "@/components/ui/app-dashboard-shell";
import {
  BlockButton,
  BlockDrawer,
  IconButton,
  InitialsAvatar,
  Kbd,
  blockRoot,
  focusRing,
  useAnnouncer,
  useAppBlockTheme,
  useElementWidth,
} from "@/components/ui/app-dashboard-shell-utils/app-block-kit";
import { AdminConsoleContext } from "@/components/admin/AdminConsoleContext";
import { apiClient } from "@/lib/api-client";
import { MODERATION_CASES } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

interface NavItemDef {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
}

const DRAWER_BELOW = 768;
const ADMIN_AVATAR_STORAGE_KEY = "tl-admin-avatar";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const {
    items: adminNotifications,
    unreadCount: adminUnreadCount,
    markRead: markAdminNotifRead,
    markAllRead: markAllAdminNotifsRead,
  } = useNotifications(15);
  const { isDark, style } = useAppBlockTheme("auto");
  const rootRef = React.useRef<HTMLDivElement>(null);
  const mainRef = React.useRef<HTMLElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const exportHandlerRef = React.useRef<(() => void) | null>(null);
  const width = useElementWidth(rootRef);
  const narrow = width > 0 && width < DRAWER_BELOW;

  const [collapsed, setCollapsed] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [bellOpen, setBellOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [range, setRangeState] = React.useState<DashboardRange>("30d");
  const [openModerationCount, setOpenModerationCount] = React.useState(() =>
    MODERATION_CASES.filter((c) => c.status === "PENDING").length,
  );
  const [editorCount, setEditorCount] = React.useState(0);
  const [avatarUrl, setAvatarUrlState] = React.useState<string | null>(null);
  const [toasts, setToasts] = React.useState<{ id: number; text: string }[]>(
    [],
  );
  const { announce, region } = useAnnouncer();

  const adminName = user?.name ?? "Sanskriti";
  const adminEmail = user?.email ?? "superadmin@trendinglines.com";

  React.useEffect(() => {
    try {
      const savedAvatar = window.localStorage.getItem(ADMIN_AVATAR_STORAGE_KEY);
      if (savedAvatar) setAvatarUrlState(savedAvatar);
    } catch {
      /* ignore storage errors */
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
        window.localStorage.setItem(ADMIN_AVATAR_STORAGE_KEY, next);
      } else {
        window.localStorage.removeItem(ADMIN_AVATAR_STORAGE_KEY);
      }
    } catch {
      /* ignore storage errors */
    }
  }, []);

  // Clear route-specific search/drawer & reset scroll on route navigation
  React.useEffect(() => {
    setDrawerOpen(false);
    setBellOpen(false);
    setSearchQuery("");
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  // Hydrate badge counts when signed in
  React.useEffect(() => {
    if (!isAuthenticated) return;
    apiClient.admin
      .listEditors()
      .then((list) => {
        setEditorCount(list.length);
      })
      .catch(() => undefined);

    apiClient.admin
      .listModerationCases()
      .then((res) => {
        if (res.data.length > 0) {
          setOpenModerationCount(
            res.data.filter((c) => c.status === "PENDING").length,
          );
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated]);

  // Close notifications popover on outside click / Escape
  React.useEffect(() => {
    if (!bellOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target?.closest("[data-bjork-bell]")) setBellOpen(false);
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

  const notify = React.useCallback(
    (message: string) => {
      announce(message);
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev.slice(-2), { id, text: message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 2800);
    },
    [announce],
  );

  const registerExport = React.useCallback((fn: (() => void) | null) => {
    exportHandlerRef.current = fn;
  }, []);

  const setRange = React.useCallback(
    (next: DashboardRange) => {
      setRangeState(next);
      announce(`Range updated to ${next}`);
    },
    [announce],
  );

  const toggleTheme = () => {
    const nextDark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      window.localStorage.setItem("tl-theme", nextDark ? "dark" : "light");
    } catch {
      /* ignore storage errors */
    }
    notify(nextDark ? "Dark mode enabled" : "Light mode enabled");
  };

  const handleExport = () => {
    if (exportHandlerRef.current) {
      exportHandlerRef.current();
      return;
    }
    const csv = [
      ["Portal", "Route", "Editors", "OpenEscalations", "ExportedAt"].join(
        ",",
      ),
      [
        "TrendingLines Super Admin",
        pathname,
        editorCount,
        openModerationCount,
        new Date().toISOString(),
      ].join(","),
    ].join("\n");
    try {
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "trendinglines-admin-snapshot.csv";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      /* ignore blocked downloads */
    }
    notify("Exported platform snapshot CSV");
  };

  // "/" focuses console search from anywhere unless typing
  const onRootKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey)
      return;
    const target = event.target as HTMLElement;
    if (target.closest("input, textarea, select, [contenteditable=true]"))
      return;
    event.preventDefault();
    searchRef.current?.focus();
  };

  const navGroups: { label?: string; items: NavItemDef[] }[] = [
    {
      label: "Platform",
      items: [
        {
          id: "dashboard",
          label: "Command Overview",
          href: "/admin/dashboard",
          icon: LayoutDashboard,
        },
        {
          id: "editors",
          label: "Editors",
          href: "/admin/editors",
          icon: UserCog,
          badge: String(editorCount),
        },
        {
          id: "readers",
          label: "Readers",
          href: "/admin/readers",
          icon: Users,
        },
        {
          id: "moderation",
          label: "Moderation",
          href: "/admin/moderation",
          icon: ShieldAlert,
          badge:
            openModerationCount > 0 ? String(openModerationCount) : undefined,
        },
        {
          id: "advertisements",
          label: "Advertisements",
          href: "/admin/advertisements",
          icon: Megaphone,
        },
        {
          id: "govt-jobs",
          label: "Govt Jobs Hub",
          href: "/admin/govt-jobs",
          icon: Landmark,
        },
      ],
    },
    {
      label: "Governance",
      items: [
        {
          id: "audit-logs",
          label: "Audit Logs",
          href: "/admin/audit-logs",
          icon: ScrollText,
        },
        {
          id: "profile",
          label: "My Profile",
          href: "/admin/profile",
          icon: UserCircle2,
        },
        {
          id: "security",
          label: "MFA & Security",
          href: "/admin/security",
          icon: KeyRound,
          badge: user?.mfaEnabled ? "ON" : "TOTP",
        },
        {
          id: "public",
          label: "Public Site",
          href: "/",
          icon: ExternalLink,
        },
      ],
    },
  ];

  const activeLabel =
    navGroups.flatMap((g) => g.items).find((item) => item.href === pathname)
      ?.label ?? "Command Overview";

  const sidebarContent = (mode: "rail" | "drawer") => {
    const isCollapsed = mode === "rail" && collapsed;
    return (
      <>
        {/* Workspace Header */}
        <div
          className={cn(
            "flex h-14 shrink-0 items-center gap-2 border-b border-[color:var(--bjork-border)]",
            isCollapsed ? "justify-center px-2" : "px-3",
          )}
        >
          <Link
            href="/admin/dashboard"
            className={cn(
              "flex min-w-0 flex-1 items-center gap-2.5 rounded-[10px] p-1.5 text-left transition-colors duration-150 hover:bg-[var(--bjork-surface-hover)]",
              isCollapsed && "flex-none",
              focusRing,
            )}
            aria-label={
              isCollapsed ? "TrendingLines Super Admin Overview" : undefined
            }
            title={isCollapsed ? "TrendingLines Super Admin" : undefined}
          >
            <WorkspaceMark />
            {!isCollapsed && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold leading-tight">
                    TrendingLines
                  </span>
                  <span className="block truncate text-[11.5px] leading-tight text-[color:var(--bjork-text-muted)]">
                    Super Admin
                  </span>
                </span>
                <ChevronsUpDown
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-[color:var(--bjork-text-soft)]"
                />
              </>
            )}
          </Link>
          {mode === "drawer" && (
            <IconButton
              label="Close navigation"
              size="sm"
              onClick={() => setDrawerOpen(false)}
            >
              <X />
            </IconButton>
          )}
        </div>

        {/* Navigation Groups */}
        <nav
          aria-label="Platform console navigation"
          className={cn(
            "hide-scrollbar flex-1 overflow-y-auto py-3",
            isCollapsed ? "px-2" : "px-2.5",
          )}
        >
          {navGroups.map((group, gi) => (
            <div key={group.label ?? gi} className={cn(gi > 0 && "mt-5")}>
              {group.label &&
                (isCollapsed ? (
                  <div
                    aria-hidden="true"
                    className="mx-auto mb-2 h-px w-6 bg-[var(--bjork-border)]"
                  />
                ) : (
                  <h2 className="mb-1.5 px-2.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--bjork-text-soft)]">
                    {group.label}
                  </h2>
                ))}
              <ul className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const isActive = item.href !== "/" && pathname === item.href;
                  const Icon = item.icon;
                  return (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        onClick={() => setDrawerOpen(false)}
                        aria-current={isActive ? "page" : undefined}
                        title={isCollapsed ? item.label : undefined}
                        className={cn(
                          "group relative flex h-9 items-center gap-2.5 rounded-[9px] text-[13.5px] transition-colors duration-150",
                          isCollapsed ? "justify-center px-0" : "px-2.5",
                          isActive
                            ? "bg-[var(--bjork-surface)] font-medium text-[color:var(--bjork-text)] shadow-[var(--bjork-shadow-soft),0_0_0_1px_var(--bjork-border)]"
                            : "text-[color:var(--bjork-text-medium)] hover:bg-[var(--bjork-surface-hover)] hover:text-[color:var(--bjork-text)]",
                          focusRing,
                        )}
                      >
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute -left-2.5 top-2 h-5 w-[3px] rounded-r-full bg-[var(--bjork-accent)]"
                          />
                        )}
                        <Icon
                          aria-hidden="true"
                          className={cn(
                            "size-[17px] shrink-0",
                            isActive
                              ? "text-[color:var(--blk-accent-ink)]"
                              : "text-[color:var(--bjork-text-muted)] group-hover:text-[color:var(--bjork-text-medium)]",
                          )}
                        />
                        {isCollapsed ? (
                          <span className="sr-only">{item.label}</span>
                        ) : (
                          <>
                            <span className="min-w-0 flex-1 truncate">
                              {item.label}
                            </span>
                            {item.badge && (
                              <span
                                className={cn(
                                  "rounded-[6px] px-1.5 py-px font-mono text-[11px] tabular-nums",
                                  item.badge === "ON" || item.badge === "TOTP"
                                    ? "bg-[var(--bjork-accent-soft)] text-[color:var(--blk-accent-ink)]"
                                    : "bg-[var(--bjork-surface-active)] text-[color:var(--bjork-text-muted)]",
                                )}
                              >
                                {item.badge}
                              </span>
                            )}
                          </>
                        )}
                        {isCollapsed && item.badge && (
                          <span
                            aria-hidden="true"
                            className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-[var(--bjork-accent)]"
                          />
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Sidebar Footer: Outbox Health Meter + Super Admin Account + Theme/Collapse */}
        <div
          className={cn(
            "shrink-0 border-t border-[color:var(--bjork-border)] p-2.5",
            isCollapsed && "px-2",
          )}
        >
          {!isCollapsed && (
            <div className="mb-2.5 rounded-[12px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] p-3 shadow-[var(--bjork-shadow-soft)]">
              <div className="flex items-baseline justify-between text-[12px]">
                <span className="font-medium">Outbox delivery</span>
                <span className="font-mono tabular-nums text-[color:var(--bjork-text-muted)]">
                  99.4%
                </span>
              </div>
              <div
                role="meter"
                aria-label="Outbox delivery health"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={94}
                aria-valuetext="99.4 percent delivery rate"
                className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bjork-surface-active)]"
              >
                <div className="h-full w-[94%] rounded-full bg-[var(--bjork-accent)]" />
              </div>
              <p className="mt-2 text-[11.5px] leading-snug text-[color:var(--bjork-text-muted)]">
                Single SUPER_ADMIN lock active.
              </p>
            </div>
          )}

          <div
            className={cn(
              "flex items-center gap-1",
              isCollapsed ? "flex-col" : "",
            )}
          >
            <Link
              href="/admin/profile"
              onClick={() => setDrawerOpen(false)}
              className={cn(
                "flex min-w-0 items-center gap-2 rounded-[10px] p-1 transition-colors hover:bg-[var(--bjork-surface-hover)]",
                isCollapsed ? "flex-none" : "flex-1",
                focusRing,
              )}
              title={`${adminName} (${adminEmail}) — Open Profile`}
              aria-label="Open Super Admin profile"
            >
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={adminName}
                  className="size-7 shrink-0 rounded-full border border-[color:var(--bjork-border)] object-cover"
                />
              ) : (
                <InitialsAvatar name={adminName} size={28} />
              )}
              {!isCollapsed && (
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-medium leading-tight">
                    {adminName}
                  </span>
                  <span className="block truncate text-[11px] leading-tight text-[color:var(--bjork-text-muted)]">
                    {adminEmail}
                  </span>
                </span>
              )}
            </Link>

            <IconButton
              label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              size="sm"
              onClick={toggleTheme}
            >
              {isDark ? <Sun /> : <Moon />}
            </IconButton>

            {isAuthenticated ? (
              <IconButton
                label="Sign out"
                size="sm"
                onClick={() => void logout()}
              >
                <LogOut />
              </IconButton>
            ) : (
              <Link
                href="/admin/login"
                aria-label="Admin sign in"
                title="Admin sign in"
                className={cn(
                  "inline-grid size-7 shrink-0 place-items-center rounded-[9px] text-[color:var(--bjork-text-medium)] transition-colors duration-150 hover:bg-[var(--bjork-surface-hover)] hover:text-[color:var(--bjork-text)] [&_svg]:size-4",
                  focusRing,
                )}
              >
                <LogOut />
              </Link>
            )}

            {mode === "rail" && (
              <IconButton
                label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                size="sm"
                onClick={() => setCollapsed((v) => !v)}
                aria-expanded={!collapsed}
              >
                {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
              </IconButton>
            )}
          </div>
        </div>
      </>
    );
  };

  const contextValue = React.useMemo(
    () => ({
      searchQuery,
      setSearchQuery,
      range,
      setRange,
      openModerationCount,
      setOpenModerationCount,
      editorCount,
      setEditorCount,
      avatarUrl,
      setAvatarUrl,
      notify,
      registerExport,
    }),
    [
      searchQuery,
      range,
      setRange,
      openModerationCount,
      editorCount,
      avatarUrl,
      setAvatarUrl,
      notify,
      registerExport,
    ],
  );

  return (
    <AdminConsoleContext.Provider value={contextValue}>
      <div
        ref={rootRef}
        className={cn(blockRoot, "h-[100dvh]")}
        style={style}
        onKeyDown={onRootKeyDown}
      >
        {!narrow && (
          <aside
            aria-label="Super Admin"
            className={cn(
              "relative z-20 flex h-full shrink-0 flex-col border-r border-[color:var(--bjork-border)] bg-[var(--bjork-panel)] transition-[width] duration-[260ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              collapsed ? "w-[64px]" : "w-[244px]",
            )}
          >
            {sidebarContent("rail")}
          </aside>
        )}

        <div
          className="flex min-w-0 flex-1 flex-col"
          inert={narrow && drawerOpen}
        >
          {/* Integrated Bjork Top Utility Bar (Zero legacy site header) */}
          <div
            role="region"
            aria-label="Console utility controls"
            className="flex h-14 shrink-0 items-center gap-2 border-b border-[color:var(--bjork-border)] px-3 @3xl:px-5"
          >
            {narrow && (
              <IconButton
                label="Open navigation"
                onClick={() => setDrawerOpen(true)}
                aria-expanded={drawerOpen}
              >
                <Menu />
              </IconButton>
            )}

            <nav aria-label="Breadcrumb" className="min-w-0">
              <ol className="flex min-w-0 items-center gap-1.5 text-[13px]">
                <li className="hidden truncate text-[color:var(--bjork-text-muted)] @md:block">
                  TrendingLines
                </li>
                <li
                  aria-hidden="true"
                  className="hidden text-[color:var(--bjork-text-faint)] @md:block"
                >
                  /
                </li>
                <li
                  aria-current="page"
                  className="truncate font-medium text-[color:var(--bjork-text)]"
                >
                  {activeLabel}
                </li>
              </ol>
            </nav>

            <div className="ml-auto flex items-center gap-1.5">
              <label className="group relative hidden items-center @2xl:flex">
                <span className="sr-only">Filter current console view</span>
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-2.5 size-[15px] text-[color:var(--bjork-text-soft)]"
                />
                <input
                  ref={searchRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape" && searchQuery) {
                      e.stopPropagation();
                      setSearchQuery("");
                    }
                  }}
                  placeholder="Filter view..."
                  className="h-8 w-[220px] rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-field)] pl-8 pr-8 text-[13px] text-[color:var(--bjork-text)] shadow-[var(--bjork-shadow-soft)] outline-none transition-[border-color,box-shadow,width] duration-200 ease-out placeholder:text-[color:var(--bjork-text-soft)] focus:w-[260px] focus-visible:border-[color:var(--bjork-accent)] focus-visible:ring-[3px] focus-visible:ring-[color:var(--bjork-accent-soft)] motion-reduce:transition-none [&::-webkit-search-cancel-button]:hidden"
                />
                <Kbd className="pointer-events-none absolute right-2 group-focus-within:opacity-0">
                  /
                </Kbd>
              </label>

              <IconButton
                label="Filter current console view"
                className="@2xl:hidden"
                onClick={() => {
                  const el = rootRef.current?.querySelector<HTMLInputElement>(
                    "[data-mobile-search]",
                  );
                  el?.focus();
                }}
              >
                <Search />
              </IconButton>

              <div className="relative" data-bjork-bell="">
                <IconButton
                  label={`Notifications, ${adminUnreadCount} unread`}
                  pressed={bellOpen}
                  onClick={() => setBellOpen((v) => !v)}
                  className="relative"
                >
                  <Bell />
                  {(adminUnreadCount > 0 || openModerationCount > 0) && (
                    <span
                      aria-hidden="true"
                      className="absolute right-2 top-2 size-1.5 rounded-full bg-[var(--bjork-accent)] ring-2 ring-[color:var(--bjork-bg)]"
                    />
                  )}
                </IconButton>

                {bellOpen && (
                  <div
                    role="dialog"
                    aria-label="Platform alerts"
                    className="absolute right-0 top-[calc(100%+8px)] z-40 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-[14px] border border-[color:var(--bjork-border)] bg-[var(--bjork-menu)] p-1.5 shadow-[var(--bjork-shadow-menu)] backdrop-blur-xl"
                  >
                    <div className="flex items-center justify-between border-b border-[color:var(--bjork-border)] px-2.5 py-2">
                      <span className="text-[12.5px] font-semibold">
                        Console Alerts{" "}
                        {adminUnreadCount > 0 ? `(${adminUnreadCount})` : ""}
                      </span>
                      {adminUnreadCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => void markAllAdminNotifsRead()}
                          className="text-[11px] font-semibold text-[var(--blk-accent-ink)] hover:underline"
                        >
                          Mark all read
                        </button>
                      ) : (
                        <span className="font-mono text-[11px] text-[color:var(--bjork-text-muted)]">
                          {openModerationCount} queue
                        </span>
                      )}
                    </div>

                    <div className="grid max-h-72 gap-0.5 overflow-y-auto py-1.5">
                      {adminNotifications.length === 0 ? (
                        <p className="px-2.5 py-4 text-center text-[12px] text-[color:var(--bjork-text-muted)]">
                          No recent platform alerts.
                        </p>
                      ) : (
                        adminNotifications.slice(0, 8).map((n) => {
                          const targetHref = resolveNotificationHref(n, user?.role);
                          const isUnread = !n.readAt;
                          return (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                if (isUnread) void markAdminNotifRead(n.id);
                                setBellOpen(false);
                                router.push(targetHref);
                              }}
                              className={cn(
                                "w-full rounded-[9px] px-2.5 py-2 text-left text-[12.5px] transition-colors hover:bg-[var(--bjork-surface-hover)]",
                                isUnread && "bg-[var(--bjork-surface-active)]/70",
                              )}
                            >
                              <div className="flex items-center gap-1.5">
                                {isUnread && (
                                  <span
                                    aria-hidden="true"
                                    className="size-1.5 shrink-0 rounded-full bg-[var(--bjork-accent)]"
                                  />
                                )}
                                <p className="truncate font-medium">{n.title}</p>
                              </div>
                              <p className="mt-0.5 line-clamp-2 text-[11.5px] text-[color:var(--bjork-text-muted)]">
                                {n.body}
                              </p>
                              <p className="mt-0.5 font-mono text-[10.5px] text-[color:var(--bjork-text-soft)]">
                                {formatNotificationAge(n.createdAt)}
                              </p>
                            </button>
                          );
                        })
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-1 border-t border-[color:var(--bjork-border)] pt-1.5 text-[11.5px]">
                      <Link
                        href="/admin/moderation"
                        onClick={() => setBellOpen(false)}
                        className="rounded-[8px] px-2.5 py-1.5 font-medium hover:bg-[var(--bjork-surface-hover)]"
                      >
                        Moderation ({openModerationCount})
                      </Link>
                      <Link
                        href="/admin/audit-logs"
                        onClick={() => setBellOpen(false)}
                        className="rounded-[8px] px-2.5 py-1.5 text-right font-medium hover:bg-[var(--bjork-surface-hover)]"
                      >
                        Audit Logs &rarr;
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              <BlockButton
                variant="secondary"
                size="sm"
                className="hidden @md:inline-flex"
                onClick={handleExport}
              >
                <Download aria-hidden="true" />
                Export
              </BlockButton>
            </div>
          </div>

          {/* Scrollable Bjork Main Workspace (Zero Footer) */}
          <main
            ref={mainRef}
            className="@container/main min-h-0 flex-1 overflow-y-auto overscroll-contain"
          >
            <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-4 px-3 pb-10 pt-5 @3xl:gap-5 @3xl:px-6 @3xl:pt-6">
              {children}
            </div>
          </main>
        </div>

        {narrow && (
          <BlockDrawer
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            label="Navigation"
          >
            {sidebarContent("drawer")}
          </BlockDrawer>
        )}

        {/* Bjork Toast Notifications */}
        {toasts.length > 0 && (
          <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
            {toasts.map((t) => (
              <div
                key={t.id}
                className="pointer-events-auto flex items-center gap-2 rounded-[11px] border border-[color:var(--bjork-border)] bg-[var(--bjork-menu)] px-3.5 py-2.5 text-[12.5px] font-medium text-[color:var(--bjork-text)] shadow-[var(--bjork-shadow-menu)] backdrop-blur-xl"
              >
                <span className="inline-grid size-5 place-items-center rounded-full bg-[var(--blk-success-soft)] text-[color:var(--blk-success)]">
                  <Check className="size-3" aria-hidden="true" />
                </span>
                {t.text}
              </div>
            ))}
          </div>
        )}

        {region}
      </div>
    </AdminConsoleContext.Provider>
  );
}
