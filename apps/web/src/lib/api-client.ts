import type {
  AdPlacementSlot,
  ApiErrorDetail,
  ApiErrorResponse,
  ApiSuccessResponse,
  EditorPermissionKey,
  GovtNoticeType,
  GovtPublicationStatus,
  GovtSourceType,
  GovtSyncStatus,
  GovtVerificationStatus,
  PaginationMeta,
  UserRole,
} from "@trendinglines/shared-types";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

export const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, "");

export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }
  if (trimmed.startsWith("/")) {
    return `${API_ORIGIN}${trimmed}`;
  }
  return `${API_ORIGIN}/${trimmed}`;
}

let inMemoryAccessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

function readCsrfCookie(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith("tl_csrf="));
  if (!match) return null;
  return decodeURIComponent(match.split("=").slice(1).join("="));
}

export class ApiClientError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly details?: ApiErrorDetail[],
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipAuthRefresh?: boolean;
  includeCsrf?: boolean;
  keepalive?: boolean;
}

async function rawFetch<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T; meta?: PaginationMeta }> {
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const headers = new Headers(options.headers);
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;

  if (!isFormData && options.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (inMemoryAccessToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${inMemoryAccessToken}`);
  }

  if (options.includeCsrf) {
    const csrf = readCsrfCookie();
    if (csrf) {
      headers.set("X-CSRF-Token", csrf);
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      credentials: "include",
      body:
        options.body !== undefined
          ? isFormData
            ? (options.body as FormData)
            : JSON.stringify(options.body)
          : undefined,
    });
  } catch (err) {
    throw new ApiClientError(
      "NETWORK_UNAVAILABLE",
      err instanceof Error ? err.message : "Backend API is unreachable.",
      0,
    );
  }

  if (
    response.status === 401 &&
    !options.skipAuthRefresh &&
    !path.startsWith("/auth/refresh") &&
    !path.startsWith("/auth/login")
  ) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      return rawFetch<T>(path, { ...options, skipAuthRefresh: true });
    }
  }

  if (response.status === 204) {
    return { data: null as T };
  }

  const text = await response.text();
  let parsed: ApiSuccessResponse<T> | ApiErrorResponse | null = null;
  if (text) {
    try {
      parsed = JSON.parse(text) as ApiSuccessResponse<T> | ApiErrorResponse;
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const errPayload = parsed && "error" in parsed ? parsed.error : null;
    throw new ApiClientError(
      errPayload?.code ?? `HTTP_${response.status}`,
      errPayload?.message ?? response.statusText ?? "Request failed.",
      response.status,
      errPayload?.details,
    );
  }

  if (parsed && "success" in parsed && parsed.success) {
    return { data: parsed.data, meta: parsed.meta };
  }

  return { data: parsed as T };
}

export async function tryRefreshToken(): Promise<boolean> {
  try {
    const csrf = readCsrfCookie();
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(csrf ? { "X-CSRF-Token": csrf } : {}),
      },
    });
    if (!res.ok) {
      inMemoryAccessToken = null;
      return false;
    }
    const json = (await res.json()) as ApiSuccessResponse<{
      accessToken: string;
    }>;
    if (json?.data?.accessToken) {
      inMemoryAccessToken = json.data.accessToken;
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export interface AuthUserSummary {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status?: string;
  designation?: string | null;
  bio?: string | null;
  profileImageUrl?: string | null;
  mfaEnabled?: boolean;
  mustChangePassword?: boolean;
}

export interface AuthMeResponse extends AuthUserSummary {
  permissions: EditorPermissionKey[];
  assignedCategories: Array<{ id: string; name: string; slug: string }>;
  oauthAccounts?: Array<{ provider: string; providerEmail: string | null }>;
}

export interface LoginResponse {
  accessToken?: string;
  csrfToken?: string;
  user?: AuthUserSummary;
  requiresMfa?: boolean;
  mfaChannel?: "EMAIL_OTP" | "TOTP";
  maskedEmail?: string;
  message?: string;
  mustChangePassword?: boolean;
}

export interface PublicArticleItem {
  id: string;
  title: string;
  slug: string;
  subtitle: string | null;
  excerpt: string | null;
  contentJson: unknown;
  readingTimeMinutes: number;
  isBreaking: boolean;
  isFeatured: boolean;
  publishedAt: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  seoTitle?: string | null;
  metaDescription?: string | null;
  canonicalUrl?: string | null;
  focusKeyword?: string | null;
  author: {
    id: string;
    name: string;
    designation: string | null;
    bio: string | null;
    profileImageUrl: string | null;
    role: UserRole;
  };
  primaryCategory: {
    id: string;
    name: string;
    slug: string;
  };
  featuredImage?: {
    id: string;
    publicUrl: string;
    altText: string | null;
    caption: string | null;
    width: number | null;
    height: number | null;
  } | null;
  tags?: Array<{ id: string; name: string; slug: string }>;
  stats: {
    views: number;
    likes: number;
    bookmarks: number;
    comments: number;
  };
  viewerState?: {
    likedByMe: boolean;
    bookmarkedByMe: boolean;
    followingAuthor: boolean;
  };
}

export interface ActiveAdPlacement {
  id: string;
  title: string;
  creativeUrl: string;
  destinationUrl: string;
  placement: AdPlacementSlot;
  campaign: {
    id: string;
    name: string;
    advertiser: {
      name: string;
      websiteUrl: string | null;
    };
  };
}

export const apiClient = {
  auth: {
    async login(payload: { email: string; password: string; mfaCode?: string }) {
      const res = await rawFetch<LoginResponse>("/auth/login", {
        method: "POST",
        body: payload,
        skipAuthRefresh: true,
      });
      if (res.data.accessToken) {
        setAccessToken(res.data.accessToken);
      }
      return res.data;
    },
    async register(payload: { name: string; email: string; password: string }) {
      const res = await rawFetch<{ user: AuthUserSummary; verificationQueued: boolean }>(
        "/auth/register",
        {
          method: "POST",
          body: payload,
          skipAuthRefresh: true,
        },
      );
      return res.data;
    },
    async verifyEmail(token: string) {
      const res = await rawFetch<{ verified: boolean }>("/auth/verify-email", {
        method: "POST",
        body: { token },
        skipAuthRefresh: true,
      });
      return res.data;
    },
    async forgotPassword(email: string) {
      const res = await rawFetch<{ message: string }>("/auth/forgot-password", {
        method: "POST",
        body: { email },
        skipAuthRefresh: true,
      });
      return res.data;
    },
    async resetPassword(token: string, newPassword: string) {
      const res = await rawFetch<{ reset: boolean }>("/auth/reset-password", {
        method: "POST",
        body: { token, newPassword },
        skipAuthRefresh: true,
      });
      return res.data;
    },
    async changePassword(payload: {
      currentPassword: string;
      newPassword: string;
    }) {
      const res = await rawFetch<{
        changed: boolean;
        revokedOtherSessions: number;
      }>("/auth/change-password", {
        method: "POST",
        body: payload,
      });
      return res.data;
    },
    async logoutAll() {
      try {
        const res = await rawFetch<{ revokedCount: number }>(
          "/auth/logout-all",
          { method: "POST" },
        );
        return res.data;
      } finally {
        setAccessToken(null);
      }
    },
    async acceptEditorInvite(payload: {
      token: string;
      password: string;
      name?: string;
    }) {
      const res = await rawFetch<{ activated: boolean }>(
        "/auth/editor/accept-invite",
        {
          method: "POST",
          body: payload,
          skipAuthRefresh: true,
        },
      );
      return res.data;
    },
    async setupMfa() {
      const res = await rawFetch<{
        otpauthUri: string;
        manualKey: string;
        recoveryCodes: string[];
      }>("/auth/mfa/setup", { method: "POST" });
      return res.data;
    },
    async verifyMfa(code: string) {
      const res = await rawFetch<{ mfaEnabled: boolean; accessToken: string }>(
        "/auth/mfa/verify",
        {
          method: "POST",
          body: { code },
        },
      );
      if (res.data.accessToken) {
        setAccessToken(res.data.accessToken);
      }
      return res.data;
    },
    async toggleEmailOtpMfa(enabled: boolean) {
      const res = await rawFetch<{ mfaEnabled: boolean; channel: "EMAIL_OTP" }>(
        "/auth/mfa/email-otp",
        {
          method: "POST",
          body: { enabled },
        },
      );
      return res.data;
    },
    async providers() {
      const res = await rawFetch<{ googleEnabled: boolean }>("/auth/providers", {
        skipAuthRefresh: true,
      });
      return res.data;
    },
    async me() {
      const res = await rawFetch<AuthMeResponse>("/auth/me");
      return res.data;
    },
    async logout(pushEndpoint?: string) {
      try {
        await rawFetch<unknown>("/auth/logout", {
          method: "POST",
          body: pushEndpoint ? { pushEndpoint } : undefined,
          includeCsrf: true,
          skipAuthRefresh: true,
        });
      } finally {
        setAccessToken(null);
      }
    },
  },

  articles: {
    list: (params?: Record<string, string | number | undefined>) => {
      const qs = new URLSearchParams();
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          if (v !== undefined && v !== "") qs.set(k, String(v));
        }
      }
      const query = qs.toString();
      return rawFetch<PublicArticleItem[]>(`/articles${query ? `?${query}` : ""}`, {
        skipAuthRefresh: true,
      });
    },
    trending: async (limit = 10) => {
      const res = await rawFetch<PublicArticleItem[]>(
        `/articles/trending?limit=${limit}`,
        { skipAuthRefresh: true },
      );
      return res.data;
    },
    recommended: async (limit = 12) => {
      const res = await rawFetch<PublicArticleItem[]>(
        `/articles/recommended?limit=${limit}`,
      );
      return res.data;
    },
    getBySlug: async (slug: string) => {
      const res = await rawFetch<PublicArticleItem>(
        `/articles/${encodeURIComponent(slug)}`,
      );
      return res.data;
    },
    recordView: async (
      id: string,
      payload: { activeReadSecs?: number; progressPct?: number; completed?: boolean },
    ) => {
      const res = await rawFetch<{ recorded: boolean }>(`/articles/${id}/view`, {
        method: "POST",
        body: payload,
        skipAuthRefresh: true,
      });
      return res.data;
    },
    toggleLike: async (id: string) => {
      const res = await rawFetch<{ liked: boolean; likeCount: number }>(
        `/articles/${id}/like`,
        { method: "POST" },
      );
      return res.data;
    },
    toggleBookmark: async (id: string) => {
      const res = await rawFetch<{ bookmarked: boolean }>(
        `/articles/${id}/bookmark`,
        { method: "POST" },
      );
      return res.data;
    },
    report: async (
      id: string,
      payload: { reason: string; description?: string },
    ) => {
      const res = await rawFetch<unknown>(`/articles/${id}/reports`, {
        method: "POST",
        body: payload,
      });
      return res.data;
    },
  },

  categories: {
    list: async () => {
      const res = await rawFetch<
        Array<{
          id: string;
          name: string;
          slug: string;
          description: string | null;
          _count?: { primaryArticles: number };
        }>
      >("/categories", { skipAuthRefresh: true });
      return res.data;
    },
    getBySlug: async (slug: string, page = 1) => {
      const res = await rawFetch<{
        category: { id: string; name: string; slug: string; description: string | null };
        articles: PublicArticleItem[];
        meta: PaginationMeta;
      }>(`/categories/${encodeURIComponent(slug)}?page=${page}`, {
        skipAuthRefresh: true,
      });
      return res.data;
    },
  },

  search: {
    query: (q: string, category?: string, page = 1) => {
      const qs = new URLSearchParams();
      if (q) qs.set("q", q);
      if (category) qs.set("category", category);
      qs.set("page", String(page));
      return rawFetch<PublicArticleItem[]>(`/search?${qs.toString()}`, {
        skipAuthRefresh: true,
      });
    },
  },

  comments: {
    listForArticle: (articleId: string, page = 1) =>
      rawFetch<
        Array<{
          id: string;
          content: string;
          depth: number;
          createdAt: string;
          likeCount: number;
          likedByMe?: boolean;
          author: {
            id: string;
            name: string;
            role: UserRole;
            designation?: string | null;
            profileImageUrl?: string | null;
          };
          replies: Array<{
            id: string;
            content: string;
            depth: number;
            createdAt: string;
            likeCount: number;
            likedByMe?: boolean;
            author: {
              id: string;
              name: string;
              role: UserRole;
              designation?: string | null;
              profileImageUrl?: string | null;
            };
            replies?: Array<{
              id: string;
              content: string;
              depth: number;
              createdAt: string;
              likeCount: number;
              likedByMe?: boolean;
              author: {
                id: string;
                name: string;
                role: UserRole;
                designation?: string | null;
                profileImageUrl?: string | null;
              };
              replies?: Array<unknown>;
            }>;
          }>;
        }>
      >(`/articles/${articleId}/comments?page=${page}`),
    create: async (articleId: string, content: string) => {
      const res = await rawFetch<unknown>(`/articles/${articleId}/comments`, {
        method: "POST",
        body: { content },
      });
      return res.data;
    },
    reply: async (commentId: string, content: string) => {
      const res = await rawFetch<unknown>(`/comments/${commentId}/replies`, {
        method: "POST",
        body: { content },
      });
      return res.data;
    },
    toggleLike: async (commentId: string) => {
      const res = await rawFetch<{ liked: boolean; likeCount: number }>(
        `/comments/${commentId}/like`,
        { method: "POST" },
      );
      return res.data;
    },
    report: async (
      commentId: string,
      payload: { reason: string; details?: string },
    ) => {
      const res = await rawFetch<unknown>(`/comments/${commentId}/reports`, {
        method: "POST",
        body: payload,
      });
      return res.data;
    },
    update: async (commentId: string, content: string) => {
      const res = await rawFetch<unknown>(`/comments/${commentId}`, {
        method: "PATCH",
        body: { content },
      });
      return res.data;
    },
    remove: async (commentId: string) => {
      const res = await rawFetch<{ deleted: boolean }>(`/comments/${commentId}`, {
        method: "DELETE",
      });
      return res.data;
    },
  },

  reader: {
    getProfile: async () => (await rawFetch<AuthUserSummary>("/users/me/profile")).data,
    updateProfile: async (payload: {
      name?: string;
      designation?: string | null;
      bio?: string | null;
      profileImageUrl?: string | null;
    }) =>
      (
        await rawFetch<AuthUserSummary>("/users/me/profile", {
          method: "PATCH",
          body: payload,
        })
      ).data,
    listSessions: async () =>
      (
        await rawFetch<
          Array<{
            id: string;
            ipHash: string | null;
            userAgent: string | null;
            lastSeenAt: string;
            createdAt: string;
            expiresAt: string;
          }>
        >("/users/me/sessions")
      ).data,
    revokeSession: async (id: string) =>
      (
        await rawFetch<{ revoked: boolean }>(`/users/me/sessions/${id}`, {
          method: "DELETE",
        })
      ).data,
    getInterests: async () =>
      (
        await rawFetch<Array<{ categoryId: string; category: { id: string; name: string; slug: string } }>>(
          "/users/me/interests",
        )
      ).data,
    replaceInterests: async (categoryIds: string[]) =>
      (
        await rawFetch<unknown>("/users/me/interests", {
          method: "PUT",
          body: { categoryIds },
        })
      ).data,
    getBookmarks: (page = 1) =>
      rawFetch<
        Array<{
          articleId: string;
          createdAt: string;
          article: {
            id: string;
            title: string;
            slug: string;
            subtitle: string | null;
            readingTimeMinutes: number;
            primaryCategory: { id: string; name: string; slug: string };
            author: { id: string; name: string };
          };
        }>
      >(`/users/me/bookmarks?page=${page}`),
    getSubscriptions: async () =>
      (
        await rawFetch<{
          categories: Array<{ categoryId: string; category: { id: string; name: string; slug: string } }>;
          creators: Array<{ creatorId: string; creator: { id: string; name: string; designation: string | null } }>;
          preferences: Array<{ channel: string; notificationType: string; enabled: boolean; frequency: string }>;
        }>("/users/me/subscriptions")
      ).data,
    subscribeCategory: async (categoryId: string) =>
      (
        await rawFetch<unknown>("/subscriptions/categories", {
          method: "POST",
          body: { categoryId },
        })
      ).data,
    unsubscribeCategory: async (categoryId: string) =>
      (
        await rawFetch<unknown>(`/subscriptions/categories/${categoryId}`, {
          method: "DELETE",
        })
      ).data,
    subscribeCreator: async (creatorId: string) =>
      (
        await rawFetch<unknown>("/subscriptions/creators", {
          method: "POST",
          body: { creatorId },
        })
      ).data,
    unsubscribeCreator: async (creatorId: string) =>
      (
        await rawFetch<unknown>(`/subscriptions/creators/${creatorId}`, {
          method: "DELETE",
        })
      ).data,
    listNotifications: async (page = 1, limit = 20) =>
      (
        await rawFetch<{
          items: Array<{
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
          }>;
          unreadCount: number;
        }>(`/users/me/notifications?page=${page}&limit=${limit}`)
      ).data,
    markNotificationRead: async (id: string) =>
      (
        await rawFetch<unknown>(`/users/me/notifications/${id}/read`, {
          method: "PATCH",
        })
      ).data,
    markAllNotificationsRead: async () =>
      (
        await rawFetch<{ updated: number }>("/users/me/notifications/read-all", {
          method: "PATCH",
        })
      ).data,
    deleteNotification: async (id: string) =>
      (
        await rawFetch<{ deleted: boolean }>(`/users/me/notifications/${id}`, {
          method: "DELETE",
        })
      ).data,
    updateNotificationPreference: async (payload: {
      channel: "IN_APP" | "EMAIL";
      notificationType: string;
      enabled: boolean;
      frequency: "INSTANT" | "DAILY_DIGEST" | "WEEKLY_DIGEST" | "NONE";
    }) =>
      (
        await rawFetch<unknown>("/users/me/notification-preferences", {
          method: "PATCH",
          body: payload,
        })
      ).data,
    uploadAvatar: async (payload: {
      filename: string;
      mimeType: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
      dataBase64: string;
    }) =>
      (
        await rawFetch<{
          asset: { id: string; publicUrl: string };
          user: { id: string; profileImageUrl: string | null };
        }>("/users/me/avatar", {
          method: "POST",
          body: payload,
        })
      ).data,
    deleteMyAccount: async () =>
      (
        await rawFetch<{ deleted: boolean }>("/users/me", {
          method: "DELETE",
        })
      ).data,
  },

  newsletter: {
    subscribe: async (email: string) =>
      (
        await rawFetch<{ subscribed: boolean; alreadySubscribed: boolean }>(
          "/newsletter/subscribe",
          {
            method: "POST",
            body: { email },
            skipAuthRefresh: true,
          },
        )
      ).data,
  },

  editor: {
    getDashboard: async () =>
      (
        await rawFetch<{
          counts: {
            draft: number;
            scheduled: number;
            published: number;
            totalViews: number;
            openEscalations: number;
            hiddenComments: number;
          };
          assignedCategoryIds: string[];
          permissions: EditorPermissionKey[];
        }>("/editor/dashboard")
      ).data,
    listArticles: (params?: { status?: string; search?: string; page?: number }) => {
      const qs = new URLSearchParams();
      if (params?.status) qs.set("status", params.status);
      if (params?.search) qs.set("search", params.search);
      if (params?.page) qs.set("page", String(params.page));
      return rawFetch<
        Array<{
          id: string;
          title: string;
          slug: string;
          status: string;
          scheduledAt: string | null;
          publishedAt: string | null;
          updatedAt: string;
          readingTimeMinutes: number;
          primaryCategory: { id: string; name: string; slug: string };
          _count: { views: number; likes: number; comments: number };
        }>
      >(`/editor/articles?${qs.toString()}`);
    },
    createArticle: async (
      payload: {
        title: string;
        subtitle?: string | null;
        excerpt?: string | null;
        contentJson: unknown;
        primaryCategoryId: string;
        featuredImageId?: string | null;
        seoTitle?: string | null;
        metaDescription?: string | null;
      },
      options?: { keepalive?: boolean },
    ) =>
      (
        await rawFetch<{ id: string; slug: string; status: string }>(
          "/editor/articles",
          {
            method: "POST",
            body: payload,
            keepalive: options?.keepalive,
          },
        )
      ).data,
    uploadMediaFile: async (payload: {
      filename: string;
      mimeType: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
      dataBase64: string;
      altText?: string;
      caption?: string;
    }) =>
      (
        await rawFetch<{
          id: string;
          publicUrl: string;
          mimeType: string;
          sizeBytes: number;
          width?: number | null;
          height?: number | null;
        }>("/editor/media/upload-file", {
          method: "POST",
          body: payload,
        })
      ).data,
    uploadVideoFile: async (
      file: File,
      meta?: { altText?: string; caption?: string },
    ) => {
      const formData = new FormData();
      formData.append("file", file);
      if (meta?.altText?.trim()) formData.append("altText", meta.altText.trim());
      if (meta?.caption?.trim()) formData.append("caption", meta.caption.trim());

      return (
        await rawFetch<{
          id: string;
          publicUrl: string;
          mimeType: string;
          sizeBytes: number;
        }>("/editor/media/upload-video", {
          method: "POST",
          body: formData,
        })
      ).data;
    },
    getArticle: async (id: string) =>
      (
        await rawFetch<{
          id: string;
          title: string;
          slug: string;
          subtitle: string | null;
          excerpt: string | null;
          contentJson: unknown;
          status: string;
          primaryCategoryId: string;
          primaryCategory: { id: string; name: string; slug: string };
          featuredImageId: string | null;
          featuredImage?: {
            id: string;
            publicUrl: string;
            altText: string | null;
            caption: string | null;
            width: number | null;
            height: number | null;
          } | null;
          seoTitle: string | null;
          metaDescription: string | null;
          scheduledAt: string | null;
          updatedAt?: string;
        }>(`/editor/articles/${id}`)
      ).data,
    updateArticle: async (
      id: string,
      payload: {
        title?: string;
        subtitle?: string | null;
        excerpt?: string | null;
        contentJson?: unknown;
        primaryCategoryId?: string;
        featuredImageId?: string | null;
        seoTitle?: string | null;
        metaDescription?: string | null;
        changeSummary?: string;
        changeNote?: string;
      },
      options?: { keepalive?: boolean },
    ) =>
      (
        await rawFetch<{ id: string; slug: string; status: string }>(
          `/editor/articles/${id}`,
          {
            method: "PATCH",
            body: payload,
            keepalive: options?.keepalive,
          },
        )
      ).data,
    unpublishArticle: async (id: string) =>
      (
        await rawFetch<{ id: string; status: string }>(
          `/editor/articles/${id}/unpublish`,
          { method: "POST" },
        )
      ).data,
    publishArticle: async (id: string) =>
      (
        await rawFetch<{ article: unknown; outboxEventId: string }>(
          `/editor/articles/${id}/publish`,
          { method: "POST" },
        )
      ).data,
    scheduleArticle: async (id: string, scheduledAt: string) =>
      (
        await rawFetch<unknown>(`/editor/articles/${id}/schedule`, {
          method: "POST",
          body: { scheduledAt },
        })
      ).data,
    listComments: (status?: string, limit = 50) =>
      rawFetch<
        Array<{
          id: string;
          content: string;
          status: string;
          createdAt: string;
          user: { id: string; name: string; email: string; role: UserRole };
          parent?: {
            id: string;
            content: string;
            user: { id: string; name: string };
          } | null;
          article: {
            id: string;
            title: string;
            slug: string;
            primaryCategory?: { slug: string; name: string };
          };
          reports?: Array<{
            id: string;
            reason: string;
            details: string | null;
            status: string;
            createdAt: string;
            reporter: { id: string; name: string };
          }>;
          _count: { reports: number; likes: number };
        }>
      >(
        `/editor/comments?limit=${limit}${status ? `&status=${encodeURIComponent(status)}` : ""}`,
      ),
    moderateComment: async (
      id: string,
      payload: { status: "VISIBLE" | "HIDDEN" | "REMOVED"; reason: string },
    ) =>
      (
        await rawFetch<unknown>(`/editor/comments/${id}/moderation`, {
          method: "PATCH",
          body: payload,
        })
      ).data,
    replyToComment: async (id: string, content: string) =>
      (
        await rawFetch<unknown>(`/editor/comments/${id}/reply`, {
          method: "POST",
          body: { content },
        })
      ).data,
    createModerationCase: async (payload: {
      reportedUserId: string;
      articleId?: string;
      commentId?: string;
      reason: string;
      severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
      description: string;
      evidenceSummary?: string;
    }) =>
      (
        await rawFetch<unknown>("/editor/moderation-cases", {
          method: "POST",
          body: payload,
        })
      ).data,
  },

  admin: {
    getDashboard: async (range = "30d") =>
      (
        await rawFetch<{
          range: string;
          kpis: {
            readers: number;
            editors: number;
            publishedArticles: number;
            draftArticles: number;
            recentViews: number;
            openModerationCases: number;
            queuedEmailJobs: number;
          };
        }>(`/admin/dashboard?range=${encodeURIComponent(range)}`)
      ).data,
    listEditors: async () =>
      (
        await rawFetch<
          Array<{
            id: string;
            name: string;
            email: string;
            designation: string | null;
            status: string;
            lastLoginAt: string | null;
            editorPermissions: Array<{ permission: EditorPermissionKey }>;
            editorCategoryAssignments: Array<{
              category: { id: string; name: string; slug: string };
            }>;
          }>
        >("/admin/editors")
      ).data,
    createEditor: async (payload: {
      name: string;
      email: string;
      designation?: string;
      password?: string;
      confirmPassword?: string;
      requirePasswordChange?: boolean;
      categoryIds: string[];
      permissions: EditorPermissionKey[];
    }) =>
      (
        await rawFetch<{
          editor: AuthUserSummary;
          inviteQueued: boolean;
          credentialsReady?: boolean;
        }>("/admin/editors", { method: "POST", body: payload })
      ).data,
    updateEditorPermissions: async (
      id: string,
      payload: {
        categoryIds?: string[];
        permissions: EditorPermissionKey[];
      },
    ) =>
      (
        await rawFetch<{ updated: boolean }>(
          `/admin/editors/${id}/permissions`,
          { method: "PATCH", body: payload },
        )
      ).data,
    suspendEditor: async (id: string) =>
      (
        await rawFetch<{ suspended: boolean }>(`/admin/editors/${id}/suspend`, {
          method: "POST",
        })
      ).data,
    deleteEditor: async (id: string) =>
      (
        await rawFetch<{ deleted: boolean; id: string }>(`/admin/editors/${id}`, {
          method: "DELETE",
        })
      ).data,
    listReaders: (q?: string, page = 1) =>
      rawFetch<
        Array<{
          id: string;
          name: string;
          email: string;
          status: string;
          emailVerifiedAt: string | null;
          createdAt: string;
        }>
      >(`/admin/users?page=${page}${q ? `&q=${encodeURIComponent(q)}` : ""}`),
    updateReaderStatus: async (
      id: string,
      payload: { status: "ACTIVE" | "SUSPENDED"; reason: string },
    ) =>
      (
        await rawFetch<unknown>(`/admin/users/${id}/status`, {
          method: "PATCH",
          body: payload,
        })
      ).data,
    banReader: async (id: string, reason: string) =>
      (
        await rawFetch<unknown>(`/admin/users/${id}/ban`, {
          method: "POST",
          body: { reason },
        })
      ).data,
    restoreReader: async (id: string) =>
      (
        await rawFetch<unknown>(`/admin/users/${id}/restore`, {
          method: "POST",
        })
      ).data,
    listModerationCases: (status?: string) =>
      rawFetch<AdminModerationCaseItem[]>(
        `/admin/moderation-cases${status ? `?status=${encodeURIComponent(status)}` : ""}`,
      ),
    resolveModerationCase: async (
      id: string,
      payload: {
        status: "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "RESOLVED";
        resolution?: string;
        notes?: string;
        enforcementAction?:
          | "NONE"
          | "HIDE_COMMENT"
          | "REMOVE_COMMENT"
          | "SUSPEND_READER_14D"
          | "BAN_READER";
      },
    ) =>
      (
        await rawFetch<unknown>(`/admin/moderation-cases/${id}`, {
          method: "PATCH",
          body: payload,
        })
      ).data,
    listReports: async () =>
      (
        await rawFetch<{
          commentReports: AdminCommentReportItem[];
          articleReports: AdminArticleReportItem[];
        }>("/admin/reports")
      ).data,
    resolveCommentReport: async (
      id: string,
      payload: {
        action: "HIDE_COMMENT" | "REMOVE_COMMENT" | "DISMISS";
        notes?: string;
      },
    ) =>
      (
        await rawFetch<unknown>(`/admin/comment-reports/${id}`, {
          method: "PATCH",
          body: payload,
        })
      ).data,
    resolveArticleReport: async (
      id: string,
      payload: {
        action: "UNPUBLISH_ARTICLE" | "MARK_REVIEWED" | "DISMISS";
        notes?: string;
      },
    ) =>
      (
        await rawFetch<unknown>(`/admin/article-reports/${id}`, {
          method: "PATCH",
          body: payload,
        })
      ).data,
    listAdvertisements: async () =>
      (
        await rawFetch<
          Array<{
            id: string;
            title: string;
            creativeUrl: string;
            destinationUrl: string;
            placement: AdPlacementSlot;
            priority: number;
            isActive: boolean;
            campaign: {
              id: string;
              name: string;
              startsAt: string;
              endsAt: string;
              advertiser: { id: string; name: string };
            };
            _count: { events: number };
          }>
        >("/admin/advertisements")
      ).data,
    createAdvertisement: async (payload: {
      advertiserName: string;
      campaignName: string;
      startsAt: string;
      endsAt: string;
      title: string;
      creativeUrl: string;
      destinationUrl: string;
      placement: AdPlacementSlot;
      priority: number;
      isActive: boolean;
    }) =>
      (
        await rawFetch<unknown>("/admin/advertisements", {
          method: "POST",
          body: payload,
        })
      ).data,
    updateAdvertisement: async (
      id: string,
      payload: { isActive?: boolean; priority?: number },
    ) =>
      (
        await rawFetch<unknown>(`/admin/advertisements/${id}`, {
          method: "PATCH",
          body: payload,
        })
      ).data,
    listAuditLogs: (page = 1) =>
      rawFetch<
        Array<{
          id: string;
          action: string;
          entityType: string;
          entityId: string | null;
          metadata: unknown;
          createdAt: string;
          actor: { id: string; name: string; role: UserRole } | null;
        }>
      >(`/admin/audit-logs?page=${page}`),
  },

  ads: {
    getPlacement: async (slot: AdPlacementSlot) => {
      const res = await rawFetch<ActiveAdPlacement | null>(
        `/ads/placements/${slot}`,
        { skipAuthRefresh: true },
      );
      return res.data;
    },
    recordEvent: async (id: string, eventType: "IMPRESSION" | "CLICK") => {
      await rawFetch<{ recorded: boolean }>(`/ads/${id}/events`, {
        method: "POST",
        body: { eventType },
        skipAuthRefresh: true,
      });
    },
  },

  govtJobs: {
    getBoard: async () =>
      (
        await rawFetch<GovtBoardResponse>("/govt-jobs/board", {
          skipAuthRefresh: true,
        })
      ).data,
    list: (params?: {
      page?: number;
      limit?: number;
      type?: string;
      department?: string;
      state?: string;
      verificationStatus?: string;
      closingSoon?: boolean;
      q?: string;
    }) => {
      const qs = new URLSearchParams();
      if (params?.page) qs.set("page", String(params.page));
      if (params?.limit) qs.set("limit", String(params.limit));
      if (params?.type) qs.set("type", params.type);
      if (params?.department) qs.set("department", params.department);
      if (params?.state) qs.set("state", params.state);
      if (params?.verificationStatus)
        qs.set("verificationStatus", params.verificationStatus);
      if (params?.closingSoon) qs.set("closingSoon", "true");
      if (params?.q) qs.set("q", params.q);
      return rawFetch<GovtNoticeItem[]>(
        `/govt-jobs${qs.toString() ? `?${qs.toString()}` : ""}`,
        { skipAuthRefresh: true },
      );
    },
    getBySlug: async (slug: string) =>
      (
        await rawFetch<GovtNoticeDetailResponse>(
          `/govt-jobs/${encodeURIComponent(slug)}`,
          { skipAuthRefresh: true },
        )
      ).data,
    getCalendar: async (params?: { department?: string; state?: string }) => {
      const qs = new URLSearchParams();
      if (params?.department) qs.set("department", params.department);
      if (params?.state) qs.set("state", params.state);
      return (
        await rawFetch<GovtExamEventItem[]>(
          `/govt-jobs/calendar${qs.toString() ? `?${qs.toString()}` : ""}`,
          { skipAuthRefresh: true },
        )
      ).data;
    },
    getSources: async () =>
      (
        await rawFetch<GovtSourceItemDto[]>("/govt-jobs/sources", {
          skipAuthRefresh: true,
        })
      ).data,
    listSubscriptions: async () =>
      (await rawFetch<GovtSubscriptionItem[]>("/govt-jobs/subscriptions")).data,
    updateSubscription: async (payload: {
      scopeType: "ALL" | "DEPARTMENT" | "STATE" | "NOTICE";
      scopeValue: string;
      subscribed: boolean;
    }) =>
      (
        await rawFetch<unknown>("/govt-jobs/subscriptions", {
          method: "POST",
          body: payload,
        })
      ).data,
  },

  adminGovtJobs: {
    getOverview: async () =>
      (await rawFetch<GovtAdminOverview>("/admin/govt-jobs/overview")).data,
    listSources: async () =>
      (await rawFetch<GovtSourceItemDto[]>("/admin/govt-jobs/sources")).data,
    createSource: async (payload: Record<string, unknown>) =>
      (
        await rawFetch<GovtSourceItemDto>("/admin/govt-jobs/sources", {
          method: "POST",
          body: payload,
        })
      ).data,
    updateSource: async (id: string, payload: Record<string, unknown>) =>
      (
        await rawFetch<GovtSourceItemDto>(`/admin/govt-jobs/sources/${id}`, {
          method: "PATCH",
          body: payload,
        })
      ).data,
    triggerSync: async (force = false) =>
      (
        await rawFetch<{
          totalSources: number;
          results: GovtSourceSyncOutcomeDto[];
        }>(`/admin/govt-jobs/sync${force ? "?force=true" : ""}`, {
          method: "POST",
        })
      ).data,
    triggerSourceSync: async (id: string) =>
      (
        await rawFetch<GovtSourceSyncOutcomeDto>(
          `/admin/govt-jobs/sources/${id}/sync`,
          { method: "POST" },
        )
      ).data,
    listSyncRuns: async (limit = 25) =>
      (
        await rawFetch<GovtSyncRunItem[]>(
          `/admin/govt-jobs/sync-runs?limit=${limit}`,
        )
      ).data,
    listRawItems: async (limit = 30) =>
      (
        await rawFetch<GovtRawDiscoveryItem[]>(
          `/admin/govt-jobs/raw-items?limit=${limit}`,
        )
      ).data,
    createNotice: async (payload: Record<string, unknown>) =>
      (
        await rawFetch<GovtNoticeItem>("/admin/govt-jobs", {
          method: "POST",
          body: payload,
        })
      ).data,
    updateNotice: async (id: string, payload: Record<string, unknown>) =>
      (
        await rawFetch<GovtNoticeItem>(`/admin/govt-jobs/${id}`, {
          method: "PATCH",
          body: payload,
        })
      ).data,
    verifyNotice: async (
      id: string,
      payload: {
        verificationStatus:
          | "OFFICIALLY_VERIFIED"
          | "CORRECTED"
          | "WITHDRAWN"
          | "PENDING_VERIFICATION";
        officialUrl?: string;
        vacanciesCount?: number | null;
        lastDate?: string | null;
        notes?: string;
      },
    ) =>
      (
        await rawFetch<GovtNoticeItem>(`/admin/govt-jobs/${id}/verify`, {
          method: "POST",
          body: payload,
        })
      ).data,
    togglePin: async (id: string) =>
      (
        await rawFetch<GovtNoticeItem>(`/admin/govt-jobs/${id}/pin`, {
          method: "POST",
        })
      ).data,
    rejectNotice: async (id: string, reason: string) =>
      (
        await rawFetch<GovtNoticeItem>(`/admin/govt-jobs/${id}/reject`, {
          method: "POST",
          body: { reason },
        })
      ).data,
  },

  push: {
    config: async () =>
      (
        await rawFetch<{ enabled: boolean; publicKey: string | null }>(
          "/push/config",
          { skipAuthRefresh: true },
        )
      ).data,
    subscribe: async (payload: {
      subscription: {
        endpoint: string;
        expirationTime?: number | null;
        keys: { p256dh: string; auth: string };
      };
      deviceLabel?: string;
    }) =>
      (
        await rawFetch<{
          subscribed: boolean;
          device: PushSubscriptionDeviceView;
        }>("/push/subscribe", {
          method: "POST",
          body: payload,
        })
      ).data,
    unsubscribe: async (endpoint: string) =>
      (
        await rawFetch<{ unsubscribed: boolean }>("/push/unsubscribe", {
          method: "DELETE",
          body: { endpoint },
        })
      ).data,
    status: async () =>
      (await rawFetch<PushStatusData>("/push/status")).data,
    updatePreferences: async (payload: Partial<PushPreferenceState>) =>
      (
        await rawFetch<PushPreferenceState>("/push/preferences", {
          method: "PATCH",
          body: payload,
        })
      ).data,
    removeDevice: async (id: string) =>
      (
        await rawFetch<{ removed: boolean }>(`/push/devices/${id}`, {
          method: "DELETE",
        })
      ).data,
    removeAllDevices: async () =>
      (
        await rawFetch<{ removedCount: number }>("/push/devices", {
          method: "DELETE",
        })
      ).data,
  },
};

export interface AdminModerationCaseItem {
  id: string;
  reason: string;
  description: string;
  severity: string;
  status: string;
  resolution: string | null;
  createdAt: string;
  reporter: { id: string; name: string; role?: string };
  reportedUser: { id: string; name: string; email: string; status: string };
  article?: {
    id: string;
    title: string;
    slug: string;
    primaryCategory: { slug: string; name: string };
  } | null;
  comment?: { id: string; content: string; status: string } | null;
  evidence: Array<{ id: string; summary: string }>;
}

export interface AdminCommentReportItem {
  id: string;
  reason: string;
  details: string | null;
  status: string;
  createdAt: string;
  reporter: { id: string; name: string; email: string };
  comment: {
    id: string;
    content: string;
    status: string;
    createdAt: string;
    user: { id: string; name: string; email: string; status: string; role: UserRole };
    article: {
      id: string;
      title: string;
      slug: string;
      primaryCategory: { slug: string; name: string };
    };
  };
}

export interface AdminArticleReportItem {
  id: string;
  reason: string;
  description: string | null;
  status: string;
  createdAt: string;
  reporter: { id: string; name: string; email: string };
  article: {
    id: string;
    title: string;
    slug: string;
    status: string;
    author: { id: string; name: string; email: string };
    primaryCategory: { slug: string; name: string };
  };
}

export interface PushPreferenceState {
  pushEnabled: boolean;
  emailEnabled: boolean;
  inAppEnabled: boolean;
  breakingNewsEnabled: boolean;
  articlePublishedEnabled: boolean;
  categoryUpdatesEnabled: boolean;
  weeklyDigestEnabled: boolean;
}

export interface PushSubscriptionDeviceView {
  id: string;
  deviceLabel: string;
  isActive: boolean;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface PushStatusData {
  serverConfigured: boolean;
  enabled: boolean;
  deviceCount: number;
  devices: PushSubscriptionDeviceView[];
  preferences: PushPreferenceState;
}

export interface GovtNoticeItem {
  id: string;
  externalKey: string;
  advertisementNumber: string | null;
  title: string;
  slug: string;
  type: GovtNoticeType;
  department: string;
  organization: string;
  state: string | null;
  employmentType: string | null;
  qualification: string | null;
  vacanciesCount: number | null;
  vacanciesText: string | null;
  ageLimitMin: number | null;
  ageLimitMax: number | null;
  ageRelaxation: string | null;
  applicationFee: string | null;
  selectionProcess: string | null;
  examPattern: string | null;
  applicationStartDate: string | null;
  lastDate: string | null;
  examDate: string | null;
  resultDate: string | null;
  officialUrl: string | null;
  applyUrl: string | null;
  syllabusUrl: string | null;
  admitCardUrl: string | null;
  resultUrl: string | null;
  answerKeyUrl: string | null;
  notificationPdfUrl: string | null;
  sourceName: string;
  summary: string | null;
  fieldEvidenceJson: Record<string, unknown> | null;
  extraMetadataJson?: GovtNoticeExtraMetadata | null;
  sourceConfidence: number;
  verificationStatus: GovtVerificationStatus;
  status: GovtPublicationStatus;
  currentRevision: number;
  publishedAt: string;
  fetchedAt: string;
  lastVerifiedAt: string | null;
  isPinned: boolean;
}

export interface GovtNoticeExtraMetadata {
  enrichedAt?: string;
  enrichedAttemptedAt?: string;
  cleanSummary?: string | null;
  organization?: string | null;
  postName?: string | null;
  qualification?: string | null;
  salaryText?: string | null;
  ageLimitText?: string | null;
  jobLocation?: string | null;
  importantDates?: Array<{
    label: string;
    value: string;
    parsedIso?: string | null;
  }>;
  importantLinks?: Array<{
    label: string;
    url: string;
    isOfficial: boolean;
  }>;
  howToApplySteps?: string[];
  tables?: Array<{
    title: string;
    headers: string[];
    rows: string[][];
  }>;
}

export interface GovtNoticeRevisionItem {
  id: string;
  revisionNumber: number;
  previousData: Record<string, unknown>;
  updatedData: Record<string, unknown>;
  changeSummary: string;
  verificationStatus: GovtVerificationStatus;
  effectiveAt: string;
  detectedAt: string;
}

export interface GovtExamEventItem {
  id: string;
  noticeId: string;
  eventType: string;
  title: string;
  department: string;
  state: string | null;
  eventDate: string | null;
  dateLabel: string | null;
  isTentative: boolean;
  isRevised: boolean;
  supportingUrl: string | null;
  notice?: {
    id: string;
    slug: string;
    title: string;
    type: GovtNoticeType;
    verificationStatus: GovtVerificationStatus;
    officialUrl: string | null;
  };
}

export interface GovtSourceItemDto {
  id: string;
  key: string;
  name: string;
  sourceType: GovtSourceType;
  extractionMethod: string;
  baseUrl: string;
  feedUrl?: string;
  allowedDomains?: string[];
  defaultDepartment: string | null;
  defaultState: string | null;
  pollingIntervalMinutes: number;
  isActive?: boolean;
  isOfficialAuthority: boolean;
  consecutiveFailures: number;
  circuitOpenUntil?: string | null;
  lastSyncAt: string | null;
  lastSuccessAt: string | null;
  lastError?: string | null;
}

export interface GovtBoardResponse {
  latestJobs: GovtNoticeItem[];
  results: GovtNoticeItem[];
  admitCardsAndKeys: GovtNoticeItem[];
  closingSoon: GovtNoticeItem[];
  departments: Array<{ department: string; count: number }>;
  sources: Array<{
    key: string;
    name: string;
    sourceType: GovtSourceType;
    isOfficialAuthority: boolean;
    lastSuccessAt: string | null;
    consecutiveFailures: number;
  }>;
  lastSyncedAt: string | null;
}

export interface GovtNoticeDetailResponse {
  notice: GovtNoticeItem & {
    source?: {
      key: string;
      name: string;
      sourceType: GovtSourceType;
      isOfficialAuthority: boolean;
      baseUrl: string;
      lastSuccessAt: string | null;
    } | null;
    revisions: GovtNoticeRevisionItem[];
    events: GovtExamEventItem[];
    sourceItems: Array<{
      id: string;
      title: string;
      rawUrl: string;
      resolvedOfficialUrl: string | null;
      fetchedAt: string;
      source: { name: string; isOfficialAuthority: boolean };
    }>;
  };
  related: GovtNoticeItem[];
}

export interface GovtSubscriptionItem {
  id: string;
  scopeType: string;
  scopeValue: string;
  createdAt: string;
}

export interface GovtAdminOverview {
  totalSources: number;
  healthySources: number;
  failedSources: number;
  fetchedToday: number;
  pendingVerification: number;
  verifiedNotices: number;
  publishedNotices: number;
  notificationFailures: number;
}

export interface GovtSourceSyncOutcomeDto {
  sourceKey: string;
  sourceName: string;
  status: string;
  fetched: number;
  inserted: number;
  updated: number;
  skipped: number;
  failed: number;
  durationMs: number;
  error?: string;
}

export interface GovtSyncRunItem {
  id: string;
  status: GovtSyncStatus;
  triggeredBy: string;
  fetchedCount: number;
  insertedCount: number;
  updatedCount: number;
  skippedCount: number;
  failedCount: number;
  errorMessage: string | null;
  durationMs: number | null;
  startedAt: string;
  source: { key: string; name: string };
}

export interface GovtRawDiscoveryItem {
  id: string;
  title: string;
  rawUrl: string;
  resolvedOfficialUrl: string | null;
  fetchedAt: string;
  source: { key: string; name: string; isOfficialAuthority: boolean };
  notice: { id: string; slug: string; verificationStatus: GovtVerificationStatus } | null;
}
