import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetEnvCacheForTesting } from "../src/config/env";
import type { NotificationsService } from "../src/notifications/notifications.service";
import type { PrismaService } from "../src/prisma/prisma.service";
import { BackgroundWorkerService } from "../src/workers/background-worker.service";
import type { EmailTransportService } from "../src/workers/email-transport.service";

describe("BackgroundWorkerService (Scheduler & Email Retry Worker)", () => {
  beforeEach(() => {
    process.env.DATABASE_URL = "postgresql://u:p@localhost:5432/db";
    process.env.JWT_ACCESS_SECRET =
      "a_very_secure_test_secret_of_at_least_32_chars";
    process.env.NODE_ENV = "test";
    resetEnvCacheForTesting();
  });

  it("publishes due SCHEDULED articles inside a transaction and emits ARTICLE_PUBLISHED outbox event", async () => {
    const dueArticle = {
      id: "art-sched-1",
      title: "Scheduled Morning Brief",
      slug: "scheduled-morning-brief",
      authorId: "aud-1",
      primaryCategoryId: "cat-1",
    };

    const txMock = {
      article: {
        update: vi.fn().mockResolvedValue({ ...dueArticle, status: "PUBLISHED" }),
      },
      outboxEvent: {
        create: vi.fn().mockResolvedValue({ id: "outbox-sched-1" }),
      },
    };

    const prisma = {
      article: {
        findMany: vi.fn().mockResolvedValue([dueArticle]),
      },
      $transaction: vi.fn((cb: (tx: typeof txMock) => unknown) => cb(txMock)),
    } as unknown as PrismaService;

    const worker = new BackgroundWorkerService(
      prisma,
      {} as NotificationsService,
      {} as EmailTransportService,
    );

    const result = await worker.publishDueScheduledArticles(
      new Date("2026-12-07T08:00:00Z"),
    );

    expect(result.publishedCount).toBe(1);
    expect(txMock.article.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "art-sched-1" },
        data: expect.objectContaining({
          status: "PUBLISHED",
          scheduledAt: null,
        }),
      }),
    );
    expect(txMock.outboxEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          eventType: "ARTICLE_PUBLISHED",
          aggregateId: "art-sched-1",
          status: "PENDING",
        }),
      }),
    );
  });

  it("suppresses opted-out recipients, dispatches eligible jobs, and applies exponential backoff or terminal FAILED", async () => {
    const now = new Date("2026-12-07T10:00:00Z");
    const jobs = [
      {
        id: "job-suppressed",
        recipientUserId: "u-1",
        recipientEmailSnapshot: "suppressed@example.com",
        idempotencyKey: "k-1",
        attemptCount: 0,
        article: {
          title: "Story 1",
          slug: "story-1",
          author: { name: "Author" },
          primaryCategory: { name: "Tech", slug: "technology" },
        },
      },
      {
        id: "job-ok",
        recipientUserId: "u-2",
        recipientEmailSnapshot: "reader@example.com",
        idempotencyKey: "k-2",
        attemptCount: 0,
        article: {
          title: "Story 1",
          slug: "story-1",
          author: { name: "Author" },
          primaryCategory: { name: "Tech", slug: "technology" },
        },
      },
      {
        id: "job-retry",
        recipientUserId: "u-3",
        recipientEmailSnapshot: "flaky@example.com",
        idempotencyKey: "k-3",
        attemptCount: 1,
        article: null,
      },
      {
        id: "job-terminal",
        recipientUserId: "u-4",
        recipientEmailSnapshot: "dead@example.com",
        idempotencyKey: "k-4",
        attemptCount: 4,
        article: null,
      },
    ];

    const emailJobUpdate = vi.fn().mockResolvedValue({});
    const prisma = {
      emailJob: {
        findMany: vi.fn().mockResolvedValue(jobs),
        update: emailJobUpdate,
      },
      emailSuppression: {
        findUnique: vi
          .fn()
          .mockImplementation(({ where }: { where: { email: string } }) =>
            where.email === "suppressed@example.com"
              ? Promise.resolve({ email: where.email, reason: "HARD_BOUNCE" })
              : Promise.resolve(null),
          ),
      },
    } as unknown as PrismaService;

    const sendEmail = vi
      .fn()
      .mockResolvedValueOnce({ providerMessageId: "msg-ok", simulated: true })
      .mockRejectedValueOnce(new Error("RESEND_HTTP_503"))
      .mockRejectedValueOnce(new Error("RESEND_HTTP_500"));

    const worker = new BackgroundWorkerService(
      prisma,
      {} as NotificationsService,
      { sendEmail } as unknown as EmailTransportService,
    );

    const summary = await worker.dispatchQueuedEmailJobs(25, now);

    expect(summary).toEqual({ sent: 1, suppressed: 1, retried: 1, failed: 1 });
    expect(sendEmail).toHaveBeenCalledTimes(3);

    expect(emailJobUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "job-suppressed" },
        data: expect.objectContaining({ status: "SUPPRESSED" }),
      }),
    );
    expect(emailJobUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "job-ok" },
        data: expect.objectContaining({
          status: "SENT",
          providerMessageId: "msg-ok",
        }),
      }),
    );
    expect(emailJobUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "job-retry" },
        data: expect.objectContaining({
          status: "QUEUED",
          attemptCount: 2,
          lastErrorCode: "RESEND_HTTP_503",
        }),
      }),
    );
    expect(emailJobUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "job-terminal" },
        data: expect.objectContaining({
          status: "FAILED",
          attemptCount: 5,
          lastErrorCode: "RESEND_HTTP_500",
        }),
      }),
    );
  });
});
