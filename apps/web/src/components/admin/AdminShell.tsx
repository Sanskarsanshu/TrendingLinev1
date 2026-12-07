"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ExternalLink,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  ScrollText,
  ShieldAlert,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { cn } from "@/lib/utils";

const ADMIN_NAV = [
  { label: "Command Overview", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Auditor Management", href: "/admin/auditors", icon: UserCog },
  { label: "Reader Accounts", href: "/admin/readers", icon: Users },
  { label: "Moderation Center", href: "/admin/moderation", icon: ShieldAlert },
  { label: "Advertisements", href: "/admin/advertisements", icon: Megaphone },
  { label: "Audit Logs", href: "/admin/audit-logs", icon: ScrollText },
  { label: "MFA & Security", href: "/admin/security", icon: KeyRound },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/55 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Fixed Super Admin Sidebar */}
      <aside
        className={cn(
          "fixed top-0 left-0 z-50 flex h-screen w-64 flex-col bg-[var(--bg-brand-navy)] text-slate-200 transition-transform duration-200 lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="h-1 w-full bg-gradient-to-r from-[#c81e2b] via-[#175a67] to-[#60a5fa]" />

        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          <BrandLogo href="/admin/dashboard" surface="dark" size="sm" />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close admin sidebar"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Super Admin navigation" className="flex-1 space-y-1 px-3 py-4">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-[var(--brand-crimson)] text-white shadow-sm"
                    : "text-slate-300 hover:bg-white/8 hover:text-white",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="pt-4 mt-4 border-t border-white/10">
            <Link
              href="/"
              className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/8 hover:text-white"
            >
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>View Public Site</span>
            </Link>
          </div>
        </nav>

        <div className="border-t border-white/10 p-3 space-y-2">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-crimson)] text-xs font-bold text-white">
              SA
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                Sanskriti
              </p>
              <p className="truncate text-[10px] text-slate-400">
                Single SUPER_ADMIN
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 px-2 py-1">
            <span className="text-[11px] font-medium text-slate-400">
              Appearance
            </span>
            <ThemeToggle className="border-white/15 bg-white/5 text-slate-200 hover:bg-white/15" />
          </div>
          <Link
            href="/admin/login"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-white/8 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-[var(--brand-crimson)] hover:text-white transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </Link>
        </div>
      </aside>

      {/* Main Content (header & footer intentionally omitted for Admin console focus) */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64 min-w-0">
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open admin navigation"
          className="fixed top-3.5 left-3.5 z-30 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 shadow-md backdrop-blur-xs lg:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        <main className="flex-1 p-4 pt-16 sm:p-6 lg:p-8 lg:pt-8">{children}</main>
      </div>
    </div>
  );
}
