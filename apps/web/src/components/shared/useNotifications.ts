"use client";

import * as React from "react";
import type { UserRole } from "@trendinglines/shared-types";
import { useAuth } from "@/components/shared/AuthProvider";
import { apiClient } from "@/lib/api-client";

export interface InAppNotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
  article?: {
    id: string;
    title: string;
    slug: string;
    primaryCategory: { slug: string };
  } | null;
}

const NOTIFICATIONS_SYNC_EVENT = "tl:notifications-sync";

function broadcastNotificationSync() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_SYNC_EVENT));
  }
}

export function triggerNotificationsSync() {
  broadcastNotificationSync();
}

export function formatNotificationAge(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

export function resolveNotificationHref(
  item: InAppNotificationItem,
  role?: UserRole,
): string {
  const articleHref =
    item.article?.slug && item.article.primaryCategory?.slug
      ? `/articles/${item.article.primaryCategory.slug}/${item.article.slug}`
      : null;

  switch (item.type) {
    case "ARTICLE_PUBLISHED":
    case "SCHEDULED_ARTICLE_PUBLISHED":
    case "ARTICLE_PUBLISHED_GLOBAL":
      return articleHref ?? (role === "SUPER_ADMIN" ? "/admin/dashboard" : role === "EDITOR" ? "/editor/articles" : "/");
    case "COMMENT_REPLY":
    case "COMMENT_LIKED":
      return articleHref ? `${articleHref}#comments` : "/account";
    case "COMMENT_STATUS_CHANGED":
      return articleHref ?? "/account";
    case "ARTICLE_COMMENT_RECEIVED":
    case "CONTENT_FLAGGED":
      return role === "EDITOR"
        ? "/editor/comments"
        : role === "SUPER_ADMIN"
          ? "/admin/moderation"
          : (articleHref ?? "/account");
    case "ESCALATION_RESOLVED":
      return "/editor/comments";
    case "EDITOR_SCOPE_UPDATED":
      return "/editor/profile";
    case "ADMIN_ARTICLE_ACTION":
      return item.article?.id
        ? `/editor/articles/${item.article.id}/edit`
        : "/editor/articles";
    case "MODERATION_ESCALATION":
    case "ARTICLE_REPORT_FILED":
    case "COMMENT_REPORT_FILED":
      return "/admin/moderation";
    case "EDITOR_INVITE_ACCEPTED":
      return "/admin/editors";
    case "EMAIL_DELIVERY_FAILED":
      return "/admin/audit-logs";
    case "REPORT_RESOLVED":
    case "ACCOUNT_WELCOME":
      return "/account";
    case "SECURITY_ALERT":
      if (role === "SUPER_ADMIN") return "/admin/security";
      if (role === "EDITOR") return "/editor/profile";
      return "/account";
    default: {
      if (item.type.startsWith("GOVT_")) {
        const match = item.body.match(/\(\/govt-jobs\/([a-z0-9-]+)\)/i);
        if (match?.[1]) return `/govt-jobs/${match[1]}`;
        return "/categories/government-jobs";
      }
      if (role === "SUPER_ADMIN") return "/admin/dashboard";
      if (role === "EDITOR") return "/editor/dashboard";
      return articleHref ?? "/account";
    }
  }
}

export function useNotifications(limit = 20) {
  const { isAuthenticated, user } = useAuth();
  const [items, setItems] = React.useState<InAppNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [loading, setLoading] = React.useState(false);

  const fetchNotifications = React.useCallback(async () => {
    if (!isAuthenticated) {
      setItems([]);
      setUnreadCount(0);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.reader.listNotifications(1, limit);
      setItems(res.items);
      setUnreadCount(res.unreadCount);
    } catch {
      // Keep current notifications visible on transient network blips
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, limit]);

  React.useEffect(() => {
    void fetchNotifications();
  }, [fetchNotifications]);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    const onFocus = () => {
      if (!document.hidden) {
        void fetchNotifications();
      }
    };
    const onSync = () => {
      void fetchNotifications();
    };
    const interval = window.setInterval(() => {
      if (!document.hidden) {
        void fetchNotifications();
      }
    }, 25_000);

    window.addEventListener("focus", onFocus);
    window.addEventListener(NOTIFICATIONS_SYNC_EVENT, onSync);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener(NOTIFICATIONS_SYNC_EVENT, onSync);
    };
  }, [isAuthenticated, fetchNotifications]);

  const markRead = React.useCallback(async (id: string) => {
    let wasUnread = false;
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === id && !item.readAt) {
          wasUnread = true;
          return { ...item, readAt: new Date().toISOString() };
        }
        return item;
      }),
    );
    if (wasUnread) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    try {
      await apiClient.reader.markNotificationRead(id);
      broadcastNotificationSync();
    } catch {
      void fetchNotifications();
    }
  }, [fetchNotifications]);

  const markAllRead = React.useCallback(async () => {
    const now = new Date().toISOString();
    setItems((prev) =>
      prev.map((item) => (item.readAt ? item : { ...item, readAt: now })),
    );
    setUnreadCount(0);
    try {
      await apiClient.reader.markAllNotificationsRead();
      broadcastNotificationSync();
    } catch {
      void fetchNotifications();
    }
  }, [fetchNotifications]);

  const removeNotification = React.useCallback(
    async (id: string) => {
      let wasUnread = false;
      setItems((prev) => {
        const target = prev.find((item) => item.id === id);
        if (target && !target.readAt) wasUnread = true;
        return prev.filter((item) => item.id !== id);
      });
      if (wasUnread) {
        setUnreadCount((c) => Math.max(0, c - 1));
      }
      try {
        await apiClient.reader.deleteNotification(id);
        broadcastNotificationSync();
      } catch {
        void fetchNotifications();
      }
    },
    [fetchNotifications],
  );

  return {
    items,
    unreadCount,
    loading,
    role: user?.role,
    refresh: fetchNotifications,
    markRead,
    markAllRead,
    removeNotification,
  };
}
