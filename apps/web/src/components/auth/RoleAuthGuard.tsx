"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { UserRole } from "@trendinglines/shared-types";
import { ArrowRight, Loader2, LogOut, ShieldAlert, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export interface RoleAuthGuardProps {
  allowedRoles: UserRole[];
  loginPath: "/admin/login" | "/auditor/login";
  portalLabel: string;
  requirePasswordChangePath?: string;
  children: React.ReactNode;
}

function defaultHomeForRole(role: UserRole): { href: string; label: string } {
  switch (role) {
    case "SUPER_ADMIN":
      return { href: "/admin/dashboard", label: "Go to Admin Console" };
    case "AUDITOR":
      return { href: "/auditor/dashboard", label: "Go to Auditor Studio" };
    default:
      return { href: "/account", label: "Go to Reader Account" };
  }
}

export function RoleAuthGuard({
  allowedRoles,
  loginPath,
  portalLabel,
  requirePasswordChangePath,
  children,
}: RoleAuthGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const [signingOut, setSigningOut] = React.useState(false);

  const isAuthorized = Boolean(
    !isLoading && isAuthenticated && user && allowedRoles.includes(user.role),
  );

  React.useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated || !user) {
      if (typeof document !== "undefined") {
        document.cookie = "tl_csrf=; path=/; max-age=0; samesite=lax";
      }
      const nextParam = pathname ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`${loginPath}${nextParam}`);
      return;
    }

    if (
      allowedRoles.includes(user.role) &&
      user.role !== "SUPER_ADMIN" &&
      requirePasswordChangePath &&
      user.mustChangePassword &&
      pathname !== requirePasswordChangePath
    ) {
      router.replace(`${requirePasswordChangePath}?requirePasswordChange=1`);
    }
  }, [
    isLoading,
    isAuthenticated,
    user,
    allowedRoles,
    loginPath,
    pathname,
    requirePasswordChangePath,
    router,
  ]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] px-4 flex items-center justify-center">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-primary)]">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          </div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Protected Workspace
          </p>
          <h1 className="mt-2 text-lg font-semibold text-[var(--text-primary)]">
            Verifying {portalLabel} session&hellip;
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            Checking authenticated credentials and role permissions before loading
            this console.
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    const nextParam = pathname ? `?next=${encodeURIComponent(pathname)}` : "";
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] px-4 flex items-center justify-center">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-primary)]">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            Redirecting to {portalLabel} sign-in&hellip;
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            Authentication is required to access {portalLabel}.
          </p>
          <div className="mt-5">
            <Link
              href={`${loginPath}${nextParam}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
            >
              Continue to Sign In
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    const destination = defaultHomeForRole(user.role);
    const handleSwitchAccount = async () => {
      setSigningOut(true);
      try {
        await logout();
        router.replace(loginPath);
      } finally {
        setSigningOut(false);
      }
    };

    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] px-4 flex items-center justify-center">
        <div className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 shadow-lg">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-500/12 text-red-600 dark:text-red-400">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="danger">403 Access Restricted</Badge>
                <Badge tone="neutral">{user.role}</Badge>
              </div>
              <h1 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
                {portalLabel} requires elevated permissions
              </h1>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                You are currently signed in as{" "}
                <span className="font-semibold text-[var(--text-primary)]">
                  {user.name}
                </span>{" "}
                ({user.email}), which does not have permission to view{" "}
                {portalLabel}.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-5">
            <Link
              href={destination.href}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
            >
              {destination.label}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Button
              type="button"
              variant="crimson"
              size="sm"
              loading={signingOut}
              onClick={() => void handleSwitchAccount()}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out &amp; Switch Account
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
