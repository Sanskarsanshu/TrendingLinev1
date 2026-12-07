import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import {
  COMMENT_EDIT_WINDOW_MS,
  CommentsService,
  MAX_COMMENT_DEPTH,
} from "../src/comments/comments.service";
import type { AuthenticatedPrincipal } from "../src/common/decorators/auth.decorators";
import type { PrismaService } from "../src/prisma/prisma.service";

describe("CommentsService Depth, Edit Window & Moderation Delete", () => {
  it("enforces MAX_COMMENT_DEPTH on replies", async () => {
    const prisma = {
      comment: {
        findUnique: vi.fn().mockResolvedValue({
          id: "c-deep",
          articleId: "art-1",
          depth: MAX_COMMENT_DEPTH,
          status: "VISIBLE",
          deletedAt: null,
        }),
      },
    } as unknown as PrismaService;

    const service = new CommentsService(prisma);
    await expect(
      service.replyToComment("c-deep", "user-1", { content: "Too deep reply" }),
    ).rejects.toThrow(BadRequestException);
  });

  it("rejects owner comment edit once 15-minute edit window expires", async () => {
    const expiredCreatedAt = new Date(Date.now() - COMMENT_EDIT_WINDOW_MS - 10_000);
    const prisma = {
      comment: {
        findUnique: vi.fn().mockResolvedValue({
          id: "c-old",
          userId: "user-1",
          createdAt: expiredCreatedAt,
          deletedAt: null,
        }),
      },
    } as unknown as PrismaService;

    const service = new CommentsService(prisma);
    await expect(
      service.updateComment("c-old", "user-1", { content: "Late edit" }),
    ).rejects.toThrow(ForbiddenException);
  });

  it("allows scoped auditor to remove comment in assigned category and blocks outside category", async () => {
    const updateMock = vi.fn().mockResolvedValue({ id: "c-1", status: "REMOVED" });
    const prisma = {
      comment: {
        findUnique: vi.fn().mockResolvedValue({
          id: "c-1",
          userId: "reader-9",
          deletedAt: null,
          article: { primaryCategoryId: "cat-tech" },
        }),
        update: updateMock,
      },
    } as unknown as PrismaService;

    const service = new CommentsService(prisma);

    const outOfScopeAuditor: AuthenticatedPrincipal = {
      id: "aud-1",
      email: "a@tl.local",
      name: "Aud",
      role: "AUDITOR",
      sessionId: "s-1",
      mfaVerified: true,
      permissions: ["comment:moderate_assigned"],
      assignedCategoryIds: ["cat-health"],
    };

    await expect(
      service.deleteComment("c-1", outOfScopeAuditor),
    ).rejects.toThrow(ForbiddenException);

    const scopedAuditor: AuthenticatedPrincipal = {
      ...outOfScopeAuditor,
      assignedCategoryIds: ["cat-tech"],
    };

    const result = await service.deleteComment("c-1", scopedAuditor);
    expect(result).toEqual({ deleted: true });
    expect(updateMock).toHaveBeenCalledOnce();
  });
});
