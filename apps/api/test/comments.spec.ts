import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import {
  COMMENT_EDIT_WINDOW_MS,
  CommentsService,
  MAX_COMMENT_DEPTH,
} from "../src/comments/comments.service";
import type { AuthenticatedPrincipal } from "../src/common/decorators/auth.decorators";
import type { NotificationsService } from "../src/notifications/notifications.service";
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

  it("allows scoped editor to remove comment in assigned category and blocks outside category", async () => {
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

    const outOfScopeEditor: AuthenticatedPrincipal = {
      id: "aud-1",
      email: "a@tl.local",
      name: "Aud",
      role: "EDITOR",
      sessionId: "s-1",
      mfaVerified: true,
      permissions: ["comment:moderate_assigned"],
      assignedCategoryIds: ["cat-health"],
    };

    await expect(
      service.deleteComment("c-1", outOfScopeEditor),
    ).rejects.toThrow(ForbiddenException);

    const scopedEditor: AuthenticatedPrincipal = {
      ...outOfScopeEditor,
      assignedCategoryIds: ["cat-tech"],
    };

    const result = await service.deleteComment("c-1", scopedEditor);
    expect(result).toEqual({ deleted: true });
    expect(updateMock).toHaveBeenCalledOnce();
  });

  it("notifies scoped category editors on new story comments and parent commenter on replies", async () => {
    const notifyScopedCategoryEditors = vi.fn().mockResolvedValue(2);
    const createNotification = vi.fn().mockResolvedValue({ id: "notif-1" });
    const notificationsMock = {
      notifyScopedCategoryEditors,
      createNotification,
    } as unknown as NotificationsService;

    const prisma = {
      article: {
        findFirst: vi.fn().mockResolvedValue({
          id: "art-1",
          title: "India-EU Trade Deal",
          authorId: "editor-1",
          primaryCategoryId: "cat-world",
        }),
      },
      comment: {
        create: vi
          .fn()
          .mockResolvedValueOnce({
            id: "cmt-1",
            articleId: "art-1",
            userId: "reader-1",
            parentId: null,
            depth: 0,
            content: "Great analysis!",
            user: {
              id: "reader-1",
              name: "Aarav",
              role: "READER",
              designation: null,
              profileImageUrl: null,
            },
            _count: { likes: 0 },
          })
          .mockResolvedValueOnce({
            id: "rep-1",
            articleId: "art-1",
            userId: "editor-1",
            parentId: "cmt-1",
            depth: 1,
            content: "Thanks for reading, Aarav!",
            user: {
              id: "editor-1",
              name: "Sanshu",
              role: "EDITOR",
              designation: "Senior Editor",
              profileImageUrl: null,
            },
            _count: { likes: 0 },
          }),
        findUnique: vi.fn().mockResolvedValue({
          id: "cmt-1",
          userId: "reader-1",
          articleId: "art-1",
          depth: 0,
          status: "VISIBLE",
          deletedAt: null,
          article: {
            title: "India-EU Trade Deal",
            authorId: "editor-1",
            primaryCategoryId: "cat-world",
          },
        }),
      },
    } as unknown as PrismaService;

    const service = new CommentsService(prisma, notificationsMock);
    await service.createComment("art-1", "reader-1", {
      content: "Great analysis!",
    });

    expect(notifyScopedCategoryEditors).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryId: "cat-world",
        authorId: "editor-1",
        excludeUserId: "reader-1",
        type: "ARTICLE_COMMENT_RECEIVED",
      }),
    );

    await service.replyToComment("cmt-1", "editor-1", {
      content: "Thanks for reading, Aarav!",
    });

    expect(createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientUserId: "reader-1",
        type: "COMMENT_REPLY",
        title: "Sanshu (Editor) replied to your comment",
      }),
    );
  });

  it("returns likedByMe state and notifies comment owner when liked", async () => {
    const createNotification = vi.fn().mockResolvedValue({ id: "notif-like" });
    const notificationsMock = {
      createNotification,
    } as unknown as NotificationsService;

    const prisma = {
      comment: {
        findFirst: vi.fn().mockResolvedValue({
          id: "cmt-1",
          userId: "reader-1",
          articleId: "art-1",
          content: "Spot on summary.",
          article: { title: "Markets Brief" },
        }),
        findMany: vi
          .fn()
          .mockResolvedValueOnce([
            {
              id: "cmt-1",
              articleId: "art-1",
              userId: "reader-1",
              parentId: null,
              depth: 0,
              content: "Spot on summary.",
              status: "VISIBLE",
              createdAt: new Date(),
              updatedAt: new Date(),
              user: {
                id: "reader-1",
                name: "Reader One",
                role: "READER",
                designation: null,
                profileImageUrl: null,
              },
              _count: { likes: 1 },
            },
          ])
          .mockResolvedValueOnce([]),
        count: vi.fn().mockResolvedValue(1),
      },
      commentLike: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({}),
        count: vi.fn().mockResolvedValue(1),
        findMany: vi.fn().mockResolvedValue([{ commentId: "cmt-1" }]),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue({ name: "Viewer Two" }),
      },
    } as unknown as PrismaService;

    const service = new CommentsService(prisma, notificationsMock);
    const likeRes = await service.toggleLike("cmt-1", "viewer-2");
    expect(likeRes).toEqual({ liked: true, likeCount: 1 });
    expect(createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientUserId: "reader-1",
        type: "COMMENT_LIKED",
        title: "Viewer Two liked your comment",
      }),
    );

    const tree = await service.listArticleComments(
      "art-1",
      "1",
      "20",
      "viewer-2",
    );
    expect(tree.data[0]?.likedByMe).toBe(true);
    expect(tree.data[0]?.likeCount).toBe(1);
  });
});
