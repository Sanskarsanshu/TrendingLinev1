"use client";

import * as React from "react";
import { Bell, X } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { Button } from "@/components/ui/Button";
import { apiClient } from "@/lib/api-client";
import {
  getCurrentBrowserSubscription,
  getNotificationPermission,
  isWebPushSupported,
  subscribeBrowserToPush,
} from "@/lib/web-push";

const PROMPT_DISMISS_KEY = "tl_push_prompt_dismissed_v1";

export function PushPermissionPrompt() {
  const { user, isAuthenticated } = useAuth();
  const [visible, setVisible] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [deniedHelp, setDeniedHelp] = React.useState(false);

  React.useEffect(() => {
    if (!isAuthenticated || user?.role !== "READER") {
      setVisible(false);
      return;
    }
    if (!isWebPushSupported()) return;

    const permission = getNotificationPermission();
    if (permission !== "default") return;

    try {
      if (window.localStorage.getItem(PROMPT_DISMISS_KEY) === "1") {
        return;
      }
    } catch {
      // Ignore storage access restriction
    }

    let cancelled = false;
    void (async () => {
      try {
        const [config, existingSub] = await Promise.all([
          apiClient.push.config(),
          getCurrentBrowserSubscription(),
        ]);
        if (!cancelled && config.enabled && !existingSub) {
          setVisible(true);
        }
      } catch {
        // Keep hidden silently when push config cannot be loaded
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user?.role]);

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(PROMPT_DISMISS_KEY, "1");
    } catch {
      // Ignore storage access restriction
    }
    setVisible(false);
  };

  const handleEnable = async () => {
    setBusy(true);
    setStatusMessage(null);
    setDeniedHelp(false);
    try {
      const result = await subscribeBrowserToPush();
      if (result.subscribed) {
        setStatusMessage("Browser notifications enabled on this device.");
        window.setTimeout(() => setVisible(false), 1800);
        return;
      }

      if (result.permission === "denied") {
        setDeniedHelp(true);
        setStatusMessage(
          result.error ??
            "Notifications are blocked by your browser. Click the lock/tune icon beside the address bar to allow notifications.",
        );
      } else {
        setStatusMessage(
          result.error ?? "Could not enable notifications right now.",
        );
      }
    } catch (err) {
      setStatusMessage(
        err instanceof Error
          ? err.message
          : "Failed to register push notifications.",
      );
    } finally {
      setBusy(false);
    }
  };

  if (!visible) return null;

  return (
    <aside
      aria-label="Enable browser push notifications"
      className="fixed bottom-4 right-4 z-50 w-[calc(100%-2rem)] max-w-sm rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xl"
    >
      <div className="flex items-start gap-3">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--brand-crimson)]/10 text-[var(--brand-crimson)]">
          <Bell className="h-4 w-4" aria-hidden="true" />
        </span>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              Stay Updated with TrendingLines
            </h2>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss notification prompt"
              className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Get breaking news and important updates directly on your device.
          </p>

          {statusMessage && (
            <p
              className={`pt-1 text-xs font-medium ${
                deniedHelp
                  ? "text-amber-700 dark:text-amber-300"
                  : "text-[var(--brand-primary)]"
              }`}
            >
              {statusMessage}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Button
              size="sm"
              variant="crimson"
              disabled={busy}
              onClick={() => void handleEnable()}
            >
              {busy ? "Enabling..." : "Enable Notifications"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={handleDismiss}
            >
              Maybe Later
            </Button>
          </div>
        </div>
      </div>
    </aside>
  );
}
