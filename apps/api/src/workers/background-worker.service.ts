import {
  Inject,
  Injectable,
  Logger,
  Optional,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { loadEnv } from "../config/env";
import { GovtJobsNotificationService } from "../govt-jobs/services/govt-jobs-notification.service";
import { GovtJobsSyncService } from "../govt-jobs/services/govt-jobs-sync.service";
import {
  NotificationsService,
  signUnsubscribeToken,
} from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import {
  buildArticlePublishedEmail,
  EmailTransportService,
} from "./email-transport.service";

@Injectable()
export class BackgroundWorkerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BackgroundWorkerService.name);
  private schedulerTimer: NodeJS.Timeout | null = null;
  private outboxTimer: NodeJS.Timeout | null = null;
  private govtJobsTimer: NodeJS.Timeout | null = null;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(NotificationsService)
    private readonly notificationsService: NotificationsService,
    @Inject(EmailTransportService)
    private readonly emailTransport: EmailTransportService,
    @Optional()
    @Inject(GovtJobsSyncService)
    private readonly govtJobsSync?: GovtJobsSyncService,
    @Optional()
    @Inject(GovtJobsNotificationService)
    private readonly govtJobsNotifier?: GovtJobsNotificationService,
  ) {}

  onModuleInit(): void {
    const env = loadEnv();
    if (!env.ENABLE_BACKGROUND_WORKERS || env.NODE_ENV === "test") {
      return;
    }

    this.schedulerTimer = setInterval(() => {
      void this.publishDueScheduledArticles().catch((err) => {
        this.logger.warn(
          `Scheduled publisher tick failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      });
    }, 60_000);
    this.schedulerTimer.unref();

    this.outboxTimer = setInterval(() => {
      void this.drainPendingOutboxEvents()
        .then(() => this.dispatchQueuedEmailJobs())
        .catch((err) => {
          this.logger.warn(
            `Outbox/email worker tick failed: ${err instanceof Error ? err.message : String(err)}`,
          );
        });
    }, 15_000);
    this.outboxTimer.unref();

    // Sync due Government Jobs / Result sources & monitor deadlines every 5 min
    if (this.govtJobsSync || this.govtJobsNotifier) {
      this.govtJobsTimer = setInterval(() => {
        void (async () => {
          await this.govtJobsSync?.syncAllSources({
            triggeredBy: "SCHEDULED",
            onlyDue: true,
          });
          await this.govtJobsNotifier?.monitorUpcomingDeadlines();
        })().catch((err) => {
          this.logger.warn(
            `Govt jobs worker tick failed: ${err instanceof Error ? err.message : String(err)}`,
          );
        });
      }, 5 * 60_000);
      this.govtJobsTimer.unref();
    }
  }

  onModuleDestroy(): void {
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.outboxTimer) {
      clearInterval(this.outboxTimer);
      this.outboxTimer = null;
    }
    if (this.govtJobsTimer) {
      clearInterval(this.govtJobsTimer);
      this.govtJobsTimer = null;
    }
  }

  async publishDueScheduledArticles(
    now = new Date(),
  ): Promise<{ publishedCount: number }> {
    const dueArticles = await this.prisma.article.findMany({
      where: {
        status: "SCHEDULED",
        deletedAt: null,
        scheduledAt: { lte: now },
      },
      select: {
        id: true,
        title: true,
        slug: true,
        authorId: true,
        primaryCategoryId: true,
      },
      take: 25,
    });

    let publishedCount = 0;

    for (const art of dueArticles) {
      let outboxId: string | null = null;
      await this.prisma.$transaction(async (tx) => {
        await tx.article.update({
          where: { id: art.id },
          data: {
            status: "PUBLISHED",
            publishedAt: now,
            scheduledAt: null,
          },
        });

        const evt = await tx.outboxEvent.create({
          data: {
            eventType: "ARTICLE_PUBLISHED",
            aggregateId: art.id,
            payload: {
              articleId: art.id,
              authorId: art.authorId,
              primaryCategoryId: art.primaryCategoryId,
              title: art.title,
              slug: art.slug,
            },
            status: "PENDING",
          },
        });
        outboxId = evt.id;
      });

      if (outboxId) {
        void this.notificationsService
          .processArticlePublishedEvent?.(outboxId)
          ?.catch?.(() => undefined);
      }
      void this.notificationsService.createNotification?.({
        recipientUserId: art.authorId,
        articleId: art.id,
        type: "SCHEDULED_ARTICLE_PUBLISHED",
        title: `Scheduled story went live: ${art.title}`,
        body: "Your scheduled article was published automatically on TrendingLines.",
      });
      void this.notificationsService.notifyActiveAdmins?.({
        excludeUserId: art.authorId,
        articleId: art.id,
        type: "ARTICLE_PUBLISHED_GLOBAL",
        title: `Scheduled story published: ${art.title}`,
        body: "Auto-published on schedule and queued for subscriber delivery.",
      });

      publishedCount += 1;
    }

    return { publishedCount };
  }

  async drainPendingOutboxEvents(
    limit = 20,
  ): Promise<{ processedCount: number }> {
    const events = await this.prisma.outboxEvent.findMany({
      where: {
        eventType: "ARTICLE_PUBLISHED",
        OR: [
          { status: "PENDING" },
          { status: "FAILED", attempts: { lt: 5 } },
        ],
      },
      orderBy: { createdAt: "asc" },
      take: limit,
    });

    let processedCount = 0;
    for (const evt of events) {
      try {
        await this.notificationsService.processArticlePublishedEvent(evt.id);
        processedCount += 1;
      } catch (err) {
        this.logger.warn(
          `Outbox event ${evt.id} retry deferred: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    return { processedCount };
  }

  async dispatchQueuedEmailJobs(
    limit = 25,
    now = new Date(),
  ): Promise<{
    sent: number;
    suppressed: number;
    retried: number;
    failed: number;
  }> {
    const env = loadEnv();
    const jobs = await this.prisma.emailJob.findMany({
      where: {
        status: "QUEUED",
        templateKey: { in: ["ARTICLE_PUBLISHED", "article_published"] },
        OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }],
      },
      orderBy: { createdAt: "asc" },
      take: limit,
      include: {
        article: {
          select: {
            title: true,
            slug: true,
            author: { select: { name: true } },
            primaryCategory: { select: { name: true, slug: true } },
          },
        },
      },
    });

    let sent = 0;
    let suppressed = 0;
    let retried = 0;
    let failed = 0;

    for (const job of jobs) {
      const normalizedEmail = job.recipientEmailSnapshot.trim().toLowerCase();
      const suppression = await this.prisma.emailSuppression.findUnique({
        where: { email: normalizedEmail },
      });

      if (suppression) {
        await this.prisma.emailJob.update({
          where: { id: job.id },
          data: { status: "SUPPRESSED", lastErrorCode: suppression.reason },
        });
        suppressed += 1;
        continue;
      }

      const token = signUnsubscribeToken(
        job.recipientUserId ?? "guest",
        normalizedEmail,
      );
      const unsubscribeUrl = `${env.API_URL}/api/v1/email/unsubscribe?token=${encodeURIComponent(token)}`;
      const articleUrl = job.article
        ? `${env.WEB_URL}/articles/${job.article.primaryCategory.slug}/${job.article.slug}`
        : env.WEB_URL;

      const emailPayload = buildArticlePublishedEmail({
        articleTitle: job.article?.title ?? "TrendingLines Editorial Update",
        articleUrl,
        authorName: job.article?.author.name ?? "TrendingLines Desk",
        categoryName: job.article?.primaryCategory.name ?? "Edition",
        unsubscribeUrl,
      });

      try {
        const result = await this.emailTransport.sendEmail({
          to: normalizedEmail,
          subject: emailPayload.subject,
          html: emailPayload.html,
          text: emailPayload.text,
          idempotencyKey: job.idempotencyKey,
        });

        await this.prisma.emailJob.update({
          where: { id: job.id },
          data: {
            status: "SENT",
            sentAt: now,
            providerMessageId: result.providerMessageId,
            attemptCount: { increment: 1 },
          },
        });
        sent += 1;
      } catch (err) {
        const nextAttempt = job.attemptCount + 1;
        const errCode = err instanceof Error ? err.message : "EMAIL_SEND_ERROR";
        if (nextAttempt >= 5) {
          await this.prisma.emailJob.update({
            where: { id: job.id },
            data: {
              status: "FAILED",
              attemptCount: nextAttempt,
              lastErrorCode: errCode.slice(0, 120),
            },
          });
          void this.notificationsService.notifyActiveAdmins?.({
            type: "EMAIL_DELIVERY_FAILED",
            title: "Email delivery permanently failed",
            body: `Template ${job.templateKey} failed after 5 attempts (${errCode.slice(0, 90)}).`,
          });
          failed += 1;
        } else {
          const backoffMs = Math.pow(2, nextAttempt) * 60_000;
          await this.prisma.emailJob.update({
            where: { id: job.id },
            data: {
              status: "QUEUED",
              attemptCount: nextAttempt,
              nextAttemptAt: new Date(now.getTime() + backoffMs),
              lastErrorCode: errCode.slice(0, 120),
            },
          });
          retried += 1;
        }
      }
    }

    return { sent, suppressed, retried, failed };
  }
}
