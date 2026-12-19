import { Inject, Injectable, Logger } from "@nestjs/common";
import type webpush from "web-push";
import { PrismaService } from "../../prisma/prisma.service";
import type {
  PushDeliverySummary,
  WebPushPayload,
} from "./interfaces/push-payload.interface";
import {
  PushDeliveryService,
  type PushSubscriptionTarget,
} from "./push-delivery.service";

export interface PublishPushArticleContext {
  id: string;
  title: string;
  slug: string;
  authorId: string;
  isBreaking?: boolean;
  primaryCategoryId: string;
  primaryCategory: { id: string; name: string; slug: string };
  extraCategories?: Array<{ categoryId: string }>;
  author?: { id: string; name: string };
  featuredImageUrl?: string | null;
}

@Injectable()
export class PushNotificationsService {
  private readonly logger = new Logger(PushNotificationsService.name);
  private readonly dispatchedKeys = new Set<string>();

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PushDeliveryService)
    private readonly delivery: PushDeliveryService,
  ) {}

  getPublicConfig() {
    return this.delivery.getPublicConfig();
  }

  private rememberDispatchKey(key: string): boolean {
    if (this.dispatchedKeys.has(key)) {
      return false;
    }
    if (this.dispatchedKeys.size >= 5000) {
      const oldest = this.dispatchedKeys.values().next().value;
      if (oldest) {
        this.dispatchedKeys.delete(oldest);
      }
    }
    this.dispatchedKeys.add(key);
    return true;
  }

  private async filterEligibleSubscriptions(
    readerIds: string[],
    prefKeys: string[],
    eventDedupKey?: string,
  ): Promise<PushSubscriptionTarget[]> {
    if (readerIds.length === 0) return [];

    const dedupedReaders = eventDedupKey
      ? readerIds.filter((id) =>
          this.rememberDispatchKey(`${eventDedupKey}:${id}`),
        )
      : Array.from(new Set(readerIds));

    if (dedupedReaders.length === 0) return [];

    const [prefs, subs] = await Promise.all([
      this.prisma.notificationPreference?.findMany?.({
        where: {
          userId: { in: dedupedReaders },
          channel: "PUSH",
          notificationType: { in: ["ALL", ...prefKeys] },
        },
        select: {
          userId: true,
          notificationType: true,
          enabled: true,
          frequency: true,
        },
      }) ?? [],
      this.prisma.pushSubscription?.findMany?.({
        where: {
          readerId: { in: dedupedReaders },
          isActive: true,
          reader: {
            role: "READER",
            status: "ACTIVE",
            deletedAt: null,
          },
        },
        select: {
          id: true,
          readerId: true,
          endpoint: true,
          p256dh: true,
          auth: true,
          expirationTime: true,
        },
      }) ?? [],
    ]);

    const blockedReaders = new Set<string>();
    for (const p of prefs) {
      if (!p.enabled || p.frequency === "NONE") {
        blockedReaders.add(p.userId);
      }
    }

    return subs.filter((s) => !blockedReaders.has(s.readerId));
  }

  async sendToReader(
    readerId: string,
    payload: WebPushPayload,
    options?: {
      preferenceType?: string;
      eventKey?: string;
      sendFn?: typeof webpush.sendNotification;
      bypassConfigCheck?: boolean;
    },
  ): Promise<PushDeliverySummary> {
    return this.sendToReaders([readerId], payload, options);
  }

  async sendToReaders(
    readerIds: string[],
    payload: WebPushPayload,
    options?: {
      preferenceType?: string;
      preferenceTypes?: string[];
      eventKey?: string;
      sendFn?: typeof webpush.sendNotification;
      bypassConfigCheck?: boolean;
    },
  ): Promise<PushDeliverySummary> {
    const prefTypes =
      options?.preferenceTypes ??
      (options?.preferenceType ? [options.preferenceType] : ["ARTICLE_PUBLISHED"]);
    const subs = await this.filterEligibleSubscriptions(
      readerIds,
      prefTypes,
      options?.eventKey,
    );

    if (subs.length === 0) {
      return { targeted: 0, sent: 0, deactivated: 0, retried: 0, failed: 0 };
    }

    return this.delivery.sendToSubscriptions(subs, payload, {
      sendFn: options?.sendFn,
      bypassConfigCheck: options?.bypassConfigCheck,
    });
  }

  async sendToCategorySubscribers(
    categoryId: string,
    payload: WebPushPayload,
    options?: {
      excludeUserId?: string;
      eventKey?: string;
      sendFn?: typeof webpush.sendNotification;
      bypassConfigCheck?: boolean;
    },
  ): Promise<PushDeliverySummary> {
    const catSubs = await this.prisma.categorySubscription.findMany({
      where: {
        categoryId,
        user: { role: "READER", status: "ACTIVE", deletedAt: null },
      },
      select: { userId: true },
    });

    const readerIds = catSubs
      .map((s) => s.userId)
      .filter((id) => id !== options?.excludeUserId);

    return this.sendToReaders(readerIds, payload, {
      preferenceTypes: ["CATEGORY_UPDATES", "ARTICLE_PUBLISHED"],
      eventKey: options?.eventKey,
      sendFn: options?.sendFn,
      bypassConfigCheck: options?.bypassConfigCheck,
    });
  }

  async dispatchBreakingNews(
    article: {
      id: string;
      title: string;
      slug: string;
      authorId: string;
      primaryCategory: { slug: string; name: string };
      featuredImageUrl?: string | null;
    },
    options?: {
      sendFn?: typeof webpush.sendNotification;
      bypassConfigCheck?: boolean;
    },
  ): Promise<PushDeliverySummary> {
    // Identify all active readers who currently have at least one active push subscription
    const activeSubReaders = await this.prisma.pushSubscription.findMany({
      where: {
        isActive: true,
        readerId: { not: article.authorId },
        reader: { role: "READER", status: "ACTIVE", deletedAt: null },
      },
      select: { readerId: true },
      distinct: ["readerId"],
    });

    const readerIds = activeSubReaders.map((r) => r.readerId);
    if (readerIds.length === 0) {
      return { targeted: 0, sent: 0, deactivated: 0, retried: 0, failed: 0 };
    }

    return this.sendToReaders(
      readerIds,
      {
        id: `breaking-${article.id}`,
        title: "Breaking News · TrendingLines",
        body: article.title,
        url: `/articles/${article.primaryCategory.slug}/${article.slug}`,
        type: "BREAKING_NEWS",
        image: article.featuredImageUrl ?? null,
        tag: `breaking-${article.id}`,
      },
      {
        preferenceTypes: ["BREAKING_NEWS"],
        eventKey: `breaking_push:${article.id}`,
        sendFn: options?.sendFn,
        bypassConfigCheck: options?.bypassConfigCheck,
      },
    );
  }

  async dispatchArticlePublished(
    article: PublishPushArticleContext,
    options?: {
      sendFn?: typeof webpush.sendNotification;
      bypassConfigCheck?: boolean;
    },
  ): Promise<PushDeliverySummary> {
    try {
      if (article.isBreaking) {
        return await this.dispatchBreakingNews(article, options);
      }

      const categoryIds = Array.from(
        new Set([
          article.primaryCategoryId,
          ...(article.extraCategories?.map((c) => c.categoryId) ?? []),
        ]),
      );

      const [categorySubs, creatorSubs] = await Promise.all([
        this.prisma.categorySubscription.findMany({
          where: {
            categoryId: { in: categoryIds },
            user: { role: "READER", status: "ACTIVE", deletedAt: null },
          },
          select: { userId: true },
        }),
        this.prisma.creatorSubscription.findMany({
          where: {
            creatorId: article.authorId,
            subscriber: { role: "READER", status: "ACTIVE", deletedAt: null },
          },
          select: { userId: true },
        }),
      ]);

      const subscriberIds = Array.from(
        new Set([
          ...categorySubs.map((s) => s.userId),
          ...creatorSubs.map((s) => s.userId),
        ]),
      ).filter((id) => id !== article.authorId);

      if (subscriberIds.length === 0) {
        return { targeted: 0, sent: 0, deactivated: 0, retried: 0, failed: 0 };
      }

      return await this.sendToReaders(
        subscriberIds,
        {
          id: `article-${article.id}`,
          title: `New in ${article.primaryCategory.name}`,
          body: `A new ${article.primaryCategory.name} article is available: ${article.title}`,
          url: `/articles/${article.primaryCategory.slug}/${article.slug}`,
          type: "ARTICLE_PUBLISHED",
          image: article.featuredImageUrl ?? null,
          tag: `article-${article.id}`,
        },
        {
          preferenceTypes: ["ARTICLE_PUBLISHED", "CATEGORY_UPDATES"],
          eventKey: `article_push:${article.id}`,
          sendFn: options?.sendFn,
          bypassConfigCheck: options?.bypassConfigCheck,
        },
      );
    } catch (err) {
      this.logger.warn(
        `Article push dispatch skipped (${article.id}): ${err instanceof Error ? err.message : String(err)}`,
      );
      return { targeted: 0, sent: 0, deactivated: 0, retried: 0, failed: 0 };
    }
  }

  async dispatchWeeklyDigestPush(
    readerIds: string[],
    summary: { headline: string; digestKey: string },
    options?: {
      sendFn?: typeof webpush.sendNotification;
      bypassConfigCheck?: boolean;
    },
  ): Promise<PushDeliverySummary> {
    return this.sendToReaders(
      readerIds,
      {
        id: `digest-${summary.digestKey}`,
        title: "TrendingLines Weekly Edition",
        body: summary.headline,
        url: "/account?tab=notifications",
        type: "WEEKLY_DIGEST",
        tag: `digest-${summary.digestKey}`,
      },
      {
        preferenceTypes: ["WEEKLY_DIGEST"],
        eventKey: `weekly_digest_push:${summary.digestKey}`,
        sendFn: options?.sendFn,
        bypassConfigCheck: options?.bypassConfigCheck,
      },
    );
  }

  async dispatchGovtAlertPush(
    readerIds: string[],
    input: {
      noticeId: string;
      slug: string;
      title: string;
      department: string;
      revisionNumber: number;
    },
  ): Promise<PushDeliverySummary> {
    return this.sendToReaders(
      readerIds,
      {
        id: `govt-${input.noticeId}-rev${input.revisionNumber}`,
        title: `[${input.department}] Official Update`,
        body: input.title,
        url: `/govt-jobs/${input.slug}`,
        type: "GOVT_JOB_ALERT",
        tag: `govt-${input.noticeId}`,
      },
      {
        preferenceTypes: ["CATEGORY_UPDATES"],
        eventKey: `govt_push:${input.noticeId}:rev${input.revisionNumber}`,
      },
    );
  }
}
