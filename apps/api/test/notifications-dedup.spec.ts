import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { resetEnvCacheForTesting } from "../src/config/env";
import {
  deduplicateRecipients,
  NotificationsService,
  signUnsubscribeToken,
  verifyUnsubscribeToken,
} from "../src/notifications/notifications.service";
import type { PrismaService } from "../src/prisma/prisma.service";

describe("Notifications Outbox Deduplication & Unsubscribe Security", () => {
  it("deduplicates subscribers across category + creator and excludes author", () => {
    const readerBoth = {
      id: "user-1",
      email: "reader1@example.com",
      name: "Reader One",
      status: "ACTIVE",
      deletedAt: null,
    };
    const author = {
      id: "author-1",
      email: "author@example.com",
      name: "Author",
      status: "ACTIVE",
      deletedAt: null,
    };
    const suspended = {
      id: "user-2",
      email: "sus@example.com",
      name: "Suspended",
      status: "SUSPENDED",
      deletedAt: null,
    };

    const deduped = deduplicateRecipients(
      [readerBoth, author, suspended],
      [readerBoth],
      "author-1",
    );

    expect(deduped).toHaveLength(1);
    expect(deduped[0]!.id).toBe("user-1");
  });

  it("creates at most 1 Notification and 1 EmailJob per subscriber and skips suppressed emails", async () => {
    const notifCreate = vi.fn().mockResolvedValue({ id: "notif-1" });
    const emailJobCreate = vi.fn().mockResolvedValue({ id: "job-1" });
    const outboxUpdate = vi.fn().mockResolvedValue({ status: "PROCESSED" });

    const prisma = {
      outboxEvent: {
        findUnique: vi.fn().mockResolvedValue({
          id: "evt-1",
          eventType: "ARTICLE_PUBLISHED",
          aggregateId: "art-1",
          status: "PENDING",
        }),
        update: outboxUpdate,
      },
      article: {
        findFirst: vi.fn().mockResolvedValue({
          id: "art-1",
          title: "Cloud Governance 2026",
          authorId: "author-1",
          primaryCategoryId: "cat-tech",
          author: { id: "author-1", name: "Maya" },
          primaryCategory: { id: "cat-tech", name: "Technology" },
          extraCategories: [],
        }),
      },
      categorySubscription: {
        findMany: vi.fn().mockResolvedValue([
          {
            user: {
              id: "reader-1",
              email: "reader1@example.com",
              name: "Reader 1",
              status: "ACTIVE",
              deletedAt: null,
            },
          },
          {
            user: {
              id: "reader-suppressed",
              email: "bounced@example.com",
              name: "Bounced Reader",
              status: "ACTIVE",
              deletedAt: null,
            },
          },
        ]),
      },
      creatorSubscription: {
        findMany: vi.fn().mockResolvedValue([
          {
            subscriber: {
              id: "reader-1",
              email: "reader1@example.com",
              name: "Reader 1",
              status: "ACTIVE",
              deletedAt: null,
            },
          },
        ]),
      },
      notificationPreference: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      emailSuppression: {
        findMany: vi.fn().mockResolvedValue([{ email: "bounced@example.com" }]),
      },
      notification: {
        findMany: vi.fn().mockResolvedValue([]),
        create: notifCreate,
      },
      emailJob: {
        findMany: vi.fn().mockResolvedValue([]),
        create: emailJobCreate,
      },
    } as unknown as PrismaService;

    const service = new NotificationsService(prisma);
    const result = await service.processArticlePublishedEvent("evt-1");

    expect(result.notificationsCreated).toBe(2);
    expect(result.emailJobsCreated).toBe(1);
    expect(notifCreate).toHaveBeenCalledTimes(2);
    expect(emailJobCreate).toHaveBeenCalledTimes(1);
    expect(emailJobCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          recipientUserId: "reader-1",
          idempotencyKey: "article_published:art-1:reader-1",
        }),
      }),
    );
    expect(outboxUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "PROCESSED" }),
      }),
    );
  });

  it("signs and verifies HMAC unsubscribe tokens and rejects tampered tokens", () => {
    process.env.DATABASE_URL = "postgresql://u:p@localhost:5432/db";
    process.env.JWT_ACCESS_SECRET = "a_very_secure_test_secret_of_at_least_32_chars";
    resetEnvCacheForTesting();

    const token = signUnsubscribeToken("user-42", "Reader@Example.com");
    const claims = verifyUnsubscribeToken(token);
    expect(claims).toEqual({
      userId: "user-42",
      email: "reader@example.com",
    });

    expect(() => verifyUnsubscribeToken(`${token}tampered`)).toThrow(
      BadRequestException,
    );
  });

  it("respects IN_APP preference opt-outs and dispatches role-scoped notifications cleanly", async () => {
    const createMock = vi.fn().mockResolvedValue({ id: "n-new" });
    const prisma = {
      notificationPreference: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce({ enabled: false, frequency: "NONE" })
          .mockResolvedValue(null),
      },
      notification: { create: createMock },
      user: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ id: "admin-1" }, { id: "admin-2" }]),
      },
      editorCategoryAssignment: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ editorId: "editor-1" }, { editorId: "editor-2" }]),
      },
    } as unknown as PrismaService;

    const service = new NotificationsService(prisma);

    // First call opted out
    const skipped = await service.createNotification({
      recipientUserId: "reader-opt-out",
      type: "SECURITY_ALERT",
      title: "Opted Out",
      body: "Should be skipped",
    });
    expect(skipped).toBeNull();
    expect(createMock).not.toHaveBeenCalled();

    // notifyActiveAdmins excluding admin-1 notifies only admin-2
    const adminNotified = await service.notifyActiveAdmins({
      type: "MODERATION_ESCALATION",
      title: "Escalation",
      body: "Needs review",
      excludeUserId: "admin-1",
    });
    expect(adminNotified).toBe(1);

    // notifyScopedCategoryEditors deduplicates author + scoped editors
    const editorNotified = await service.notifyScopedCategoryEditors({
      categoryId: "cat-tech",
      authorId: "editor-1",
      type: "CONTENT_FLAGGED",
      title: "Flagged comment",
      body: "Inspect comment",
    });
    expect(editorNotified).toBe(2);
    expect(createMock).toHaveBeenCalledTimes(3);
  });
});
