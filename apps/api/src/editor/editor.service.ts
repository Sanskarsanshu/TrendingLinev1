import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import type { ArticleStatus, Prisma } from "@trendinglines/database";
import { AuditService } from "../audit/audit.service";
import { PasswordService } from "../common/crypto/password.service";
import type { AuthenticatedPrincipal } from "../common/decorators/auth.decorators";
import {
  estimateReadingTimeMinutes,
  extractPlainTextFromContentJson,
  slugify,
} from "../common/utils/content";
import {
  buildPaginationMeta,
  normalizePagination,
} from "../common/utils/pagination";
import { MediaStorageService } from "../media/media-storage.service";
import { PushNotificationsService } from "../modules/push-notifications/push-notifications.service";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import type {
  EditorReplyCommentDto,
  CreateArticleDto,
  CreateModerationCaseDto,
  ModerateCommentDto,
  RegisterMediaAssetDto,
  ScheduleArticleDto,
  UpdateArticleDto,
  UploadMediaFileDto,
} from "./editor.dto";

@Injectable()
export class EditorService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly auditService: AuditService,
    @Inject(PasswordService) private readonly passwordService: PasswordService,
    @Inject(NotificationsService)
    private readonly notificationsService: NotificationsService,
    @Optional()
    @Inject(MediaStorageService)
    private readonly mediaStorage?: MediaStorageService,
    @Optional()
    @Inject(PushNotificationsService)
    private readonly pushNotifications?: PushNotificationsService,
  ) {}

  assertCategoryScope(
    principal: AuthenticatedPrincipal,
    categoryId: string,
  ): void {
    if (principal.role === "SUPER_ADMIN") return;
    if (!principal.assignedCategoryIds.includes(categoryId)) {
      throw new ForbiddenException({
        code: "FORBIDDEN_CATEGORY_SCOPE",
        message: "You are not assigned to publish or moderate in this category.",
      });
    }
  }

  assertArticleAccess(
    principal: AuthenticatedPrincipal,
    article: { authorId: string; primaryCategoryId: string },
  ): void {
    if (principal.role === "SUPER_ADMIN") return;
    if (article.authorId !== principal.id) {
      throw new ForbiddenException({
        code: "FORBIDDEN_ARTICLE_OWNERSHIP",
        message: "You can only access and manage articles you authored.",
      });
    }
    this.assertCategoryScope(principal, article.primaryCategoryId);
  }

  async getDashboard(principal: AuthenticatedPrincipal) {
    const scopeWhere: Prisma.ArticleWhereInput =
      principal.role === "SUPER_ADMIN"
        ? { deletedAt: null }
        : { authorId: principal.id, deletedAt: null };

    const [
      draftCount,
      scheduledCount,
      publishedCount,
      totalViews,
      openEscalations,
      hiddenComments,
    ] = await Promise.all([
      this.prisma.article.count({ where: { ...scopeWhere, status: "DRAFT" } }),
      this.prisma.article.count({
        where: { ...scopeWhere, status: "SCHEDULED" },
      }),
      this.prisma.article.count({
        where: { ...scopeWhere, status: "PUBLISHED" },
      }),
      this.prisma.articleView.count({
        where: { article: scopeWhere },
      }),
      this.prisma.moderationCase.count({
        where: {
          ...(principal.role === "SUPER_ADMIN"
            ? {}
            : { reporterId: principal.id }),
          status: { in: ["PENDING", "UNDER_REVIEW"] },
        },
      }),
      this.prisma.comment.count({
        where: {
          status: "HIDDEN",
          deletedAt: null,
          article: scopeWhere,
        },
      }),
    ]);

    return {
      counts: {
        draft: draftCount,
        scheduled: scheduledCount,
        published: publishedCount,
        totalViews,
        openEscalations,
        hiddenComments,
      },
      assignedCategoryIds: principal.assignedCategoryIds,
      permissions: principal.permissions,
    };
  }

  async listArticles(
    principal: AuthenticatedPrincipal,
    query: {
      status?: string;
      categoryId?: string;
      search?: string;
      page?: string;
      limit?: string;
    },
  ) {
    const pagination = normalizePagination(query.page, query.limit);

    if (query.categoryId && principal.role !== "SUPER_ADMIN") {
      this.assertCategoryScope(principal, query.categoryId);
    }

    const where: Prisma.ArticleWhereInput = {
      deletedAt: null,
      ...(principal.role === "SUPER_ADMIN"
        ? {}
        : {
            authorId: principal.id,
            primaryCategoryId: { in: principal.assignedCategoryIds },
          }),
      ...(query.status ? { status: query.status as ArticleStatus } : {}),
      ...(query.categoryId ? { primaryCategoryId: query.categoryId } : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              { title: { contains: query.search.trim(), mode: "insensitive" } },
              { slug: { contains: query.search.trim(), mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.article.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: [{ updatedAt: "desc" }],
        include: {
          primaryCategory: { select: { id: true, name: true, slug: true } },
          _count: { select: { views: true, likes: true, comments: true } },
        },
      }),
      this.prisma.article.count({ where }),
    ]);

    return {
      success: true as const,
      data: items,
      meta: buildPaginationMeta(pagination.page, pagination.limit, total),
    };
  }

  private async ensureUniqueSlug(baseTitle: string): Promise<string> {
    const base = slugify(baseTitle);
    const existing = await this.prisma.article.findUnique({
      where: { slug: base },
      select: { id: true },
    });
    if (!existing) return base;
    const suffix = this.passwordService.generateSecureToken(4).toLowerCase();
    return `${base.slice(0, 108)}-${suffix}`;
  }

  async createArticle(
    principal: AuthenticatedPrincipal,
    dto: CreateArticleDto,
    ip?: string | null,
  ) {
    this.assertCategoryScope(principal, dto.primaryCategoryId);

    const category = await this.prisma.category.findFirst({
      where: { id: dto.primaryCategoryId, isActive: true },
      select: { id: true },
    });
    if (!category) {
      throw new BadRequestException({
        code: "INVALID_CATEGORY",
        message: "Selected primary category does not exist or is inactive.",
      });
    }

    const extraIds = Array.from(new Set(dto.extraCategoryIds ?? [])).filter(
      (id) => id !== dto.primaryCategoryId,
    );
    for (const extraId of extraIds) {
      this.assertCategoryScope(principal, extraId);
    }

    const slug = await this.ensureUniqueSlug(dto.title);
    const plainTextContent = extractPlainTextFromContentJson(dto.contentJson);
    const readingTimeMinutes = estimateReadingTimeMinutes(plainTextContent);
    const contentJson = dto.contentJson as Prisma.InputJsonValue;

    const article = await this.prisma.$transaction(async (tx) => {
      const created = await tx.article.create({
        data: {
          title: dto.title,
          slug,
          subtitle: dto.subtitle ?? null,
          excerpt: dto.excerpt ?? null,
          contentJson,
          plainTextContent,
          authorId: principal.id,
          primaryCategoryId: dto.primaryCategoryId,
          featuredImageId: dto.featuredImageId ?? null,
          status: "DRAFT",
          isBreaking: Boolean(dto.isBreaking),
          isFeatured: Boolean(dto.isFeatured),
          readingTimeMinutes,
          seoTitle: dto.seoTitle ?? null,
          metaDescription: dto.metaDescription ?? null,
          canonicalUrl: dto.canonicalUrl ?? null,
          focusKeyword: dto.focusKeyword ?? null,
        },
      });

      if (extraIds.length > 0) {
        await tx.articleCategory.createMany({
          data: extraIds.map((categoryId) => ({
            articleId: created.id,
            categoryId,
          })),
        });
      }

      if (dto.tagNames && dto.tagNames.length > 0) {
        for (const tagName of dto.tagNames) {
          const tagSlug = slugify(tagName);
          const tag = await tx.tag.upsert({
            where: { slug: tagSlug },
            create: { name: tagName, slug: tagSlug },
            update: {},
          });
          await tx.articleTag.create({
            data: { articleId: created.id, tagId: tag.id },
          });
        }
      }

      await tx.articleRevision.create({
        data: {
          articleId: created.id,
          revisionNumber: 1,
          editorId: principal.id,
          previousContent: null as unknown as Prisma.InputJsonValue,
          newContent: contentJson,
          changeSummary: "Initial draft created",
        },
      });

      return created;
    });

    await this.auditService.record({
      actorId: principal.id,
      action: "ARTICLE_CREATED",
      entityType: "Article",
      entityId: article.id,
      metadata: { primaryCategoryId: dto.primaryCategoryId, slug: article.slug },
      ip,
    });

    return article;
  }

  async getArticle(principal: AuthenticatedPrincipal, articleId: string) {
    const article = await this.prisma.article.findFirst({
      where: { id: articleId, deletedAt: null },
      include: {
        primaryCategory: { select: { id: true, name: true, slug: true } },
        featuredImage: true,
        tags: { include: { tag: true } },
        _count: { select: { revisions: true, comments: true, views: true } },
      },
    });
    if (!article) {
      throw new NotFoundException({
        code: "ARTICLE_NOT_FOUND",
        message: "Article not found.",
      });
    }

    this.assertArticleAccess(principal, article);
    return article;
  }

  async updateArticle(
    principal: AuthenticatedPrincipal,
    articleId: string,
    dto: UpdateArticleDto,
    ip?: string | null,
  ) {
    const existing = await this.prisma.article.findFirst({
      where: { id: articleId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException({
        code: "ARTICLE_NOT_FOUND",
        message: "Article not found.",
      });
    }

    this.assertArticleAccess(principal, existing);

    if (dto.primaryCategoryId && dto.primaryCategoryId !== existing.primaryCategoryId) {
      this.assertCategoryScope(principal, dto.primaryCategoryId);
    }

    const nextContentJson =
      dto.contentJson !== undefined
        ? (dto.contentJson as Prisma.InputJsonValue)
        : (existing.contentJson as Prisma.InputJsonValue);
    const plainTextContent =
      dto.contentJson !== undefined
        ? extractPlainTextFromContentJson(dto.contentJson)
        : (existing.plainTextContent ?? "");
    const readingTimeMinutes = estimateReadingTimeMinutes(plainTextContent);

    const updated = await this.prisma.$transaction(async (tx) => {
      const latestRevision = await tx.articleRevision.findFirst({
        where: { articleId },
        orderBy: { revisionNumber: "desc" },
        select: { revisionNumber: true },
      });

      const saved = await tx.article.update({
        where: { id: articleId },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.subtitle !== undefined ? { subtitle: dto.subtitle } : {}),
          ...(dto.excerpt !== undefined ? { excerpt: dto.excerpt } : {}),
          ...(dto.contentJson !== undefined
            ? {
                contentJson: nextContentJson,
                plainTextContent,
                readingTimeMinutes,
              }
            : {}),
          ...(dto.primaryCategoryId !== undefined
            ? { primaryCategoryId: dto.primaryCategoryId }
            : {}),
          ...(dto.featuredImageId !== undefined
            ? { featuredImageId: dto.featuredImageId }
            : {}),
          ...(dto.isBreaking !== undefined ? { isBreaking: dto.isBreaking } : {}),
          ...(dto.isFeatured !== undefined ? { isFeatured: dto.isFeatured } : {}),
          ...(dto.seoTitle !== undefined ? { seoTitle: dto.seoTitle } : {}),
          ...(dto.metaDescription !== undefined
            ? { metaDescription: dto.metaDescription }
            : {}),
          ...(dto.canonicalUrl !== undefined
            ? { canonicalUrl: dto.canonicalUrl }
            : {}),
          ...(dto.focusKeyword !== undefined
            ? { focusKeyword: dto.focusKeyword }
            : {}),
        },
      });

      await tx.articleRevision.create({
        data: {
          articleId,
          revisionNumber: (latestRevision?.revisionNumber ?? 0) + 1,
          editorId: principal.id,
          previousContent: existing.contentJson as Prisma.InputJsonValue,
          newContent: nextContentJson,
          changeSummary: dto.changeSummary ?? "Article updated",
        },
      });

      return saved;
    });

    await this.auditService.record({
      actorId: principal.id,
      action: "ARTICLE_UPDATED",
      entityType: "Article",
      entityId: articleId,
      metadata: { changeSummary: dto.changeSummary ?? "Article updated" },
      ip,
    });

    if (
      updated.status === "PUBLISHED" &&
      dto.isBreaking === true &&
      !existing.isBreaking &&
      this.pushNotifications
    ) {
      const cat = await this.prisma.category.findUnique({
        where: { id: updated.primaryCategoryId },
        select: { slug: true, name: true },
      });
      void this.pushNotifications.dispatchBreakingNews({
        id: updated.id,
        title: updated.title,
        slug: updated.slug,
        authorId: updated.authorId,
        primaryCategory: {
          slug: cat?.slug ?? "news",
          name: cat?.name ?? "News",
        },
      });
    }

    return updated;
  }

  async listRevisions(principal: AuthenticatedPrincipal, articleId: string) {
    const article = await this.prisma.article.findFirst({
      where: { id: articleId, deletedAt: null },
      select: { id: true, authorId: true, primaryCategoryId: true },
    });
    if (!article) {
      throw new NotFoundException({
        code: "ARTICLE_NOT_FOUND",
        message: "Article not found.",
      });
    }
    this.assertArticleAccess(principal, article);

    return this.prisma.articleRevision.findMany({
      where: { articleId },
      orderBy: { revisionNumber: "desc" },
      include: {
        editor: { select: { id: true, name: true, role: true } },
      },
    });
  }

  async publishArticle(
    principal: AuthenticatedPrincipal,
    articleId: string,
    ip?: string | null,
  ) {
    const existing = await this.prisma.article.findFirst({
      where: { id: articleId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException({
        code: "ARTICLE_NOT_FOUND",
        message: "Article not found.",
      });
    }
    this.assertArticleAccess(principal, existing);

    const publishedAt = existing.publishedAt ?? new Date();
    const { updated, outboxEvent } = await this.prisma.$transaction(
      async (tx) => {
        const updatedArticle = await tx.article.update({
          where: { id: articleId },
          data: {
            status: "PUBLISHED",
            publishedAt,
            scheduledAt: null,
          },
        });

        const outbox = await tx.outboxEvent.create({
          data: {
            eventType: "ARTICLE_PUBLISHED",
            aggregateId: updatedArticle.id,
            payload: {
              articleId: updatedArticle.id,
              authorId: updatedArticle.authorId,
              primaryCategoryId: updatedArticle.primaryCategoryId,
              title: updatedArticle.title,
              slug: updatedArticle.slug,
            },
            status: "PENDING",
          },
        });

        return { updated: updatedArticle, outboxEvent: outbox };
      },
    );

    await this.auditService.record({
      actorId: principal.id,
      action: "ARTICLE_PUBLISHED",
      entityType: "Article",
      entityId: articleId,
      metadata: { outboxEventId: outboxEvent.id },
      ip,
    });

    // Best-effort immediate dispatch; durable OutboxEvent row guarantees retry on error.
    void this.notificationsService
      .processArticlePublishedEvent(outboxEvent.id)
      .catch(() => undefined);

    void this.notificationsService.notifyActiveAdmins?.({
      excludeUserId: principal.id,
      articleId: updated.id,
      type: "ARTICLE_PUBLISHED_GLOBAL",
      title: `New story published: ${updated.title}`,
      body: `${principal.name} published "${updated.title}".`,
    });

    return {
      article: updated,
      outboxEventId: outboxEvent.id,
    };
  }

  async scheduleArticle(
    principal: AuthenticatedPrincipal,
    articleId: string,
    dto: ScheduleArticleDto,
    ip?: string | null,
  ) {
    const existing = await this.prisma.article.findFirst({
      where: { id: articleId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException({
        code: "ARTICLE_NOT_FOUND",
        message: "Article not found.",
      });
    }
    this.assertArticleAccess(principal, existing);

    const scheduledAt = new Date(dto.scheduledAt);
    if (scheduledAt <= new Date()) {
      throw new BadRequestException({
        code: "INVALID_SCHEDULE_TIME",
        message: "scheduledAt must be in the future.",
      });
    }

    const updated = await this.prisma.article.update({
      where: { id: articleId },
      data: { status: "SCHEDULED", scheduledAt },
    });

    await this.auditService.record({
      actorId: principal.id,
      action: "ARTICLE_SCHEDULED",
      entityType: "Article",
      entityId: articleId,
      metadata: { scheduledAt: scheduledAt.toISOString() },
      ip,
    });

    return updated;
  }

  async unpublishArticle(
    principal: AuthenticatedPrincipal,
    articleId: string,
    ip?: string | null,
  ) {
    const existing = await this.prisma.article.findFirst({
      where: { id: articleId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException({
        code: "ARTICLE_NOT_FOUND",
        message: "Article not found.",
      });
    }
    this.assertArticleAccess(principal, existing);

    const updated = await this.prisma.article.update({
      where: { id: articleId },
      data: { status: "UNPUBLISHED" },
    });

    await this.auditService.record({
      actorId: principal.id,
      action: "ARTICLE_UNPUBLISHED",
      entityType: "Article",
      entityId: articleId,
      ip,
    });

    return updated;
  }

  async listMedia(principal: AuthenticatedPrincipal, page?: string, limit?: string) {
    const pagination = normalizePagination(page, limit);
    const where: Prisma.MediaAssetWhereInput =
      principal.role === "SUPER_ADMIN" ? {} : { ownerId: principal.id };

    const [items, total] = await Promise.all([
      this.prisma.mediaAsset.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.mediaAsset.count({ where }),
    ]);

    return {
      success: true as const,
      data: items,
      meta: buildPaginationMeta(pagination.page, pagination.limit, total),
    };
  }

  async registerMediaAsset(
    principal: AuthenticatedPrincipal,
    dto: RegisterMediaAssetDto,
  ) {
    const ext = dto.mimeType.split("/")[1] || "bin";
    const storageKey = `media/${principal.id}/${this.passwordService.generateSecureToken(12)}.${ext}`;

    return this.prisma.mediaAsset.create({
      data: {
        ownerId: principal.id,
        storageKey,
        publicUrl: dto.publicUrl,
        mimeType: dto.mimeType,
        sizeBytes: dto.sizeBytes,
        width: dto.width ?? null,
        height: dto.height ?? null,
        altText: dto.altText ?? null,
        caption: dto.caption ?? null,
      },
    });
  }

  async uploadMediaFile(
    principal: AuthenticatedPrincipal,
    dto: UploadMediaFileDto,
  ) {
    if (!this.mediaStorage) {
      throw new BadRequestException({
        code: "STORAGE_UNAVAILABLE",
        message: "Media storage service is not configured.",
      });
    }
    return this.mediaStorage.uploadImage(principal.id, {
      filename: dto.filename,
      mimeType: dto.mimeType,
      dataBase64: dto.dataBase64,
      altText: dto.altText,
      caption: dto.caption,
    });
  }

  async uploadVideoFile(
    principal: AuthenticatedPrincipal,
    file:
      | {
          buffer: Buffer;
          originalname: string;
          mimetype: string;
          size: number;
        }
      | undefined,
    meta?: { altText?: string; caption?: string },
  ) {
    if (!this.mediaStorage) {
      throw new BadRequestException({
        code: "STORAGE_UNAVAILABLE",
        message: "Media storage service is not configured.",
      });
    }
    if (!file || !file.buffer) {
      throw new BadRequestException({
        code: "MISSING_VIDEO_FILE",
        message: "Attach a video file under the 'file' form field.",
      });
    }
    return this.mediaStorage.uploadVideo(principal.id, {
      buffer: file.buffer,
      filename: file.originalname || "article-clip.mp4",
      mimeType: file.mimetype || "video/mp4",
      altText: meta?.altText?.trim() || undefined,
      caption: meta?.caption?.trim() || undefined,
    });
  }

  async listScopedComments(
    principal: AuthenticatedPrincipal,
    query: { status?: string; articleId?: string; page?: string; limit?: string },
  ) {
    const pagination = normalizePagination(query.page, query.limit, 100, 50);

    const where: Prisma.CommentWhereInput = {
      deletedAt: null,
      ...(query.status ? { status: query.status as "VISIBLE" | "HIDDEN" | "REMOVED" } : {}),
      ...(query.articleId ? { articleId: query.articleId } : {}),
      ...(principal.role === "SUPER_ADMIN"
        ? {}
        : {
            article: {
              authorId: principal.id,
              primaryCategoryId: { in: principal.assignedCategoryIds },
            },
          }),
    };

    const [items, total] = await Promise.all([
      this.prisma.comment.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
          parent: {
            select: {
              id: true,
              content: true,
              user: { select: { id: true, name: true } },
            },
          },
          article: {
            select: {
              id: true,
              title: true,
              slug: true,
              primaryCategoryId: true,
              primaryCategory: { select: { slug: true, name: true } },
            },
          },
          reports: {
            take: 5,
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              reason: true,
              details: true,
              status: true,
              createdAt: true,
              reporter: { select: { id: true, name: true } },
            },
          },
          _count: { select: { reports: true, likes: true } },
        },
      }),
      this.prisma.comment.count({ where }),
    ]);

    return {
      success: true as const,
      data: items,
      meta: buildPaginationMeta(pagination.page, pagination.limit, total),
    };
  }

  async replyToScopedComment(
    principal: AuthenticatedPrincipal,
    commentId: string,
    dto: EditorReplyCommentDto,
  ) {
    const target = await this.prisma.comment.findUnique({
      where: { id: commentId },
      include: {
        article: {
          select: { id: true, title: true, authorId: true, primaryCategoryId: true },
        },
      },
    });
    if (!target || target.deletedAt !== null) {
      throw new NotFoundException({
        code: "COMMENT_NOT_FOUND",
        message: "Comment not found.",
      });
    }

    this.assertArticleAccess(principal, target.article);

    const reply = await this.prisma.comment.create({
      data: {
        articleId: target.articleId,
        userId: principal.id,
        parentId: target.id,
        depth: Math.min(target.depth + 1, 3),
        content: dto.content,
        status: "VISIBLE",
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            role: true,
            designation: true,
            profileImageUrl: true,
          },
        },
      },
    });

    if (target.userId !== principal.id) {
      void this.notificationsService.createNotification?.({
        recipientUserId: target.userId,
        articleId: target.articleId,
        type: "COMMENT_REPLY",
        title: `${reply.user.name} (Editor) replied to your comment`,
        body: `On "${target.article.title}": "${dto.content.slice(0, 120)}"`,
      });
    }

    return reply;
  }

  async moderateComment(
    principal: AuthenticatedPrincipal,
    commentId: string,
    dto: ModerateCommentDto,
    ip?: string | null,
  ) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
      include: {
        article: {
          select: { id: true, title: true, authorId: true, primaryCategoryId: true },
        },
      },
    });
    if (!comment || comment.deletedAt !== null) {
      throw new NotFoundException({
        code: "COMMENT_NOT_FOUND",
        message: "Comment not found.",
      });
    }

    this.assertArticleAccess(principal, comment.article);

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.comment.update({
        where: { id: commentId },
        data: { status: dto.status },
      });

      await tx.commentModerationAction.create({
        data: {
          commentId,
          moderatorId: principal.id,
          previousStatus: comment.status,
          newStatus: dto.status,
          reason: dto.reason,
        },
      });

      return next;
    });

    await this.auditService.record({
      actorId: principal.id,
      action: "COMMENT_MODERATED",
      entityType: "Comment",
      entityId: commentId,
      metadata: {
        previousStatus: comment.status,
        newStatus: dto.status,
        reason: dto.reason,
      },
      ip,
    });

    if (comment.userId !== principal.id) {
      void this.notificationsService.createNotification?.({
        recipientUserId: comment.userId,
        articleId: comment.articleId,
        type: "COMMENT_STATUS_CHANGED",
        title:
          dto.status === "VISIBLE"
            ? `Your comment on "${comment.article.title}" is visible again`
            : `Your comment on "${comment.article.title}" was ${dto.status.toLowerCase()}`,
        body: `Moderator note: ${dto.reason}`,
      });
    }

    return updated;
  }

  async createModerationCase(
    principal: AuthenticatedPrincipal,
    dto: CreateModerationCaseDto,
    ip?: string | null,
  ) {
    const targetUser = await this.prisma.user.findUnique({
      where: { id: dto.reportedUserId },
      select: { id: true },
    });
    if (!targetUser) {
      throw new NotFoundException({
        code: "REPORTED_USER_NOT_FOUND",
        message: "Reported user not found.",
      });
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const modCase = await tx.moderationCase.create({
        data: {
          reporterId: principal.id,
          reportedUserId: dto.reportedUserId,
          articleId: dto.articleId ?? null,
          commentId: dto.commentId ?? null,
          reason: dto.reason,
          severity: dto.severity,
          description: dto.description,
          status: "PENDING",
        },
      });

      if (dto.evidenceSummary) {
        await tx.moderationCaseEvidence.create({
          data: {
            caseId: modCase.id,
            kind: dto.commentId ? "COMMENT_SNAPSHOT" : "USER_ACTIVITY",
            summary: dto.evidenceSummary,
            ...(dto.evidenceSnapshot
              ? { snapshot: dto.evidenceSnapshot as Prisma.InputJsonValue }
              : {}),
          },
        });
      }

      return modCase;
    });

    await this.auditService.record({
      actorId: principal.id,
      action: "MODERATION_CASE_CREATED",
      entityType: "ModerationCase",
      entityId: created.id,
      metadata: { severity: dto.severity, reportedUserId: dto.reportedUserId },
      ip,
    });

    void this.notificationsService.notifyActiveAdmins?.({
      excludeUserId: principal.id,
      articleId: dto.articleId ?? null,
      type: "MODERATION_ESCALATION",
      title: `[${dto.severity}] Moderation escalation: ${dto.reason}`,
      body: `${principal.name} escalated a case (${dto.description.slice(0, 120)}).`,
    });

    return created;
  }

  async listModerationCases(
    principal: AuthenticatedPrincipal,
    page?: string,
    limit?: string,
  ) {
    const pagination = normalizePagination(page, limit);
    const where: Prisma.ModerationCaseWhereInput =
      principal.role === "SUPER_ADMIN" ? {} : { reporterId: principal.id };

    const [items, total] = await Promise.all([
      this.prisma.moderationCase.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { createdAt: "desc" },
        include: {
          reportedUser: { select: { id: true, name: true, email: true, status: true } },
          evidence: true,
        },
      }),
      this.prisma.moderationCase.count({ where }),
    ]);

    return {
      success: true as const,
      data: items,
      meta: buildPaginationMeta(pagination.page, pagination.limit, total),
    };
  }

  async getAnalytics(principal: AuthenticatedPrincipal) {
    const where: Prisma.ArticleWhereInput =
      principal.role === "SUPER_ADMIN"
        ? { deletedAt: null }
        : {
            authorId: principal.id,
            primaryCategoryId: { in: principal.assignedCategoryIds },
            deletedAt: null,
          };

    const articles = await this.prisma.article.findMany({
      where,
      orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }],
      take: 25,
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        publishedAt: true,
        primaryCategory: { select: { id: true, name: true, slug: true } },
        _count: {
          select: { views: true, likes: true, bookmarks: true, comments: true },
        },
      },
    });

    return {
      articles,
    };
  }
}
