import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import type { AuthenticatedPrincipal } from "../common/decorators/auth.decorators";
import {
  buildPaginationMeta,
  normalizePagination,
} from "../common/utils/pagination";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import type {
  CreateCommentDto,
  ReportCommentDto,
  UpdateCommentDto,
} from "./comments.dto";

export const MAX_COMMENT_DEPTH = 3;
export const COMMENT_EDIT_WINDOW_MS = 15 * 60 * 1000;

const AUTHOR_SELECT = {
  id: true,
  name: true,
  role: true,
  designation: true,
  profileImageUrl: true,
} as const;

export interface CommentTreeNode {
  id: string;
  articleId: string;
  userId: string;
  parentId: string | null;
  depth: number;
  content: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  author: {
    id: string;
    name: string;
    role: string;
    designation: string | null;
    profileImageUrl: string | null;
  };
  likeCount: number;
  likedByMe: boolean;
  replies: CommentTreeNode[];
}

@Injectable()
export class CommentsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional()
    @Inject(NotificationsService)
    private readonly notificationsService?: NotificationsService,
  ) {}

  async listArticleComments(
    articleId: string,
    page?: string,
    limit?: string,
    viewerUserId?: string,
  ) {
    const pagination = normalizePagination(page, limit, 50, 20);

    const [roots, total] = await Promise.all([
      this.prisma.comment.findMany({
        where: {
          articleId,
          parentId: null,
          status: "VISIBLE",
          deletedAt: null,
        },
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: AUTHOR_SELECT },
          _count: { select: { likes: true } },
        },
      }),
      this.prisma.comment.count({
        where: {
          articleId,
          parentId: null,
          status: "VISIBLE",
          deletedAt: null,
        },
      }),
    ]);

    if (roots.length === 0) {
      return {
        success: true as const,
        data: [],
        meta: buildPaginationMeta(pagination.page, pagination.limit, total),
      };
    }

    const allComments = await this.prisma.comment.findMany({
      where: {
        articleId,
        parentId: { not: null },
        status: "VISIBLE",
        deletedAt: null,
      },
      orderBy: { createdAt: "asc" },
      include: {
        user: { select: AUTHOR_SELECT },
        _count: { select: { likes: true } },
      },
    });

    const allIds = [
      ...roots.map((r) => r.id),
      ...allComments.map((c) => c.id),
    ];
    let likedSet = new Set<string>();
    if (viewerUserId && allIds.length > 0 && this.prisma.commentLike?.findMany) {
      const likedRows = await this.prisma.commentLike.findMany({
        where: {
          userId: viewerUserId,
          commentId: { in: allIds },
        },
        select: { commentId: true },
      });
      likedSet = new Set(likedRows.map((l) => l.commentId));
    }

    const nodeMap = new Map<string, CommentTreeNode>();
    const mapRow = (row: (typeof roots)[number]): CommentTreeNode => ({
      id: row.id,
      articleId: row.articleId,
      userId: row.userId,
      parentId: row.parentId,
      depth: row.depth,
      content: row.content,
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      author: row.user,
      likeCount: row._count.likes,
      likedByMe: likedSet.has(row.id),
      replies: [],
    });

    const rootNodes = roots.map((root) => {
      const node = mapRow(root);
      nodeMap.set(node.id, node);
      return node;
    });

    const childNodes = allComments.map((row) => {
      const node = mapRow(row);
      nodeMap.set(node.id, node);
      return node;
    });

    for (const child of childNodes) {
      if (child.parentId) {
        const parent = nodeMap.get(child.parentId);
        if (parent) {
          parent.replies.push(child);
        }
      }
    }

    return {
      success: true as const,
      data: rootNodes,
      meta: buildPaginationMeta(pagination.page, pagination.limit, total),
    };
  }

  async createComment(
    articleId: string,
    userId: string,
    dto: CreateCommentDto,
  ) {
    const article = await this.prisma.article.findFirst({
      where: { id: articleId, status: "PUBLISHED", deletedAt: null },
      select: {
        id: true,
        title: true,
        authorId: true,
        primaryCategoryId: true,
      },
    });
    if (!article) {
      throw new NotFoundException({
        code: "ARTICLE_NOT_FOUND",
        message: "Published article not found.",
      });
    }

    const created = await this.prisma.comment.create({
      data: {
        articleId,
        userId,
        parentId: null,
        depth: 0,
        content: dto.content,
        status: "VISIBLE",
      },
      include: {
        user: { select: AUTHOR_SELECT },
        _count: { select: { likes: true } },
      },
    });

    if (this.notificationsService) {
      if (article.primaryCategoryId && this.notificationsService.notifyScopedCategoryEditors) {
        void this.notificationsService.notifyScopedCategoryEditors({
          categoryId: article.primaryCategoryId,
          authorId: article.authorId,
          excludeUserId: userId,
          articleId,
          type: "ARTICLE_COMMENT_RECEIVED",
          title: `New comment on "${article.title}"`,
          body: `${created.user.name}: "${dto.content.slice(0, 120)}"`,
        });
      } else if (article.authorId !== userId) {
        void this.notificationsService.createNotification({
          recipientUserId: article.authorId,
          articleId,
          type: "ARTICLE_COMMENT_RECEIVED",
          title: `New comment on "${article.title}"`,
          body: `${created.user.name}: "${dto.content.slice(0, 120)}"`,
        });
      }
    }

    return created;
  }

  async replyToComment(
    parentId: string,
    userId: string,
    dto: CreateCommentDto,
  ) {
    const parent = await this.prisma.comment.findUnique({
      where: { id: parentId },
      select: {
        id: true,
        userId: true,
        articleId: true,
        depth: true,
        status: true,
        deletedAt: true,
        article: {
          select: { title: true, authorId: true, primaryCategoryId: true },
        },
      },
    });

    if (!parent || parent.deletedAt !== null || parent.status !== "VISIBLE") {
      throw new NotFoundException({
        code: "COMMENT_NOT_FOUND",
        message: "Parent comment not found.",
      });
    }

    if (parent.depth >= MAX_COMMENT_DEPTH) {
      throw new BadRequestException({
        code: "MAX_COMMENT_DEPTH_EXCEEDED",
        message: `Maximum comment nesting depth (${MAX_COMMENT_DEPTH}) reached.`,
      });
    }

    const created = await this.prisma.comment.create({
      data: {
        articleId: parent.articleId,
        userId,
        parentId: parent.id,
        depth: parent.depth + 1,
        content: dto.content,
        status: "VISIBLE",
      },
      include: {
        user: { select: AUTHOR_SELECT },
        _count: { select: { likes: true } },
      },
    });

    if (this.notificationsService) {
      const isStaffReply = created.user.role !== "READER";
      if (parent.userId && parent.userId !== userId) {
        void this.notificationsService.createNotification({
          recipientUserId: parent.userId,
          articleId: parent.articleId,
          type: "COMMENT_REPLY",
          title: isStaffReply
            ? `${created.user.name} (Editor) replied to your comment`
            : `${created.user.name} replied to your comment`,
          body: `On "${parent.article?.title ?? "article"}": "${dto.content.slice(0, 120)}"`,
        });
      }
      if (
        parent.article?.primaryCategoryId &&
        this.notificationsService.notifyScopedCategoryEditors
      ) {
        void this.notificationsService.notifyScopedCategoryEditors({
          categoryId: parent.article.primaryCategoryId,
          authorId: parent.article.authorId,
          excludeUserIds: [userId, ...(parent.userId ? [parent.userId] : [])],
          articleId: parent.articleId,
          type: "ARTICLE_COMMENT_RECEIVED",
          title: `New reply on "${parent.article.title}"`,
          body: `${created.user.name}: "${dto.content.slice(0, 120)}"`,
        });
      } else if (
        parent.article?.authorId &&
        parent.article.authorId !== userId &&
        parent.article.authorId !== parent.userId
      ) {
        void this.notificationsService.createNotification({
          recipientUserId: parent.article.authorId,
          articleId: parent.articleId,
          type: "ARTICLE_COMMENT_RECEIVED",
          title: `New reply on "${parent.article.title}"`,
          body: `${created.user.name}: "${dto.content.slice(0, 120)}"`,
        });
      }
    }

    return created;
  }

  async updateComment(
    commentId: string,
    userId: string,
    dto: UpdateCommentDto,
  ) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
    });

    if (!comment || comment.deletedAt !== null) {
      throw new NotFoundException({
        code: "COMMENT_NOT_FOUND",
        message: "Comment not found.",
      });
    }

    if (comment.userId !== userId) {
      throw new ForbiddenException({
        code: "FORBIDDEN_COMMENT_OWNER",
        message: "You can only edit your own comments.",
      });
    }

    const ageMs = Date.now() - comment.createdAt.getTime();
    if (ageMs > COMMENT_EDIT_WINDOW_MS) {
      throw new ForbiddenException({
        code: "COMMENT_EDIT_WINDOW_EXPIRED",
        message: "Comment edit window (15 minutes) has expired.",
      });
    }

    return this.prisma.comment.update({
      where: { id: commentId },
      data: { content: dto.content },
      include: {
        user: { select: AUTHOR_SELECT },
        _count: { select: { likes: true } },
      },
    });
  }

  async deleteComment(commentId: string, principal: AuthenticatedPrincipal) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
      include: {
        article: { select: { primaryCategoryId: true } },
      },
    });

    if (!comment || comment.deletedAt !== null) {
      throw new NotFoundException({
        code: "COMMENT_NOT_FOUND",
        message: "Comment not found.",
      });
    }

    const isOwner = comment.userId === principal.id;
    const isAdmin = principal.role === "SUPER_ADMIN";
    const isScopedEditor =
      principal.role === "EDITOR" &&
      principal.permissions.includes("comment:moderate_assigned") &&
      principal.assignedCategoryIds.includes(comment.article.primaryCategoryId);

    if (!isOwner && !isAdmin && !isScopedEditor) {
      throw new ForbiddenException({
        code: "FORBIDDEN_COMMENT_DELETE",
        message: "You do not have permission to remove this comment.",
      });
    }

    await this.prisma.comment.update({
      where: { id: commentId },
      data: {
        deletedAt: new Date(),
        status: "REMOVED",
      },
    });

    return { deleted: true };
  }

  async toggleLike(commentId: string, userId: string) {
    const comment = await this.prisma.comment.findFirst({
      where: { id: commentId, status: "VISIBLE", deletedAt: null },
      select: {
        id: true,
        userId: true,
        articleId: true,
        content: true,
        article: { select: { title: true } },
      },
    });
    if (!comment) {
      throw new NotFoundException({
        code: "COMMENT_NOT_FOUND",
        message: "Comment not found.",
      });
    }

    const existing = await this.prisma.commentLike.findUnique({
      where: { userId_commentId: { userId, commentId } },
    });

    if (existing) {
      await this.prisma.commentLike.delete({
        where: { userId_commentId: { userId, commentId } },
      });
    } else {
      await this.prisma.commentLike.create({
        data: { userId, commentId },
      });

      if (
        this.notificationsService &&
        comment.userId &&
        comment.userId !== userId
      ) {
        const liker = await this.prisma.user?.findUnique?.({
          where: { id: userId },
          select: { name: true },
        });
        void this.notificationsService.createNotification({
          recipientUserId: comment.userId,
          articleId: comment.articleId,
          type: "COMMENT_LIKED",
          title: `${liker?.name ?? "Someone"} liked your comment`,
          body: `On "${comment.article?.title ?? "article"}": "${comment.content.slice(0, 100)}"`,
        });
      }
    }

    const likeCount = await this.prisma.commentLike.count({
      where: { commentId },
    });
    return { liked: !existing, likeCount };
  }

  async reportComment(
    commentId: string,
    reporterId: string,
    dto: ReportCommentDto,
  ) {
    const comment = await this.prisma.comment.findFirst({
      where: { id: commentId, deletedAt: null },
      select: {
        id: true,
        articleId: true,
        article: {
          select: { title: true, authorId: true, primaryCategoryId: true },
        },
      },
    });
    if (!comment) {
      throw new NotFoundException({
        code: "COMMENT_NOT_FOUND",
        message: "Comment not found.",
      });
    }

    const report = await this.prisma.commentReport.create({
      data: {
        commentId,
        reporterId,
        reason: dto.reason,
        details: dto.details ?? null,
      },
    });

    if (this.notificationsService) {
      if (comment.article?.primaryCategoryId) {
        void this.notificationsService.notifyScopedCategoryEditors({
          categoryId: comment.article.primaryCategoryId,
          authorId: comment.article.authorId,
          excludeUserId: reporterId,
          articleId: comment.articleId,
          type: "CONTENT_FLAGGED",
          title: `Comment flagged on "${comment.article.title}"`,
          body: `Reason: ${dto.reason}. Review in Comment Moderation.`,
        });
      }
      void this.notificationsService.notifyActiveAdmins({
        excludeUserId: reporterId,
        articleId: comment.articleId,
        type: "COMMENT_REPORT_FILED",
        title: `Comment reported (${dto.reason})`,
        body: `Filed on "${comment.article?.title ?? "article"}". Review in Moderation Desk.`,
      });
    }

    return {
      id: report.id,
      status: report.status,
      createdAt: report.createdAt,
    };
  }
}
