import { Inject, Injectable, Logger, Optional } from "@nestjs/common";
import { PushNotificationsService } from "../../modules/push-notifications/push-notifications.service";
import { NotificationsService } from "../../notifications/notifications.service";
import { PrismaService } from "../../prisma/prisma.service";

export type GovtAlertEventType =
  | "GOVT_JOB_ALERT"
  | "GOVT_RESULT_ALERT"
  | "GOVT_ADMIT_CARD_ALERT"
  | "GOVT_ANSWER_KEY_ALERT"
  | "GOVT_DEADLINE_ALERT"
  | "GOVT_DATE_CHANGE_ALERT"
  | "GOVT_EXAM_POSTPONED_ALERT"
  | "GOVT_RECRUITMENT_CANCELLED"
  | "GOVT_NOTICE_CORRECTION";

@Injectable()
export class GovtJobsNotificationService {
  private readonly logger = new Logger(GovtJobsNotificationService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(NotificationsService)
    private readonly notificationsService: NotificationsService,
    @Optional()
    @Inject(PushNotificationsService)
    private readonly pushNotifications?: PushNotificationsService,
  ) {}

  mapNoticeTypeToAlertEvent(noticeType: string): GovtAlertEventType {
    switch (noticeType) {
      case "RESULT":
      case "FINAL_SELECTION":
        return "GOVT_RESULT_ALERT";
      case "ADMIT_CARD":
      case "EXAM_CITY_SLIP":
        return "GOVT_ADMIT_CARD_ALERT";
      case "ANSWER_KEY":
        return "GOVT_ANSWER_KEY_ALERT";
      case "DATE_EXTENSION":
        return "GOVT_DATE_CHANGE_ALERT";
      case "APPLICATION_CORRECTION":
        return "GOVT_NOTICE_CORRECTION";
      case "CANCELLATION":
        return "GOVT_RECRUITMENT_CANCELLED";
      case "EXAM_DATE":
        return "GOVT_EXAM_POSTPONED_ALERT";
      default:
        return "GOVT_JOB_ALERT";
    }
  }

  async resolveSubscribedUserIds(input: {
    noticeId: string;
    department: string;
    state?: string | null;
  }): Promise<string[]> {
    const scopeFilters: Array<{ scopeType: string; scopeValue: string }> = [
      { scopeType: "ALL", scopeValue: "ALL" },
      { scopeType: "DEPARTMENT", scopeValue: input.department },
      { scopeType: "NOTICE", scopeValue: input.noticeId },
    ];
    if (input.state) {
      scopeFilters.push({ scopeType: "STATE", scopeValue: input.state });
    }

    const [catSubs, govtSubs] = await Promise.all([
      this.prisma.categorySubscription?.findMany?.({
        where: {
          category: { slug: "government-jobs" },
          user: { status: "ACTIVE", deletedAt: null },
        },
        select: { userId: true },
      }) ?? [],
      this.prisma.govtSubscription?.findMany?.({
        where: {
          OR: scopeFilters,
          user: { status: "ACTIVE", deletedAt: null },
        },
        select: { userId: true },
      }) ?? [],
    ]);

    return Array.from(
      new Set([
        ...catSubs.map((s) => s.userId),
        ...govtSubs.map((s) => s.userId),
      ]),
    );
  }

  async dispatchNoticeAlert(input: {
    noticeId: string;
    slug: string;
    title: string;
    department: string;
    state?: string | null;
    eventType: GovtAlertEventType;
    revisionNumber: number;
    summaryBody: string;
  }): Promise<{ deliveredCount: number; skippedDuplicates: number }> {
    const recipientIds = await this.resolveSubscribedUserIds({
      noticeId: input.noticeId,
      department: input.department,
      state: input.state,
    });

    let deliveredCount = 0;
    let skippedDuplicates = 0;

    for (const recipientUserId of recipientIds) {
      const idempotencyKey = `${input.noticeId}:${input.eventType}:rev${input.revisionNumber}:${recipientUserId}`;
      try {
        const existing = await this.prisma.govtNotificationDelivery?.findUnique?.({
          where: { idempotencyKey },
          select: { id: true },
        });
        if (existing) {
          skippedDuplicates += 1;
          continue;
        }

        await this.prisma.govtNotificationDelivery?.create?.({
          data: {
            noticeId: input.noticeId,
            recipientUserId,
            eventType: input.eventType,
            channel: "IN_APP",
            revisionNumber: input.revisionNumber,
            idempotencyKey,
            status: "SENT",
            deliveredAt: new Date(),
          },
        });

        await this.notificationsService.createNotification({
          recipientUserId,
          type: input.eventType,
          title: `[${input.department}] ${input.title.slice(0, 140)}`,
          body: `${input.summaryBody} (/govt-jobs/${input.slug})`,
        });

        deliveredCount += 1;
      } catch (err) {
        this.logger.warn(
          `Govt alert skipped for ${recipientUserId}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    if (deliveredCount > 0) {
      void this.pushNotifications?.dispatchGovtAlertPush(recipientIds, {
        noticeId: input.noticeId,
        slug: input.slug,
        title: input.title,
        department: input.department,
        revisionNumber: input.revisionNumber,
      });
    }

    return { deliveredCount, skippedDuplicates };
  }

  async monitorUpcomingDeadlines(now = new Date()): Promise<{ alertsSent: number }> {
    const horizon = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const notices =
      (await this.prisma.govtNotice?.findMany?.({
        where: {
          status: "PUBLISHED",
          verificationStatus: {
            in: ["OFFICIALLY_VERIFIED", "CORRECTED", "PENDING_VERIFICATION"],
          },
          lastDate: { gte: now, lte: horizon },
        },
        select: {
          id: true,
          slug: true,
          title: true,
          department: true,
          state: true,
          lastDate: true,
          currentRevision: true,
        },
        take: 40,
      })) ?? [];

    let alertsSent = 0;

    for (const notice of notices) {
      if (!notice.lastDate) continue;
      const daysLeft = Math.ceil(
        (notice.lastDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000),
      );
      if (![7, 3, 1, 0].includes(daysLeft)) continue;

      const label =
        daysLeft === 0
          ? "Deadline Today"
          : daysLeft === 1
            ? "1 Day Left to Apply"
            : `${daysLeft} Days Left to Apply`;

      const res = await this.dispatchNoticeAlert({
        noticeId: notice.id,
        slug: notice.slug,
        title: `${label}: ${notice.title}`,
        department: notice.department,
        state: notice.state,
        eventType: "GOVT_DEADLINE_ALERT",
        revisionNumber: notice.currentRevision * 100 + daysLeft,
        summaryBody: `Application closes on ${notice.lastDate.toISOString().slice(0, 10)}.`,
      });
      alertsSent += res.deliveredCount;
    }

    return { alertsSent };
  }
}
