"use client";

import * as React from "react";
import {
  Bell,
  BellOff,
  CheckCircle2,
  Laptop,
  Mail,
  MonitorSmartphone,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  apiClient,
  type PushPreferenceState,
  type PushStatusData,
  type PushSubscriptionDeviceView,
} from "@/lib/api-client";
import {
  getCurrentBrowserSubscription,
  getNotificationPermission,
  isWebPushSupported,
  subscribeBrowserToPush,
  unsubscribeBrowserFromPush,
  type BrowserPermissionState,
} from "@/lib/web-push";

interface NotificationSettingsPanelProps {
  isAuthenticated: boolean;
  isReaderRole: boolean;
}

const DEFAULT_PREFS: PushPreferenceState = {
  pushEnabled: true,
  emailEnabled: true,
  inAppEnabled: true,
  breakingNewsEnabled: true,
  articlePublishedEnabled: true,
  categoryUpdatesEnabled: true,
  weeklyDigestEnabled: false,
};

function ToggleRow({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          {label}
        </p>
        {description && (
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {description}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          checked
            ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]"
            : "border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-5" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

export function NotificationSettingsPanel({
  isAuthenticated,
  isReaderRole,
}: NotificationSettingsPanelProps) {
  const [supported, setSupported] = React.useState(true);
  const [permission, setPermission] =
    React.useState<BrowserPermissionState>("default");
  const [browserSubscribed, setBrowserSubscribed] = React.useState(false);
  const [statusData, setStatusData] = React.useState<PushStatusData | null>(
    null,
  );
  const [prefs, setPrefs] = React.useState<PushPreferenceState>(DEFAULT_PREFS);
  const [devices, setDevices] = React.useState<PushSubscriptionDeviceView[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [busyAction, setBusyAction] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    tone: "info" | "error";
    text: string;
  } | null>(null);

  const loadState = React.useCallback(async () => {
    const sup = isWebPushSupported();
    setSupported(sup);
    setPermission(getNotificationPermission());

    if (sup) {
      const sub = await getCurrentBrowserSubscription();
      setBrowserSubscribed(Boolean(sub));
    } else {
      setBrowserSubscribed(false);
    }

    if (!isAuthenticated || !isReaderRole) return;

    setLoading(true);
    try {
      const status = await apiClient.push.status();
      setStatusData(status);
      setPrefs(status.preferences);
      setDevices(status.devices);
    } catch {
      // Keep default preference toggles visible if offline
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, isReaderRole]);

  React.useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleEnablePush = async () => {
    setBusyAction(true);
    setFeedback(null);
    try {
      const res = await subscribeBrowserToPush();
      setPermission(res.permission);
      if (res.subscribed) {
        setBrowserSubscribed(true);
        await apiClient.push
          .updatePreferences({ pushEnabled: true })
          .catch(() => undefined);
        setFeedback({
          tone: "info",
          text: "Browser push notifications enabled on this device.",
        });
        await loadState();
      } else {
        setFeedback({
          tone: "error",
          text:
            res.error ??
            "Could not enable browser push notifications.",
        });
      }
    } catch (err) {
      setFeedback({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to enable browser push notifications.",
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleDisableThisDevice = async () => {
    setBusyAction(true);
    setFeedback(null);
    try {
      await unsubscribeBrowserFromPush();
      setBrowserSubscribed(false);
      await apiClient.push
        .updatePreferences({ pushEnabled: false })
        .catch(() => undefined);
      setFeedback({
        tone: "info",
        text: "Browser push notifications disabled for this device.",
      });
      await loadState();
    } catch (err) {
      setFeedback({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to disable push notifications.",
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleUpdatePref = async (
    patch: Partial<PushPreferenceState>,
  ) => {
    const prev = prefs;
    setPrefs((curr) => ({ ...curr, ...patch }));
    setFeedback(null);
    try {
      const updated = await apiClient.push.updatePreferences(patch);
      setPrefs(updated);
    } catch {
      setPrefs(prev);
      setFeedback({
        tone: "error",
        text: "Could not save notification preference. Please try again.",
      });
    }
  };

  const handleRemoveDevice = async (deviceId: string) => {
    setBusyAction(true);
    setFeedback(null);
    try {
      await apiClient.push.removeDevice(deviceId);
      setDevices((prev) => prev.filter((d) => d.id !== deviceId));
      const remaining = devices.length - 1;
      if (remaining <= 0 && browserSubscribed) {
        await unsubscribeBrowserFromPush().catch(() => undefined);
        setBrowserSubscribed(false);
      }
      setFeedback({ tone: "info", text: "Registered device removed." });
      await loadState();
    } catch {
      setFeedback({ tone: "error", text: "Could not remove device." });
    } finally {
      setBusyAction(false);
    }
  };

  const handleRemoveAllDevices = async () => {
    setBusyAction(true);
    setFeedback(null);
    try {
      await apiClient.push.removeAllDevices();
      await unsubscribeBrowserFromPush().catch(() => undefined);
      setBrowserSubscribed(false);
      setDevices([]);
      setFeedback({
        tone: "info",
        text: "All registered push devices have been removed.",
      });
      await loadState();
    } catch {
      setFeedback({
        tone: "error",
        text: "Could not remove registered devices.",
      });
    } finally {
      setBusyAction(false);
    }
  };

  if (!isAuthenticated || !isReaderRole) {
    return null;
  }

  return (
    <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            Notification Preferences
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Control Browser Web Push, In-App Alerts, and Email delivery across your devices.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={browserSubscribed && prefs.pushEnabled ? "success" : "neutral"}>
            {browserSubscribed && prefs.pushEnabled
              ? "Push Active Here"
              : "Push Off Here"}
          </Badge>
          {statusData && (
            <Badge tone="navy">
              {devices.length} {devices.length === 1 ? "Device" : "Devices"}
            </Badge>
          )}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-md border px-3.5 py-2.5 text-xs font-medium ${
            feedback.tone === "error"
              ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300"
              : "border-[var(--brand-primary)]/35 bg-[var(--brand-primary)]/5 text-[var(--brand-primary)]"
          }`}
        >
          {feedback.tone === "error" ? (
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Browser Notifications Master Control */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Browser Notifications
        </h3>
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-bold text-[var(--text-primary)]">
                Enable browser push notifications
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Receive updates from TrendingLines even when the website is not open.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!browserSubscribed ? (
                <Button
                  size="sm"
                  variant="crimson"
                  disabled={!supported || busyAction || permission === "denied"}
                  iconLeft={<Bell />}
                  onClick={() => void handleEnablePush()}
                >
                  {busyAction ? "Enabling..." : "Enable Notifications"}
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busyAction}
                  iconLeft={<BellOff />}
                  onClick={() => void handleDisableThisDevice()}
                >
                  {busyAction ? "Disabling..." : "Disable on This Device"}
                </Button>
              )}
            </div>
          </div>

          {!supported && (
            <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
              Web Push is not supported in this browser or context (HTTPS or localhost is required).
            </p>
          )}
          {supported && permission === "denied" && (
            <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
              Notifications are currently blocked in your browser settings. Click the lock/site-info icon next to the URL bar, set Notifications to &quot;Allow&quot;, and reload this page.
            </p>
          )}
        </div>
      </div>

      {/* Notification Channels */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Notification Channels
        </h3>
        <div className="grid gap-3 md:grid-cols-3">
          <ToggleRow
            label="In-App Notifications"
            description="Show alerts inside the TrendingLines bell menu."
            checked={prefs.inAppEnabled}
            disabled={loading}
            onChange={(next) => void handleUpdatePref({ inAppEnabled: next })}
          />
          <ToggleRow
            label="Browser Push"
            description="Deliver instant desktop/mobile browser alerts."
            checked={prefs.pushEnabled}
            disabled={loading}
            onChange={(next) => void handleUpdatePref({ pushEnabled: next })}
          />
          <ToggleRow
            label="Email Notifications"
            description="Send digest & breaking emails via Resend."
            checked={prefs.emailEnabled}
            disabled={loading}
            onChange={(next) => void handleUpdatePref({ emailEnabled: next })}
          />
        </div>
      </div>

      {/* Notification Categories / Scenarios */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Notification Categories
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <ToggleRow
            label="Breaking News"
            description="High-priority urgent alerts flagged by editorial desks."
            checked={prefs.breakingNewsEnabled}
            disabled={loading}
            onChange={(next) =>
              void handleUpdatePref({ breakingNewsEnabled: next })
            }
          />
          <ToggleRow
            label="New Articles"
            description="New publications from reporters and desks you follow."
            checked={prefs.articlePublishedEnabled}
            disabled={loading}
            onChange={(next) =>
              void handleUpdatePref({ articlePublishedEnabled: next })
            }
          />
          <ToggleRow
            label="Followed Categories"
            description="Updates for subscribed categories and exam boards."
            checked={prefs.categoryUpdatesEnabled}
            disabled={loading}
            onChange={(next) =>
              void handleUpdatePref({ categoryUpdatesEnabled: next })
            }
          />
          <ToggleRow
            label="Weekly Digest"
            description="Optional curated weekly roundup summary."
            checked={prefs.weeklyDigestEnabled}
            disabled={loading}
            onChange={(next) =>
              void handleUpdatePref({ weeklyDigestEnabled: next })
            }
          />
        </div>
      </div>

      {/* Registered Devices */}
      <div className="space-y-3 border-t border-[var(--border-subtle)] pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <MonitorSmartphone className="h-3.5 w-3.5" aria-hidden="true" />
              Registered Devices
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Browsers and devices authorized to receive push alerts for your account.
            </p>
          </div>
          {devices.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              disabled={busyAction}
              iconLeft={<Trash2 />}
              onClick={() => void handleRemoveAllDevices()}
            >
              Remove All Devices
            </Button>
          )}
        </div>

        {devices.length === 0 ? (
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--text-muted)] flex items-center gap-2">
            <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              No browser devices are registered yet. Click &quot;Enable Notifications&quot; above to add this browser.
            </span>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            {devices.map((dev) => (
              <div
                key={dev.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <Laptop
                    className="h-4 w-4 shrink-0 text-[var(--brand-primary)]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {dev.deviceLabel}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Subscribed{" "}
                      {new Date(dev.createdAt).toLocaleDateString("en-IN")}
                      {dev.lastUsedAt
                        ? ` · Last active ${new Date(dev.lastUsedAt).toLocaleDateString("en-IN")}`
                        : ""}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busyAction}
                  onClick={() => void handleRemoveDevice(dev.id)}
                >
                  Remove Device
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
