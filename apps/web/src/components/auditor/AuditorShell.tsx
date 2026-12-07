"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareWarning,
  PenSquare,
  Plus,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { AuditorFooter } from "@/components/auditor/AuditorFooter";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { label: "Studio Overview", href: "/auditor/dashboard", icon: LayoutDashboard },
  { label: "Articles & Drafts", href: "/auditor/articles", icon: FileText },
  { label: "New Article", href: "/auditor/articles/new", icon: PenSquare },
  {
    label: "Comments & Escalations",
    href: "/auditor/comments",
    icon: MessageSquareWarning,
  },
];

export function AuditorShell({ children }: { children: React.ReactNode }) {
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

      {/* Fixed Studio Sidebar */}
      <aside
        className={cn(
          "fixed top-0 left-0 z-50 flex h-screen w-64 flex-col bg-[var(--bg-brand-navy)] text-slate-200 transition-transform duration-200 lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="h-1 w-full bg-gradient-to-r from-[#175a67] via-[#60a5fa] to-[#c81e2b]" />

        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          <div className="flex items-center gap-2.5">
            <BrandLogo href="/auditor/dashboard" surface="dark" size="sm" />
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-4 pt-4">
          <div className="rounded-xl border border-white/10 bg-white/5 p-3 space-y-1.5">
            <p className="text-[10px] font-bold tracking-wider text-teal-300 uppercase">
              Auditor Scope
            </p>
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold">
                Technology
              </span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold">
                Science
              </span>
            </div>
          </div>
        </div>

        <nav aria-label="Auditor studio navigation" className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/auditor/dashboard" &&
                pathname.startsWith(item.href) &&
                item.href !== "/auditor/articles");
            const isExactArticles =
              item.href === "/auditor/articles" && pathname === "/auditor/articles";
            const isActive = active || isExactArticles;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-[#175a67] text-white shadow-sm"
                    : "text-slate-300 hover:bg-white/8 hover:text-white",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3 space-y-2">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#175a67] text-xs font-bold text-white">
              TS
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                Tech by Sanskar
              </p>
              <p className="truncate text-[10px] text-slate-400">
                Assigned Auditor
              </p>
            </div>
          </div>
          <Link
            href="/auditor/login"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-white/8 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-[var(--brand-crimson)] hover:text-white transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </Link>
        </div>
      </aside>

      {/* Main Content + Exclusive Meridian-Adapted Footer */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open studio navigation"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[var(--text-primary)]">
                Auditor Studio
              </span>
              <Badge tone="teal">Editorial Publisher</Badge>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link href="/auditor/articles/new">
              <Button size="sm" variant="teal" iconLeft={<Plus />}>
                New Article
              </Button>
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>

        <AuditorFooter />
      </div>
    </div>
  );
}
