import { ForbiddenException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { planRbacArticleDistribution } from "../src/editor/article-distribution";
import { EditorService } from "../src/editor/editor.service";
import type { AuditService } from "../src/audit/audit.service";
import { PasswordService } from "../src/common/crypto/password.service";
import type { AuthenticatedPrincipal } from "../src/common/decorators/auth.decorators";
import type { NotificationsService } from "../src/notifications/notifications.service";
import type { PrismaService } from "../src/prisma/prisma.service";

const makePrincipal = (
  overrides: Partial<AuthenticatedPrincipal> = {},
): AuthenticatedPrincipal => ({
  id: "editor-1",
  email: "editor@trendinglines.local",
  name: "Editorial Editor",
  role: "EDITOR",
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

describe("EditorService Scope & Outbox Invariants", () => {
  it("rejects article creation in an unassigned category with FORBIDDEN_CATEGORY_SCOPE", async () => {
    const prisma = {} as unknown as PrismaService;
    const audit = { record: vi.fn() } as unknown as AuditService;
    const notifications = {
      processArticlePublishedEvent: vi.fn().mockResolvedValue({}),
    } as unknown as NotificationsService;

    const service = new EditorService(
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

  it("rejects editing another editor's article and allows SUPER_ADMIN override", async () => {
    const existing = {
      id: "art-1",
      authorId: "editor-2",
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

    const service = new EditorService(
      prisma,
      audit,
      new PasswordService(),
      notifications,
    );

    await expect(
      service.updateArticle(makePrincipal({ id: "editor-1" }), "art-1", {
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
      authorId: "editor-1",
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

    const service = new EditorService(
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

  it("distributes articles 50/50 across two editors while strictly respecting category RBAC permissions (no Health on Tech-only editor)", () => {
    const editors = [
      { id: "ed-anjali", name: "Anjali Mishra", assignedCategoryIds: ["cat-tech"] },
      {
        id: "ed-sanshu",
        name: "sanshu",
        assignedCategoryIds: [
          "cat-tech",
          "cat-health",
          "cat-business",
          "cat-politics",
          "cat-world",
          "cat-science",
          "cat-sports",
          "cat-arts",
        ],
      },
    ];

    const articles = [
      ...Array.from({ length: 8 }, (_, idx) => ({
        id: `t-${idx}`,
        title: `Tech Article ${idx}`,
        primaryCategoryId: "cat-tech",
        authorId: "admin-1",
      })),
      { id: "h-1", title: "Health 1", primaryCategoryId: "cat-health", authorId: "ed-anjali" },
      { id: "h-2", title: "Health 2", primaryCategoryId: "cat-health", authorId: "admin-1" },
      { id: "b-1", title: "Business 1", primaryCategoryId: "cat-business", authorId: "admin-1" },
      { id: "p-1", title: "Politics 1", primaryCategoryId: "cat-politics", authorId: "admin-1" },
      { id: "w-1", title: "World 1", primaryCategoryId: "cat-world", authorId: "admin-1" },
      { id: "sc-1", title: "Science 1", primaryCategoryId: "cat-science", authorId: "admin-1" },
      { id: "sp-1", title: "Sports 1", primaryCategoryId: "cat-sports", authorId: "admin-1" },
      { id: "ar-1", title: "Arts 1", primaryCategoryId: "cat-arts", authorId: "admin-1" },
    ];

    const plan = planRbacArticleDistribution(editors, articles);

    expect(plan.unassigned).toHaveLength(0);
    expect(plan.totalsByEditor["ed-anjali"]).toBe(8);
    expect(plan.totalsByEditor["ed-sanshu"]).toBe(8);

    const anjaliCats = new Set(
      plan.assignments
        .filter((a) => a.toAuthorId === "ed-anjali")
        .map((a) => a.primaryCategoryId),
    );
    expect(anjaliCats).toEqual(new Set(["cat-tech"]));

    // Health articles are strictly assigned to sanshu, never Anjali
    const healthOwners = plan.assignments
      .filter((a) => a.primaryCategoryId === "cat-health")
      .map((a) => a.toAuthorId);
    expect(healthOwners).toEqual(["ed-sanshu", "ed-sanshu"]);
  });
});
