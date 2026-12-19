"use client";

import * as React from "react";
import type { EditorPermissionKey } from "@trendinglines/shared-types";
import {
  apiClient,
  setAccessToken,
  tryRefreshToken,
  type AuthUserSummary,
  type LoginResponse,
} from "@/lib/api-client";
import { getCurrentBrowserSubscription } from "@/lib/web-push";

interface AuthContextValue {
  user: AuthUserSummary | null;
  permissions: EditorPermissionKey[];
  assignedCategories: Array<{ id: string; name: string; slug: string }>;
  oauthAccounts: Array<{ provider: string; providerEmail: string | null }>;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: {
    email: string;
    password: string;
    mfaCode?: string;
  }) => Promise<LoginResponse>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
  }) => Promise<{ user: AuthUserSummary; verificationQueued: boolean }>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

function clearClientCsrfCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = "tl_csrf=; path=/; max-age=0; samesite=lax";
}

function ensureClientCsrfCookie(token?: string): void {
  if (typeof document === "undefined" || !token) return;
  const hasCsrf = document.cookie
    .split("; ")
    .some((row) => row.startsWith("tl_csrf=") && row.length > "tl_csrf=".length);
  if (!hasCsrf) {
    const secureFlag =
      typeof window !== "undefined" && window.location.protocol === "https:"
        ? "; secure"
        : "";
    document.cookie = `tl_csrf=${encodeURIComponent(token)}; path=/; samesite=lax${secureFlag}`;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<AuthUserSummary | null>(null);
  const [permissions, setPermissions] = React.useState<EditorPermissionKey[]>([]);
  const [assignedCategories, setAssignedCategories] = React.useState<
    Array<{ id: string; name: string; slug: string }>
  >([]);
  const [oauthAccounts, setOauthAccounts] = React.useState<
    Array<{ provider: string; providerEmail: string | null }>
  >([]);
  const [isLoading, setIsLoading] = React.useState(true);

  const loadMe = React.useCallback(async () => {
    try {
      const me = await apiClient.auth.me();
      setUser({
        id: me.id,
        name: me.name,
        email: me.email,
        role: me.role,
        status: me.status,
        designation: me.designation,
        bio: me.bio,
        profileImageUrl: me.profileImageUrl,
        mfaEnabled: me.mfaEnabled,
        mustChangePassword: me.mustChangePassword,
      });
      setPermissions(me.permissions ?? []);
      setAssignedCategories(me.assignedCategories ?? []);
      setOauthAccounts(me.oauthAccounts ?? []);
    } catch {
      setUser(null);
      setPermissions([]);
      setAssignedCategories([]);
      setOauthAccounts([]);
    }
  }, []);

  const refreshSession = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const ok = await tryRefreshToken();
      if (ok) {
        await loadMe();
      } else {
        clearClientCsrfCookie();
        setUser(null);
        setPermissions([]);
        setAssignedCategories([]);
        setOauthAccounts([]);
      }
    } finally {
      setIsLoading(false);
    }
  }, [loadMe]);

  React.useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = React.useCallback(
    async (payload: { email: string; password: string; mfaCode?: string }) => {
      const res = await apiClient.auth.login(payload);
      if (res.accessToken && !res.requiresMfa) {
        ensureClientCsrfCookie(res.csrfToken);
        await loadMe();
      }
      return res;
    },
    [loadMe],
  );

  const register = React.useCallback(
    async (payload: { name: string; email: string; password: string }) => {
      return apiClient.auth.register(payload);
    },
    [],
  );

  const logout = React.useCallback(async () => {
    let pushEndpoint: string | undefined;
    try {
      const sub = await getCurrentBrowserSubscription();
      if (sub) {
        pushEndpoint = sub.endpoint;
        await apiClient.auth.logout(pushEndpoint);
        await sub.unsubscribe().catch(() => false);
      } else {
        await apiClient.auth.logout();
      }
    } catch {
      // Session may already be revoked (e.g. after logout-all or account anonymization)
    } finally {
      clearClientCsrfCookie();
      setAccessToken(null);
      setUser(null);
      setPermissions([]);
      setAssignedCategories([]);
      setOauthAccounts([]);
    }
  }, []);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      permissions,
      assignedCategories,
      oauthAccounts,
      isAuthenticated: Boolean(user),
      isLoading,
      login,
      register,
      logout,
      refreshSession,
    }),
    [
      user,
      permissions,
      assignedCategories,
      oauthAccounts,
      isLoading,
      login,
      register,
      logout,
      refreshSession,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
