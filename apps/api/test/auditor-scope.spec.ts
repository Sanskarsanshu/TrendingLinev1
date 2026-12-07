import { ForbiddenException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { AuditorService } from "../src/auditor/auditor.service";
import type { AuditService } from "../src/audit/audit.service";
import { PasswordService } from "../src/common/crypto/password.service";
import type { AuthenticatedPrincipal } from "../src/common/decorators/auth.decorators";
import type { NotificationsService } from "../src/notifications/notifications.service";
import type { PrismaService } from "../src/prisma/prisma.service";

const makePrincipal = (
  overrides: Partial<AuthenticatedPrincipal> = {},
): AuthenticatedPrincipal => ({
  id: "auditor-1",
  email: "auditor@trendinglines.local",
  name: "Editorial Auditor",
  role: "AUDITOR",
  sessionId: "sess-1",
  mfaVerified: true,
  permissions: [
    "article:create",
    "article:edit_own",
    "article:publish",
    "comment:moderate_assigned",
  ],
  assignedCategoryIds: ["cat-tech"],
  ...overrides,
});

describe("AuditorService Scope & Outbox Invariants", () => {
  it("rejects article creation in an unassigned category with FORBIDDEN_CATEGORY_SCOPE", async () => {
    const prisma = {} as unknown as PrismaService;
    const audit = { record: vi.fn() } as unknown as AuditService;
    const notifications = {
      processArticlePublishedEvent: vi.fn().mockResolvedValue({}),
    } as unknown as NotificationsService;

    const service = new AuditorService(
      prisma,
      audit,
      new PasswordService(),
      notifications,
    );

    await expect(
      service.createArticle(makePrincipal({ assignedCategoryIds: ["cat-tech"] }), {
        title: "Unauthorized Politics Article",
        contentJson: { type: "doc", content: [{ type: "paragraph", text: "Body" }] },
        primaryCategoryId: "cat-politics",
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it("rejects editing another auditor's article and allows SUPER_ADMIN override", async () => {
    const existing = {
      id: "art-1",
      authorId: "auditor-2",
      primaryCategoryId: "cat-tech",
      contentJson: { type: "doc", content: [] },
      plainTextContent: "",
      deletedAt: null,
    };

    const txMock = {
      articleRevision: {
        findFirst: vi.fn().mockResolvedValue({ revisionNumber: 1 }),
        create: vi.fn().mockResolvedValue({ id: "rev-2" }),
      },
      article: {
        update: vi.fn().mockResolvedValue({ ...existing, title: "Admin Override" }),
      },
    };

    const prisma = {
      article: { findFirst: vi.fn().mockResolvedValue(existing) },
      $transaction: vi.fn((cb: (tx: typeof txMock) => unknown) => cb(txMock)),
    } as unknown as PrismaService;

    const audit = { record: vi.fn().mockResolvedValue(undefined) } as unknown as AuditService;
    const notifications = {
      processArticlePublishedEvent: vi.fn().mockResolvedValue({}),
    } as unknown as NotificationsService;

    const service = new AuditorService(
      prisma,
      audit,
      new PasswordService(),
      notifications,
    );

    await expect(
      service.updateArticle(makePrincipal({ id: "auditor-1" }), "art-1", {
        title: "Attempted Hijack",
      }),
    ).rejects.toThrow(ForbiddenException);

    const adminResult = await service.updateArticle(
      makePrincipal({ id: "admin-1", role: "SUPER_ADMIN", assignedCategoryIds: [] }),
      "art-1",
      { title: "Admin Override", changeSummary: "Copyedit" },
    );

    expect(adminResult.title).toBe("Admin Override");
    expect(txMock.articleRevision.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          articleId: "art-1",
          revisionNumber: 2,
          changeSummary: "Copyedit",
        }),
      }),
    );
  });

  it("publishes article inside a transaction creating an OutboxEvent (ARTICLE_PUBLISHED)", async () => {
    const existing = {
      id: "art-10",
      title: "Zero Trust Newsroom",
      slug: "zero-trust-newsroom",
      authorId: "auditor-1",
      primaryCategoryId: "cat-tech",
      publishedAt: null,
      deletedAt: null,
    };

    const txMock = {
      article: {
        update: vi.fn().mockResolvedValue({
          ...existing,
          status: "PUBLISHED",
          publishedAt: new Date(),
        }),
      },
      outboxEvent: {
        create: vi.fn().mockResolvedValue({
          id: "outbox-10",
          eventType: "ARTICLE_PUBLISHED",
        }),
      },
    };

    const prisma = {
      article: { findFirst: vi.fn().mockResolvedValue(existing) },
      $transaction: vi.fn((cb: (tx: typeof txMock) => unknown) => cb(txMock)),
    } as unknown as PrismaService;

    const audit = { record: vi.fn().mockResolvedValue(undefined) } as unknown as AuditService;
    const notifications = {
      processArticlePublishedEvent: vi.fn().mockResolvedValue({
        notificationsCreated: 1,
        emailJobsCreated: 1,
      }),
    } as unknown as NotificationsService;

    const service = new AuditorService(
      prisma,
      audit,
      new PasswordService(),
      notifications,
    );

    const res = await service.publishArticle(makePrincipal(), "art-10");
    expect(res.outboxEventId).toBe("outbox-10");
    expect(txMock.outboxEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          eventType: "ARTICLE_PUBLISHED",
          aggregateId: "art-10",
          status: "PENDING",
        }),
      }),
    );
    expect(notifications.processArticlePublishedEvent).toHaveBeenCalledWith(
      "outbox-10",
    );
  });
});
