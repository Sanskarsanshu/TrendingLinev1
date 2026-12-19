"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Bookmark,
  Check,
  Mail,
  Shield,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { EditorialImage } from "@/components/reader/EditorialImage";
import { NotificationSettingsPanel } from "@/components/reader/NotificationSettingsPanel";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  formatNotificationAge,
  resolveNotificationHref,
  useNotifications,
} from "@/components/shared/useNotifications";
import { apiClient, ApiClientError } from "@/lib/api-client";
import { ARTICLES, CATEGORIES, CREATORS } from "@/lib/mock-data";

type Tab = "interests" | "subscriptions" | "bookmarks" | "notifications" | "security";

export default function ReaderAccountPage() {
  const router = useRouter();
  const { user, oauthAccounts, isAuthenticated, logout } = useAuth();
  const googleLink = oauthAccounts.find((o) => o.provider === "google") ?? null;
  const [tab, setTab] = React.useState<Tab>("interests");

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const requested = new URLSearchParams(window.location.search).get("tab");
    if (
      requested === "interests" ||
      requested === "subscriptions" ||
      requested === "bookmarks" ||
      requested === "notifications" ||
      requested === "security"
    ) {
      setTab(requested);
    }
  }, []);
  const [categories, setCategories] = React.useState(CATEGORIES);
  const [sessionsCount, setSessionsCount] = React.useState<number>(1);
  const [securityFeedback, setSecurityFeedback] = React.useState<string | null>(
    null,
  );
  const [revokingAll, setRevokingAll] = React.useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");
  const [deletingAccount, setDeletingAccount] = React.useState(false);
  const [selectedInterests, setSelectedInterests] = React.useState<string[]>([
    "technology",
    "business",
  ]);
  const [emailCats, setEmailCats] = React.useState<string[]>(["technology"]);
  const [govtAlertScopes, setGovtAlertScopes] = React.useState<string[]>([]);
  const [followedCreators, setFollowedCreators] = React.useState<string[]>([
    "cr-sanskar",
  ]);
  const [frequency, setFrequency] = React.useState<"INSTANT" | "DAILY_DIGEST" | "WEEKLY_DIGEST">(
    "INSTANT",
  );
  const [bookmarks, setBookmarks] = React.useState(
    ARTICLES.slice(0, 4).map((a) => ({
      id: a.id,
      title: a.title,
      slug: a.slug,
      categorySlug: a.categorySlug,
      categoryName: a.categoryName,
      authorName: a.authorName,
      publishedAt: a.publishedAt,
      coverImage: a.coverImage,
      accentGradient: a.accentGradient,
    })),
  );
  const {
    items: liveNotifications,
    unreadCount,
    markRead,
    markAllRead,
    removeNotification,
  } = useNotifications(30);

  React.useEffect(() => {
    apiClient.categories
      .list()
      .then((cats) => {
        if (cats.length > 0) {
          setCategories(
            cats.map((c) => ({
              id: c.id,
              name: c.name,
              slug: c.slug,
              description: c.description ?? "",
              articleCount: c._count?.primaryArticles ?? 0,
              subscriberCount: 0,
              color: "#132e57",
            })),
          );
        }
      })
      .catch(() => undefined);

    if (!isAuthenticated) return;

    apiClient.reader
      .getInterests()
      .then((items) => setSelectedInterests(items.map((i) => i.category.slug)))
      .catch(() => undefined);

    apiClient.govtJobs
      .listSubscriptions()
      .then((subs) =>
        setGovtAlertScopes(
          subs.map((s) => (s.scopeType === "ALL" ? "ALL" : s.scopeValue)),
        ),
      )
      .catch(() => undefined);

    apiClient.reader
      .getSubscriptions()
      .then((subs) => {
        setEmailCats(subs.categories.map((c) => c.category.slug));
        setFollowedCreators(subs.creators.map((c) => c.creatorId));
        const emailPref = subs.preferences.find(
          (p) => p.channel === "EMAIL" && p.notificationType === "ARTICLE_PUBLISHED",
        );
        if (
          emailPref &&
          (emailPref.frequency === "INSTANT" ||
            emailPref.frequency === "DAILY_DIGEST" ||
            emailPref.frequency === "WEEKLY_DIGEST")
        ) {
          setFrequency(emailPref.frequency);
        }
      })
      .catch(() => undefined);

    apiClient.reader
      .getBookmarks()
      .then((res) => {
        if (res.data.length > 0) {
          setBookmarks(
            res.data.map((b) => {
              const catSlug = b.article.primaryCategory.slug;
              const fallbackMatch =
                ARTICLES.find((a) => a.categorySlug === catSlug) ?? ARTICLES[0]!;
              return {
                id: b.article.id,
                title: b.article.title,
                slug: b.article.slug,
                categorySlug: catSlug,
                categoryName: b.article.primaryCategory.name,
                authorName: b.article.author.name,
                publishedAt: "Saved article",
                coverImage: fallbackMatch.coverImage,
                accentGradient: fallbackMatch.accentGradient,
              };
            }),
          );
        }
      })
      .catch(() => undefined);

    apiClient.reader
      .listSessions()
      .then((list) => setSessionsCount(list.length))
      .catch(() => undefined);
  }, [isAuthenticated]);

  const handleToggleCategorySub = async (catId: string, catSlug: string) => {
    const enabling = !emailCats.includes(catSlug);
    setEmailCats((prev) =>
      enabling ? [...prev, catSlug] : prev.filter((item) => item !== catSlug),
    );
    if (!isAuthenticated || catId.startsWith("cat-")) return;
    try {
      if (enabling) {
        await apiClient.reader.subscribeCategory(catId);
      } else {
        await apiClient.reader.unsubscribeCategory(catId);
      }
    } catch {
      setEmailCats((prev) =>
        enabling ? prev.filter((item) => item !== catSlug) : [...prev, catSlug],
      );
    }
  };

  const handleToggleCreatorSub = async (creatorId: string) => {
    const enabling = !followedCreators.includes(creatorId);
    setFollowedCreators((prev) =>
      enabling ? [...prev, creatorId] : prev.filter((item) => item !== creatorId),
    );
    if (!isAuthenticated || creatorId.startsWith("cr-")) return;
    try {
      if (enabling) {
        await apiClient.reader.subscribeCreator(creatorId);
      } else {
        await apiClient.reader.unsubscribeCreator(creatorId);
      }
    } catch {
      setFollowedCreators((prev) =>
        enabling ? prev.filter((item) => item !== creatorId) : [...prev, creatorId],
      );
    }
  };

  const handleRevokeAllSessions = async () => {
    if (!isAuthenticated) {
      setSecurityFeedback("Sign in first to manage active device sessions.");
      return;
    }
    setRevokingAll(true);
    setSecurityFeedback(null);
    try {
      const res = await apiClient.auth.logoutAll();
      await logout();
      setSecurityFeedback(
        `Revoked ${res.revokedCount} active session(s) across all devices.`,
      );
    } catch (err) {
      setSecurityFeedback(
        err instanceof ApiClientError ? err.message : "Could not revoke sessions.",
      );
    } finally {
      setRevokingAll(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!isAuthenticated) {
      setSecurityFeedback("Sign in first before requesting account deletion.");
      return;
    }
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") {
      setSecurityFeedback('Type DELETE to confirm permanent account anonymization.');
      return;
    }
    setDeletingAccount(true);
    setSecurityFeedback(null);
    try {
      await apiClient.reader.deleteMyAccount();
      await logout();
      router.replace("/");
    } catch (err) {
      setSecurityFeedback(
        err instanceof ApiClientError
          ? err.message
          : "Account anonymization failed.",
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleToggleInterest = async (catId: string, catSlug: string) => {
    const nextSlugs = selectedInterests.includes(catSlug)
      ? selectedInterests.filter((s) => s !== catSlug)
      : [...selectedInterests, catSlug];
    setSelectedInterests(nextSlugs);
    if (!isAuthenticated) return;
    const categoryIds = categories
      .filter((c) => nextSlugs.includes(c.slug))
      .map((c) => c.id);
    await apiClient.reader.replaceInterests(categoryIds).catch(() => undefined);
  };

  const handleFrequencyChange = async (
    nextFreq: "INSTANT" | "DAILY_DIGEST" | "WEEKLY_DIGEST",
  ) => {
    setFrequency(nextFreq);
    if (!isAuthenticated) return;
    await apiClient.reader
      .updateNotificationPreference({
        channel: "EMAIL",
        notificationType: "ARTICLE_PUBLISHED",
        enabled: true,
        frequency: nextFreq,
      })
      .catch(() => undefined);
  };

  const displayName = user?.name ?? "Rahul Sharma";
  const displayEmail = user?.email ?? "rahul.sharma@example.com";
  const initials = displayName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      {/* Header Profile Card */}
      <div className="flex flex-col justify-between gap-4 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#132e57] to-[#175a67] text-lg font-bold text-white">
            {initials}
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-[var(--text-primary)]">
                {displayName}
              </h1>
              <Badge tone="success">
                {isAuthenticated ? "Signed In" : "Preview Reader"}
              </Badge>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {displayEmail} · Personalized Feed &amp; Notifications
            </p>
          </div>
        </div>
        <Link href="/">
          <Button variant="outline" size="sm">
            Back to Feed
          </Button>
        </Link>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
        {(
          [
            { id: "interests", label: "My Interests", icon: Sparkles },
            { id: "subscriptions", label: "Subscriptions & Email", icon: Mail },
            { id: "bookmarks", label: "Saved Articles", icon: Bookmark },
            { id: "notifications", label: "Notifications", icon: Bell },
            { id: "security", label: "Profile & Security", icon: Shield },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "bg-[var(--brand-primary)] text-white"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
              {item.id === "notifications" && unreadCount > 0 && (
                <span className="rounded-full bg-[var(--brand-crimson)] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                  {unreadCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === "interests" && (
        <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Personalize Your Homepage Feed
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Explicit interests carry 50% weight in your initial recommendation mix alongside reading history, freshness, and popularity.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => {
              const selected = selectedInterests.includes(cat.slug);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => void handleToggleInterest(cat.id, cat.slug)}
                  className={`flex items-start justify-between gap-3 rounded-md border p-4 text-left transition-all ${
                    selected
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]/5"
                      : "border-[var(--border-subtle)] hover:bg-[var(--bg-surface-muted)]"
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold text-[var(--text-primary)]">
                      {cat.name}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {cat.description}
                    </p>
                  </div>
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                      selected
                        ? "bg-[var(--brand-primary)] text-white"
                        : "border border-[var(--border-subtle)]"
                    }`}
                  >
                    {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {tab === "subscriptions" && (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Category &amp; Creator Subscriptions
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              If an article matches both a subscribed category and a followed creator (e.g., Technology + Tech by Sanskar), our outbox deduplicates delivery so you receive only one email.
            </p>

            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Categories
              </p>
              {categories.slice(0, 6).map((cat) => {
                const enabled = emailCats.includes(cat.slug);
                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] px-4 py-3"
                  >
                    <span className="text-sm font-semibold">{cat.name}</span>
                    <Button
                      size="sm"
                      variant={enabled ? "teal" : "outline"}
                      onClick={() => void handleToggleCategorySub(cat.id, cat.slug)}
                    >
                      {enabled ? "Email Alerts On" : "Subscribe"}
                    </Button>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2.5 pt-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Creators
              </p>
              {CREATORS.map((cr) => {
                const enabled = followedCreators.includes(cr.id);
                return (
                  <div
                    key={cr.id}
                    className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">{cr.name}</p>
                      <p className="text-xs text-[var(--text-muted)]">{cr.handle}</p>
                    </div>
                    <Button
                      size="sm"
                      variant={enabled ? "primary" : "outline"}
                      onClick={() => void handleToggleCreatorSub(cr.id)}
                    >
                      {enabled ? "Following" : "Follow"}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Email Delivery Preferences
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Choose how often TrendingLines delivers matching publication alerts via Resend.
            </p>
            <div className="space-y-2.5">
              {(
                [
                  { id: "INSTANT", label: "Instant Alerts", desc: "Send one deduplicated email as soon as matching stories publish." },
                  { id: "DAILY_DIGEST", label: "Daily Morning Digest", desc: "One consolidated summary every morning." },
                  { id: "WEEKLY_DIGEST", label: "Weekly Edition", desc: "Top stories across your topics every Sunday." },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void handleFrequencyChange(opt.id)}
                  className={`w-full rounded-md border p-4 text-left ${
                    frequency === opt.id
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]/5"
                      : "border-[var(--border-subtle)]"
                  }`}
                >
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    {opt.label}
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {opt.desc}
                  </p>
                </button>
              ))}
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-4 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Government Job &amp; Exam Board Alerts
              </p>
              <div className="flex flex-wrap gap-2">
                {["ALL", "UPSC", "SSC", "Railway", "Banking", "NTA", "Defence", "State PSC"].map(
                  (dept) => {
                    const active = govtAlertScopes.includes(dept);
                    return (
                      <button
                        key={dept}
                        type="button"
                        onClick={async () => {
                          if (!isAuthenticated) return;
                          const next = !active;
                          setGovtAlertScopes((prev) =>
                            next ? [...prev, dept] : prev.filter((d) => d !== dept),
                          );
                          await apiClient.govtJobs
                            .updateSubscription({
                              scopeType: dept === "ALL" ? "ALL" : "DEPARTMENT",
                              scopeValue: dept,
                              subscribed: next,
                            })
                            .catch(() => undefined);
                        }}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? "bg-[var(--brand-crimson)] text-white"
                            : "border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {dept === "ALL" ? "All Govt Jobs" : dept}
                      </button>
                    );
                  },
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {tab === "bookmarks" && (
        <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            Saved Articles
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {bookmarks.map((a) => (
              <Link
                key={a.id}
                href={`/articles/${a.categorySlug}/${a.slug}`}
                className="group flex items-center gap-3.5 rounded-md border border-[var(--border-subtle)] p-4 hover:border-[var(--brand-primary)]/40 transition-colors"
              >
                <EditorialImage
                  src={a.coverImage}
                  alt={a.title}
                  fallbackGradient={a.accentGradient}
                  className="h-16 w-24 shrink-0 rounded-md"
                  imgClassName="transition-transform duration-500 group-hover:scale-105"
                />
                <div className="min-w-0 flex-1">
                  <Badge tone="navy">{a.categoryName}</Badge>
                  <h3 className="mt-1.5 line-clamp-2 text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                    {a.title}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {a.authorName} · {a.publishedAt}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {tab === "notifications" && (
        <div className="space-y-6">
          <NotificationSettingsPanel
            isAuthenticated={isAuthenticated}
            isReaderRole={user?.role === "READER"}
          />

          <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                In-App Notifications
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Live alerts for published stories, comment replies, moderation updates, and security events.
              </p>
            </div>
            {isAuthenticated && unreadCount > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void markAllRead()}
              >
                <Check className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                Mark All Read ({unreadCount})
              </Button>
            )}
          </div>

          {!isAuthenticated ? (
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-5 text-xs text-[var(--text-secondary)] flex items-center justify-between gap-3">
              <span>Sign in to view and manage your live notifications.</span>
              <Link href="/login">
                <Button size="sm">Sign In</Button>
              </Link>
            </div>
          ) : liveNotifications.length === 0 ? (
            <div className="rounded-md border border-[var(--border-subtle)] p-8 text-center text-xs text-[var(--text-muted)]">
              You&apos;re all caught up — no notifications right now.
            </div>
          ) : (
            <div className="space-y-2.5">
              {liveNotifications.map((n) => {
                const targetHref = resolveNotificationHref(n, user?.role);
                return (
                  <div
                    key={n.id}
                    className={`flex flex-wrap items-start justify-between gap-3 rounded-md border p-4 transition-colors ${
                      !n.readAt
                        ? "border-[var(--brand-primary)]/35 bg-[var(--brand-primary)]/5"
                        : "border-[var(--border-subtle)]"
                    }`}
                  >
                    <Link
                      href={targetHref}
                      onClick={() => {
                        if (!n.readAt) void markRead(n.id);
                      }}
                      className="min-w-0 flex-1 group"
                    >
                      <div className="flex items-center gap-2">
                        {!n.readAt && (
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 shrink-0 rounded-full bg-[var(--brand-crimson)]"
                          />
                        )}
                        <p className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                          {n.title}
                        </p>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        {n.body}
                      </p>
                      <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                        {formatNotificationAge(n.createdAt)} · {n.type.replaceAll("_", " ")}
                      </p>
                    </Link>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!n.readAt && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void markRead(n.id)}
                        >
                          Mark Read
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label="Delete notification"
                        onClick={() => void removeNotification(n.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        </div>
      )}

      {tab === "security" && (
        <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <UserRound className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Active Sessions &amp; Account Privacy
              </h2>
            </div>
            {isAuthenticated && (
              <Badge tone="navy">
                {sessionsCount} Active {sessionsCount === 1 ? "Session" : "Sessions"}
              </Badge>
            )}
          </div>
          <p className="text-sm text-[var(--text-secondary)]">
            Sessions use short-lived access JWTs and rotating HttpOnly refresh tokens. You can revoke active devices or initiate DPDPA-compliant account anonymization here.
          </p>

          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Google Sign-In
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {googleLink
                  ? `Connected${googleLink.providerEmail ? ` as ${googleLink.providerEmail}` : ""}`
                  : "Sign in with Google using the same verified email to link automatically."}
              </p>
            </div>
            <Badge tone={googleLink ? "teal" : "neutral"}>
              {googleLink ? "Connected" : "Not linked"}
            </Badge>
          </div>

          {securityFeedback && (
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-4 py-3 text-xs font-medium text-[var(--text-primary)]">
              {securityFeedback}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            {isAuthenticated && (
              <Button variant="outline" onClick={() => void logout()}>
                Sign Out Current Session
              </Button>
            )}
            <Button
              variant="outline"
              loading={revokingAll}
              onClick={() => void handleRevokeAllSessions()}
            >
              Revoke All Sessions
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmDeleteOpen((prev) => !prev);
                setSecurityFeedback(null);
              }}
            >
              Request Account Deletion
            </Button>
          </div>

          {confirmDeleteOpen && (
            <div className="rounded-md border border-red-300 bg-red-50/70 p-4 space-y-3 dark:border-red-900/60 dark:bg-red-950/30">
              <p className="text-xs font-semibold text-red-900 dark:text-red-200">
                DPDPA Account Anonymization — Type <code>DELETE</code> to permanently anonymize your profile and revoke all tokens.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="Type DELETE"
                  className="h-9 rounded-md border border-red-300 bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  loading={deletingAccount}
                  onClick={() => void handleDeleteAccount()}
                >
                  Confirm Permanent Anonymization
                </Button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
