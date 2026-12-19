import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  Optional,
  UnauthorizedException,
} from "@nestjs/common";
import type { EmailJobStatus, Prisma } from "@trendinglines/database";
import { createHmac, timingSafeEqual } from "node:crypto";
import { loadEnv } from "../config/env";
import { PushNotificationsService } from "../modules/push-notifications/push-notifications.service";
import { PrismaService } from "../prisma/prisma.service";

export interface SubscriberCandidate {
  id: string;
  email: string;
  name: string;
  status: string;
  deletedAt: Date | null;
}

export function deduplicateRecipients(
  categorySubscribers: SubscriberCandidate[],
  creatorSubscribers: SubscriberCandidate[],
  authorId: string,
): SubscriberCandidate[] {
  const unique = new Map<string, SubscriberCandidate>();

  for (const user of [...categorySubscribers, ...creatorSubscribers]) {
    if (
      user.id === authorId ||
      user.status !== "ACTIVE" ||
      user.deletedAt !== null
    ) {
      continue;
    }
    if (!unique.has(user.id)) {
      unique.set(user.id, user);
    }
  }

  return Array.from(unique.values());
}

function getUnsubscribeSecret(): string {
  const env = loadEnv();
  return env.EMAIL_UNSUBSCRIBE_SECRET.trim() || env.JWT_ACCESS_SECRET;
}

export function signUnsubscribeToken(userId: string, email: string): string {
  const payload = Buffer.from(
    JSON.stringify({ userId, email: email.trim().toLowerCase() }),
    "utf8",
  ).toString("base64url");
  const sig = createHmac("sha256", getUnsubscribeSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(token: string): {
  userId: string;
  email: string;
} {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new BadRequestException({
      code: "INVALID_UNSUBSCRIBE_TOKEN",
      message: "Malformed unsubscribe token.",
    });
  }
  const [payloadPart, sigPart] = parts;
  const expectedSig = createHmac("sha256", getUnsubscribeSecret())
    .update(payloadPart)
    .digest("base64url");

  const actualBuf = Buffer.from(sigPart, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    actualBuf.length !== expectedBuf.length ||
    !timingSafeEqual(actualBuf, expectedBuf)
  ) {
    throw new BadRequestException({
      code: "INVALID_UNSUBSCRIBE_TOKEN",
      message: "Invalid unsubscribe token signature.",
    });
  }

  let parsed: { userId?: string; email?: string };
  try {
    parsed = JSON.parse(
      Buffer.from(payloadPart, "base64url").toString("utf8"),
    ) as { userId?: string; email?: string };
  } catch {
    throw new BadRequestException({
      code: "INVALID_UNSUBSCRIBE_TOKEN",
      message: "Unreadable unsubscribe token payload.",
    });
  }

  if (!parsed.userId || !parsed.email) {
    throw new BadRequestException({
      code: "INVALID_UNSUBSCRIBE_TOKEN",
      message: "Incomplete unsubscribe token claims.",
    });
  }

  return { userId: parsed.userId, email: parsed.email };
}

export interface ResendWebhookPayload {
  type: string;
  created_at?: string;
  data?: {
    email_id?: string;
    to?: string[];
    id?: string;
  };
  eventId?: string;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional()
    @Inject(PushNotificationsService)
    private readonly pushNotifications?: PushNotificationsService,
  ) {}

  async createNotification(input: {
    recipientUserId: string;
    type: string;
    title: string;
    body: string;
    articleId?: string | null;
  }): Promise<{ id: string } | null> {
    try {
      const pref = await this.prisma.notificationPreference?.findFirst?.({
        where: {
          userId: input.recipientUserId,
          channel: "IN_APP",
          notificationType: { in: [input.type, "ALL"] },
        },
      });
      if (pref && (!pref.enabled || pref.frequency === "NONE")) {
        return null;
      }

      return await this.prisma.notification.create({
        data: {
          recipientUserId: input.recipientUserId,
          articleId: input.articleId ?? null,
          type: input.type.slice(0, 60),
          title: input.title.slice(0, 200),
          body: input.body,
        },
        select: { id: true },
      });
    } catch (err) {
      this.logger.warn(
        `Skipped in-app notification (${input.type}): ${err instanceof Error ? err.message : String(err)}`,
      );
      return null;
    }
  }

  async notifyUsers(
    recipientUserIds: string[],
    input: {
      type: string;
      title: string;
      body: string;
      articleId?: string | null;
      excludeUserId?: string;
      excludeUserIds?: string[];
    },
  ): Promise<number> {
    const excluded = new Set<string>(
      [
        ...(input.excludeUserId ? [input.excludeUserId] : []),
        ...(input.excludeUserIds ?? []),
      ].filter(Boolean),
    );
    const uniqueIds = Array.from(new Set(recipientUserIds)).filter(
      (id) => Boolean(id) && !excluded.has(id),
    );
    let created = 0;
    for (const recipientUserId of uniqueIds) {
      const res = await this.createNotification({
        recipientUserId,
        type: input.type,
        title: input.title,
        body: input.body,
        articleId: input.articleId,
      });
      if (res) created += 1;
    }
    return created;
  }

  async notifyActiveAdmins(input: {
    type: string;
    title: string;
    body: string;
    articleId?: string | null;
    excludeUserId?: string;
  }): Promise<number> {
    try {
      const admins =
        (await this.prisma.user?.findMany?.({
          where: {
            role: "SUPER_ADMIN",
            status: "ACTIVE",
            deletedAt: null,
          },
          select: { id: true },
        })) ?? [];
      return await this.notifyUsers(
        admins.map((a) => a.id),
        input,
      );
    } catch (err) {
      this.logger.warn(
        `Failed notifying admins (${input.type}): ${err instanceof Error ? err.message : String(err)}`,
      );
      return 0;
    }
  }

  async notifyScopedCategoryEditors(input: {
    categoryId: string;
    type: string;
    title: string;
    body: string;
    articleId?: string | null;
    authorId?: string | null;
    excludeUserId?: string;
    excludeUserIds?: string[];
  }): Promise<number> {
    try {
      const assignments =
        (await this.prisma.editorCategoryAssignment?.findMany?.({
          where: {
            categoryId: input.categoryId,
            editor: { role: "EDITOR", status: "ACTIVE", deletedAt: null },
          },
          select: { editorId: true },
        })) ?? [];

      const recipientIds = [
        ...(input.authorId ? [input.authorId] : []),
        ...assignments.map((a) => a.editorId),
      ];
      return await this.notifyUsers(recipientIds, input);
    } catch (err) {
      this.logger.warn(
        `Failed notifying scoped editors (${input.type}): ${err instanceof Error ? err.message : String(err)}`,
      );
      return 0;
    }
  }

  async processArticlePublishedEvent(outboxEventId: string): Promise<{
    notificationsCreated: number;
    emailJobsCreated: number;
  }> {
    const outbox = await this.prisma.outboxEvent.findUnique({
      where: { id: outboxEventId },
    });

    if (!outbox || outbox.eventType !== "ARTICLE_PUBLISHED") {
      return { notificationsCreated: 0, emailJobsCreated: 0 };
    }
    if (outbox.status === "PROCESSED") {
      return { notificationsCreated: 0, emailJobsCreated: 0 };
    }

    await this.prisma.outboxEvent.update({
      where: { id: outbox.id },
      data: { status: "PROCESSING", attempts: { increment: 1 } },
    });

    try {
      const article = await this.prisma.article.findFirst({
        where: { id: outbox.aggregateId, status: "PUBLISHED", deletedAt: null },
        include: {
          author: { select: { id: true, name: true } },
          primaryCategory: { select: { id: true, name: true, slug: true } },
          extraCategories: { select: { categoryId: true } },
        },
      });

      if (!article) {
        await this.prisma.outboxEvent.update({
          where: { id: outbox.id },
          data: { status: "PROCESSED", processedAt: new Date() },
        });
        return { notificationsCreated: 0, emailJobsCreated: 0 };
      }

      const categoryIds = Array.from(
        new Set([
          article.primaryCategoryId,
          ...article.extraCategories.map((c) => c.categoryId),
        ]),
      );

      const [categorySubs, creatorSubs] = await Promise.all([
        this.prisma.categorySubscription.findMany({
          where: { categoryId: { in: categoryIds } },
          include: {
            user: {
              select: {
                id: true,
                email: true,
                name: true,
                status: true,
                deletedAt: true,
              },
            },
          },
        }),
        this.prisma.creatorSubscription.findMany({
          where: { creatorId: article.authorId },
          include: {
            subscriber: {
              select: {
                id: true,
                email: true,
                name: true,
                status: true,
                deletedAt: true,
              },
            },
          },
        }),
      ]);

      const recipients = deduplicateRecipients(
        categorySubs.map((s) => s.user),
        creatorSubs.map((s) => s.subscriber),
        article.authorId,
      );

      if (recipients.length === 0) {
        await this.prisma.outboxEvent.update({
          where: { id: outbox.id },
          data: { status: "PROCESSED", processedAt: new Date() },
        });
        if ((article as { isBreaking?: boolean }).isBreaking) {
          void this.pushNotifications?.dispatchArticlePublished({
            id: article.id,
            title: article.title,
            slug: (article as { slug?: string }).slug ?? article.id,
            authorId: article.authorId,
            isBreaking: true,
            primaryCategoryId: article.primaryCategoryId,
            primaryCategory: {
              id: article.primaryCategory.id,
              name: article.primaryCategory.name,
              slug:
                (article.primaryCategory as { slug?: string }).slug ??
                "news",
            },
            extraCategories: article.extraCategories,
            author: article.author,
          });
        }
        return { notificationsCreated: 0, emailJobsCreated: 0 };
      }

      const recipientIds = recipients.map((r) => r.id);
      const recipientEmails = recipients.map((r) =>
        r.email.trim().toLowerCase(),
      );

      const [preferences, suppressions, existingNotifications, existingJobs] =
        await Promise.all([
          this.prisma.notificationPreference.findMany({
            where: {
              userId: { in: recipientIds },
              notificationType: { in: ["ARTICLE_PUBLISHED", "ALL"] },
            },
          }),
          this.prisma.emailSuppression.findMany({
            where: { email: { in: recipientEmails } },
            select: { email: true },
          }),
          this.prisma.notification.findMany({
            where: {
              articleId: article.id,
              type: "ARTICLE_PUBLISHED",
              recipientUserId: { in: recipientIds },
            },
            select: { recipientUserId: true },
          }),
          this.prisma.emailJob.findMany({
            where: {
              idempotencyKey: {
                in: recipients.map((r) => `article_published:${article.id}:${r.id}`),
              },
            },
            select: { idempotencyKey: true },
          }),
        ]);

      const prefMap = new Map<string, { enabled: boolean; frequency: string }>();
      for (const pref of preferences) {
        const key = `${pref.userId}:${pref.channel}`;
        if (pref.notificationType === "ARTICLE_PUBLISHED" || !prefMap.has(key)) {
          prefMap.set(key, {
            enabled: pref.enabled,
            frequency: pref.frequency,
          });
        }
      }

      const suppressedSet = new Set(suppressions.map((s) => s.email.toLowerCase()));
      const existingNotifUsers = new Set(
        existingNotifications.map((n) => n.recipientUserId),
      );
      const existingJobKeys = new Set(existingJobs.map((j) => j.idempotencyKey));

      let notificationsCreated = 0;
      let emailJobsCreated = 0;

      for (const recipient of recipients) {
        const inAppPref = prefMap.get(`${recipient.id}:IN_APP`);
        const allowInApp = inAppPref ? inAppPref.enabled : true;

        if (allowInApp && !existingNotifUsers.has(recipient.id)) {
          await this.prisma.notification.create({
            data: {
              recipientUserId: recipient.id,
              articleId: article.id,
              type: "ARTICLE_PUBLISHED",
              title: `${article.primaryCategory.name}: ${article.title}`,
              body: `New story by ${article.author.name}`,
            },
          });
          notificationsCreated += 1;
        }

        const emailPref = prefMap.get(`${recipient.id}:EMAIL`);
        const allowEmail = emailPref
          ? emailPref.enabled && emailPref.frequency !== "NONE"
          : true;
        const normalizedEmail = recipient.email.trim().toLowerCase();
        const idempotencyKey = `article_published:${article.id}:${recipient.id}`;

        if (
          allowEmail &&
          !suppressedSet.has(normalizedEmail) &&
          !existingJobKeys.has(idempotencyKey)
        ) {
          await this.prisma.emailJob.create({
            data: {
              recipientUserId: recipient.id,
              recipientEmailSnapshot: normalizedEmail,
              articleId: article.id,
              templateKey: "article_published",
              idempotencyKey,
              status: "QUEUED",
            },
          });
          emailJobsCreated += 1;
        }
      }

      await this.prisma.outboxEvent.update({
        where: { id: outbox.id },
        data: { status: "PROCESSED", processedAt: new Date() },
      });

      void this.pushNotifications?.dispatchArticlePublished({
        id: article.id,
        title: article.title,
        slug: (article as { slug?: string }).slug ?? article.id,
        authorId: article.authorId,
        isBreaking: Boolean((article as { isBreaking?: boolean }).isBreaking),
        primaryCategoryId: article.primaryCategoryId,
        primaryCategory: {
          id: article.primaryCategory.id,
          name: article.primaryCategory.name,
          slug:
            (article.primaryCategory as { slug?: string }).slug ?? "news",
        },
        extraCategories: article.extraCategories,
        author: article.author,
      });

      return { notificationsCreated, emailJobsCreated };
    } catch (error) {
      await this.prisma.outboxEvent.update({
        where: { id: outbox.id },
        data: {
          status: "FAILED",
          lastError: error instanceof Error ? error.message : String(error),
        },
      });
      throw error;
    }
  }

  async handleResendWebhook(
    payload: ResendWebhookPayload,
    rawBody: string,
    signatureHeader?: string,
  ) {
    const env = loadEnv();
    const webhookSecret = env.RESEND_WEBHOOK_SECRET.trim();
    if (webhookSecret) {
      if (!signatureHeader) {
        throw new UnauthorizedException({
          code: "INVALID_WEBHOOK_SIGNATURE",
          message: "Missing webhook signature.",
        });
      }
      const expected = createHmac("sha256", webhookSecret)
        .update(rawBody)
        .digest("hex");
      const actualBuf = Buffer.from(signatureHeader.trim(), "utf8");
      const expectedBuf = Buffer.from(expected, "utf8");
      if (
        actualBuf.length !== expectedBuf.length ||
        !timingSafeEqual(actualBuf, expectedBuf)
      ) {
        throw new UnauthorizedException({
          code: "INVALID_WEBHOOK_SIGNATURE",
          message: "Webhook signature mismatch.",
        });
      }
    }

    const eventType = payload.type || "unknown";
    const providerMessageId = payload.data?.email_id;
    const providerEventId =
      payload.eventId ?? payload.data?.id ?? `${eventType}:${providerMessageId ?? Date.now()}`;

    const existingEvent = await this.prisma.emailEvent.findUnique({
      where: { providerEventId },
    });
    if (existingEvent) {
      return { processed: true, deduplicated: true };
    }

    const job = providerMessageId
      ? await this.prisma.emailJob.findFirst({
          where: { providerMessageId },
        })
      : null;

    if (job) {
      const nextStatus: EmailJobStatus | null =
        eventType === "email.delivered"
          ? "DELIVERED"
          : eventType === "email.bounced"
            ? "BOUNCED"
            : eventType === "email.delivery_delayed"
              ? "QUEUED"
              : eventType === "email.complained"
                ? "SUPPRESSED"
                : null;

      await this.prisma.$transaction(async (tx) => {
        await tx.emailEvent.create({
          data: {
            emailJobId: job.id,
            providerEventId,
            eventType,
            occurredAt: payload.created_at
              ? new Date(payload.created_at)
              : new Date(),
            metadataJson: payload as unknown as Prisma.InputJsonValue,
          },
        });
        if (nextStatus) {
          await tx.emailJob.update({
            where: { id: job.id },
            data: { status: nextStatus },
          });
        }
      });
    }

    if (eventType === "email.bounced" || eventType === "email.complained") {
      const targets = [
        ...(payload.data?.to ?? []),
        ...(job ? [job.recipientEmailSnapshot] : []),
      ];
      for (const email of targets) {
        const normalized = email.trim().toLowerCase();
        if (!normalized) continue;
        await this.prisma.emailSuppression.upsert({
          where: { email: normalized },
          create: {
            email: normalized,
            reason: eventType === "email.bounced" ? "HARD_BOUNCE" : "COMPLAINT",
          },
          update: {
            reason: eventType === "email.bounced" ? "HARD_BOUNCE" : "COMPLAINT",
          },
        });
      }

      await this.notifyActiveAdmins({
        type: "EMAIL_DELIVERY_FAILED",
        title: `Email ${eventType === "email.bounced" ? "bounced" : "complaint"} reported`,
        body: `Resend reported ${eventType} (${targets.length} recipient${targets.length === 1 ? "" : "s"} suppressed).`,
        articleId: job?.articleId ?? null,
      });
    }

    return { processed: true, deduplicated: false };
  }
}
