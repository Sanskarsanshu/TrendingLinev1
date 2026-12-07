"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bell,
  Bookmark,
  Check,
  Mail,
  Shield,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { EditorialImage } from "@/components/reader/EditorialImage";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/components/shared/AuthProvider";
import { apiClient } from "@/lib/api-client";
import { ARTICLES, CATEGORIES, CREATORS } from "@/lib/mock-data";

type Tab = "interests" | "subscriptions" | "bookmarks" | "notifications" | "security";

export default function ReaderAccountPage() {
  const { user, isAuthenticated, logout } = useAuth();
  const [tab, setTab] = React.useState<Tab>("interests");
  const [categories, setCategories] = React.useState(CATEGORIES);
  const [selectedInterests, setSelectedInterests] = React.useState<string[]>([
    "technology",
    "business",
  ]);
  const [emailCats, setEmailCats] = React.useState<string[]>(["technology"]);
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
  const [notifications, setNotifications] = React.useState([
    {
      id: "n-1",
      title: "Tech by Sanskar replied to your comment",
      body: "\"Most mid-sized teams start with vLLM for rapid deployment...\" · 19 mins ago",
      readAt: null as string | null,
    },
    {
      id: "n-2",
      title: "New article in Technology: The Future of Edge AI Inference",
      body: "Single deduplicated notification (Technology + Tech by Sanskar) · Today",
      readAt: null as string | null,
    },
  ]);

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
      .listNotifications()
      .then((res) => {
        if (res.items.length > 0) {
          setNotifications(
            res.items.map((n) => ({
              id: n.id,
              title: n.title,
              body: n.body,
              readAt: n.readAt,
            })),
          );
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated]);

  const toggleItem = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    id: string,
  ) => {
    setList((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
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
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:flex-row sm:items-center">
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
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "bg-[var(--brand-primary)] text-white"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === "interests" && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5">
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
                  className={`flex items-start justify-between gap-3 rounded-xl border p-4 text-left transition-all ${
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
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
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
              {CATEGORIES.slice(0, 4).map((cat) => {
                const enabled = emailCats.includes(cat.slug);
                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-4 py-3"
                  >
                    <span className="text-sm font-semibold">{cat.name}</span>
                    <Button
                      size="sm"
                      variant={enabled ? "teal" : "outline"}
                      onClick={() => toggleItem(emailCats, setEmailCats, cat.slug)}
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
                    className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">{cr.name}</p>
                      <p className="text-xs text-[var(--text-muted)]">{cr.handle}</p>
                    </div>
                    <Button
                      size="sm"
                      variant={enabled ? "primary" : "outline"}
                      onClick={() =>
                        toggleItem(followedCreators, setFollowedCreators, cr.id)
                      }
                    >
                      {enabled ? "Following" : "Follow"}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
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
                  className={`w-full rounded-xl border p-4 text-left ${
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
          </div>
        </section>
      )}

      {tab === "bookmarks" && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            Saved Articles
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {bookmarks.map((a) => (
              <Link
                key={a.id}
                href={`/articles/${a.categorySlug}/${a.slug}`}
                className="group flex items-center gap-3.5 rounded-xl border border-[var(--border-subtle)] p-4 hover:border-[var(--brand-primary)]/40 transition-colors"
              >
                <EditorialImage
                  src={a.coverImage}
                  alt={a.title}
                  fallbackGradient={a.accentGradient}
                  className="h-16 w-24 shrink-0 rounded-lg"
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
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            In-App Notifications
          </h2>
          {notifications.map((n) => (
            <div
              key={n.id}
              className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4"
            >
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {n.title}
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {n.body}
                </p>
              </div>
              {isAuthenticated && !n.readAt && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setNotifications((prev) =>
                      prev.map((row) =>
                        row.id === n.id
                          ? { ...row, readAt: new Date().toISOString() }
                          : row,
                      ),
                    );
                    void apiClient.reader
                      .markNotificationRead(n.id)
                      .catch(() => undefined);
                  }}
                >
                  Mark Read
                </Button>
              )}
            </div>
          ))}
        </section>
      )}

      {tab === "security" && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <UserRound className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Active Sessions &amp; Account Privacy
            </h2>
          </div>
          <p className="text-sm text-[var(--text-secondary)]">
            Sessions use short-lived access JWTs and rotating HttpOnly refresh tokens. You can revoke active devices or initiate DPDPA-compliant account anonymization here.
          </p>
          <div className="flex flex-wrap gap-3">
            {isAuthenticated && (
              <Button variant="outline" onClick={() => void logout()}>
                Sign Out Current Session
              </Button>
            )}
            <Button variant="outline">Revoke Other Sessions</Button>
            <Button variant="destructive">Request Account Deletion</Button>
          </div>
        </section>
      )}
    </div>
  );
}
