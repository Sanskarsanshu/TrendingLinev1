import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import type { Prisma } from "@trendinglines/database";
import { AuditService } from "../audit/audit.service";
import { PasswordService } from "../common/crypto/password.service";
import { slugify } from "../common/utils/content";
import {
  buildPaginationMeta,
  normalizePagination,
} from "../common/utils/pagination";
import { loadEnv } from "../config/env";
import { planRbacArticleDistribution } from "../editor/article-distribution";
import { PushNotificationsService } from "../modules/push-notifications/push-notifications.service";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import type {
  AdminUpdateArticleDto,
  BanReaderDto,
  CategoryUpsertDto,
  CreateAdvertisementDto,
  CreateEditorDto,
  CreateTagDto,
  ResolveModerationCaseDto,
  UpdateAdvertisementDto,
  UpdateEditorPermissionsDto,
  UpdateReaderStatusDto,
  UpdateSettingsDto,
} from "./admin.dto";

@Injectable()
export class AdminService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PasswordService) private readonly passwordService: PasswordService,
    @Inject(AuditService) private readonly auditService: AuditService,
    @Optional()
    @Inject(NotificationsService)
    private readonly notificationsService?: NotificationsService,
    @Optional()
    @Inject(PushNotificationsService)
    private readonly pushNotifications?: PushNotificationsService,
  ) {}

  async createEditor(
    dto: CreateEditorDto,
    adminId: string,
    ip?: string | null,
  ) {
    const email = this.passwordService.normalizeEmail(dto.email);
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException({
        code: "EMAIL_CONFLICT",
        message: "An account with this email already exists.",
      });
    }

    const directPassword = dto.password?.trim();
    const passwordHash = directPassword
      ? await this.passwordService.hashPassword(directPassword)
      : null;
    const rawInviteToken = directPassword
      ? null
      : this.passwordService.generateSecureToken(32);
    const tokenHash = rawInviteToken
      ? this.passwordService.sha256Hex(rawInviteToken)
      : null;
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);

    const created = await this.prisma.$transaction(async (tx) => {
      const editor = await tx.user.create({
        data: {
          name: dto.name,
          email,
          role: "EDITOR",
          status: passwordHash ? "ACTIVE" : "PENDING_VERIFICATION",
          ...(passwordHash
            ? { passwordHash, emailVerifiedAt: new Date() }
            : {}),
          designation: dto.designation ?? "Editorial Editor",
          mustChangePassword: passwordHash
            ? Boolean(dto.requirePasswordChange)
            : true,
        },
      });

      await tx.editorCategoryAssignment.createMany({
        data: dto.categoryIds.map((categoryId) => ({
          editorId: editor.id,
          categoryId,
        })),
      });

      await tx.editorPermission.createMany({
        data: dto.permissions.map((permission) => ({
          editorId: editor.id,
          permission,
        })),
      });

      if (tokenHash) {
        await tx.passwordResetToken.create({
          data: {
            userId: editor.id,
            tokenHash,
            purpose: "INVITE",
            expiresAt,
          },
        });
      }

      return editor;
    });

    await this.auditService.record({
      actorId: adminId,
      action: "EDITOR_PROVISIONED",
      entityType: "User",
      entityId: created.id,
      metadata: {
        mode: passwordHash ? "DIRECT_CREDENTIALS" : "INVITE_TOKEN",
        categoryCount: dto.categoryIds.length,
        permissions: dto.permissions,
      },
      ip,
    });

    const env = loadEnv();
    return {
      editor: {
        id: created.id,
        name: created.name,
        email: created.email,
        role: created.role,
        status: created.status,
      },
      credentialsReady: Boolean(passwordHash),
      inviteQueued: !passwordHash,
      ...(env.NODE_ENV === "test" && rawInviteToken
        ? { devInviteToken: rawInviteToken }
        : {}),
    };
  }

  async listEditors() {
    return this.prisma.user.findMany({
      where: { role: "EDITOR", deletedAt: null },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        designation: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        editorPermissions: { select: { permission: true } },
        editorCategoryAssignments: {
          include: { category: { select: { id: true, name: true, slug: true } } },
        },
      },
    });
  }

  async updateEditorPermissions(
    editorId: string,
    dto: UpdateEditorPermissionsDto,
    adminId: string,
    ip?: string | null,
  ) {
    const editor = await this.prisma.user.findFirst({
      where: { id: editorId, role: "EDITOR", deletedAt: null },
    });
    if (!editor) {
      throw new NotFoundException({
        code: "EDITOR_NOT_FOUND",
        message: "Editor account not found.",
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.editorPermission.deleteMany({ where: { editorId } });
      await tx.editorPermission.createMany({
        data: dto.permissions.map((permission) => ({ editorId, permission })),
      });

      if (dto.categoryIds) {
        await tx.editorCategoryAssignment.deleteMany({ where: { editorId } });
        if (dto.categoryIds.length > 0) {
          await tx.editorCategoryAssignment.createMany({
            data: dto.categoryIds.map((categoryId) => ({
              editorId,
              categoryId,
            })),
          });
        }
      }
    });

    await this.auditService.record({
      actorId: adminId,
      action: "EDITOR_PERMISSIONS_UPDATED",
      entityType: "User",
      entityId: editorId,
      metadata: {
        permissions: dto.permissions,
        categoryIds: dto.categoryIds,
      },
      ip,
    });

    if (this.notificationsService && editorId !== adminId) {
      void this.notificationsService.createNotification({
        recipientUserId: editorId,
        type: "EDITOR_SCOPE_UPDATED",
        title: "Your Studio permissions were updated",
        body: `Super Admin updated your scope (${dto.permissions.length} permissions${dto.categoryIds ? `, ${dto.categoryIds.length} categories` : ""}).`,
      });
    }

    return { updated: true };
  }

  async suspendEditor(editorId: string, adminId: string, ip?: string | null) {
    const editor = await this.prisma.user.findFirst({
      where: { id: editorId, role: "EDITOR", deletedAt: null },
    });
    if (!editor) {
      throw new NotFoundException({
        code: "EDITOR_NOT_FOUND",
        message: "Editor account not found.",
      });
    }

    await this.revokeUserSessionsAndSetStatus(editorId, "SUSPENDED");
    await this.auditService.record({
      actorId: adminId,
      action: "EDITOR_SUSPENDED",
      entityType: "User",
      entityId: editorId,
      ip,
    });

    return { suspended: true };
  }

  async deleteEditor(editorId: string, adminId: string, ip?: string | null) {
    const editor = await this.prisma.user.findFirst({
      where: { id: editorId, role: "EDITOR", deletedAt: null },
      select: { id: true, name: true, email: true },
    });
    if (!editor) {
      throw new NotFoundException({
        code: "EDITOR_NOT_FOUND",
        message: "Editor account not found.",
      });
    }

    const now = new Date();
    const removedEmail = `deleted-editor-${editorId}@removed.trendinglines.local`;

    await this.prisma.$transaction(async (tx) => {
      await tx.session.updateMany({
        where: { userId: editorId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.refreshToken.updateMany({
        where: { session: { userId: editorId }, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.editorPermission.deleteMany({ where: { editorId } });
      await tx.editorCategoryAssignment.deleteMany({ where: { editorId } });
      await tx.user.update({
        where: { id: editorId },
        data: {
          status: "DELETED",
          deletedAt: now,
          passwordHash: null,
          email: removedEmail,
        },
      });
    });

    await this.auditService.record({
      actorId: adminId,
      action: "EDITOR_DELETED",
      entityType: "User",
      entityId: editorId,
      metadata: { deletedName: editor.name },
      ip,
    });

    return { deleted: true, id: editorId };
  }

  async listReaders(search?: string, page = 1, limit = 20) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));
    const where = {
      role: "READER" as const,
      deletedAt: null,
      ...(search?.trim()
        ? {
            OR: [
              { name: { contains: search.trim(), mode: "insensitive" as const } },
              { email: { contains: search.trim(), mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          emailVerifiedAt: true,
          createdAt: true,
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      success: true,
      data: items,
      meta: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  }

  async updateReaderStatus(
    readerId: string,
    dto: UpdateReaderStatusDto,
    adminId: string,
    ip?: string | null,
  ) {
    const reader = await this.prisma.user.findFirst({
      where: { id: readerId, role: "READER", deletedAt: null },
    });
    if (!reader) {
      throw new NotFoundException({
        code: "READER_NOT_FOUND",
        message: "Reader account not found.",
      });
    }

    if (dto.status === "SUSPENDED") {
      await this.prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: readerId },
          data: { status: "SUSPENDED" },
        });
        await tx.userSuspension.create({
          data: {
            userId: readerId,
            issuedById: adminId,
            reason: dto.reason,
            expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
          },
        });
        await tx.session.updateMany({
          where: { userId: readerId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      });
    } else {
      await this.prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: readerId },
          data: { status: "ACTIVE" },
        });
        await tx.userSuspension.updateMany({
          where: { userId: readerId, liftedAt: null },
          data: { liftedAt: new Date() },
        });
      });
    }

    await this.auditService.record({
      actorId: adminId,
      action:
        dto.status === "SUSPENDED" ? "READER_SUSPENDED" : "READER_REACTIVATED",
      entityType: "User",
      entityId: readerId,
      metadata: { reason: dto.reason },
      ip,
    });

    return { status: dto.status };
  }

  async banReader(
    readerId: string,
    dto: BanReaderDto,
    adminId: string,
    ip?: string | null,
  ) {
    const reader = await this.prisma.user.findFirst({
      where: { id: readerId, role: "READER", deletedAt: null },
    });
    if (!reader) {
      throw new NotFoundException({
        code: "READER_NOT_FOUND",
        message: "Reader account not found.",
      });
    }

    const emailHash = this.passwordService.sha256Hex(
      this.passwordService.normalizeEmail(reader.email),
    );

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: readerId },
        data: { status: "BANNED" },
      });
      await tx.userBan.upsert({
        where: { restrictedEmailHash: emailHash },
        update: {
          issuedById: adminId,
          reason: dto.reason,
          bannedAt: new Date(),
          liftedAt: null,
        },
        create: {
          userId: readerId,
          issuedById: adminId,
          restrictedEmailHash: emailHash,
          reason: dto.reason,
        },
      });
      await tx.session.updateMany({
        where: { userId: readerId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    await this.auditService.record({
      actorId: adminId,
      action: "READER_BANNED",
      entityType: "User",
      entityId: readerId,
      metadata: { reason: dto.reason },
      ip,
    });

    return { banned: true };
  }

  async restoreReader(readerId: string, adminId: string, ip?: string | null) {
    const reader = await this.prisma.user.findFirst({
      where: { id: readerId, role: "READER" },
    });
    if (!reader) {
      throw new NotFoundException({
        code: "READER_NOT_FOUND",
        message: "Reader account not found.",
      });
    }
    if (reader.deletedAt !== null) {
      throw new BadRequestException({
        code: "ACCOUNT_DELETED",
        message: "Anonymized/deleted accounts cannot be restored.",
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: readerId },
        data: { status: "ACTIVE" },
      });
      await tx.userSuspension.updateMany({
        where: { userId: readerId, liftedAt: null },
        data: { liftedAt: new Date() },
      });
      await tx.userBan.updateMany({
        where: { userId: readerId, liftedAt: null },
        data: { liftedAt: new Date() },
      });
    });

    await this.auditService.record({
      actorId: adminId,
      action: "READER_RESTORED",
      entityType: "User",
      entityId: readerId,
      ip,
    });

    return { restored: true };
  }

  async listAuditLogs(page = 1, limit = 30) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));

    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
        orderBy: { createdAt: "desc" },
        include: {
          actor: { select: { id: true, name: true, role: true } },
        },
      }),
      this.prisma.auditLog.count(),
    ]);

    return {
      success: true,
      data: items,
      meta: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  }

  private async revokeUserSessionsAndSetStatus(
    userId: string,
    status: "SUSPENDED" | "BANNED",
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { status },
      });
      await tx.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }

  async getDashboard(range = "30d") {
    const now = Date.now();
    const days =
      range === "today" ? 1 : range === "7d" ? 7 : range === "90d" ? 90 : 30;
    const since = new Date(now - days * 24 * 60 * 60 * 1000);

    const [
      readerCount,
      editorCount,
      publishedArticles,
      draftArticles,
      recentViews,
      openModerationCases,
      queuedEmailJobs,
    ] = await Promise.all([
      this.prisma.user.count({ where: { role: "READER", deletedAt: null } }),
      this.prisma.user.count({ where: { role: "EDITOR", deletedAt: null } }),
      this.prisma.article.count({
        where: { status: "PUBLISHED", deletedAt: null },
      }),
      this.prisma.article.count({
        where: { status: "DRAFT", deletedAt: null },
      }),
      this.prisma.articleView.count({
        where: { viewedAt: { gte: since } },
      }),
      this.prisma.moderationCase.count({
        where: { status: { in: ["PENDING", "UNDER_REVIEW"] } },
      }),
      this.prisma.emailJob.count({ where: { status: "QUEUED" } }),
    ]);

    return {
      range,
      kpis: {
        readers: readerCount,
        editors: editorCount,
        publishedArticles,
        draftArticles,
        recentViews,
        openModerationCases,
        queuedEmailJobs,
      },
    };
  }

  async listArticles(page?: string, limit?: string, status?: string) {
    const pagination = normalizePagination(page, limit);
    const where: Prisma.ArticleWhereInput = {
      deletedAt: null,
      ...(status ? { status: status as Prisma.EnumArticleStatusFilter } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.article.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: [{ updatedAt: "desc" }],
        include: {
          author: { select: { id: true, name: true, email: true } },
          primaryCategory: { select: { id: true, name: true, slug: true } },
          _count: { select: { views: true, comments: true } },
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

  async updateArticle(
    articleId: string,
    dto: AdminUpdateArticleDto,
    adminId: string,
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

    const updated = await this.prisma.article.update({
      where: { id: articleId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.status !== undefined
          ? {
              status: dto.status,
              ...(dto.status === "PUBLISHED" && !existing.publishedAt
                ? { publishedAt: new Date() }
                : {}),
            }
          : {}),
        ...(dto.isBreaking !== undefined ? { isBreaking: dto.isBreaking } : {}),
        ...(dto.isFeatured !== undefined ? { isFeatured: dto.isFeatured } : {}),
        ...(dto.isPinned !== undefined ? { isPinned: dto.isPinned } : {}),
        ...(dto.authorId !== undefined ? { authorId: dto.authorId } : {}),
        ...(dto.primaryCategoryId !== undefined
          ? { primaryCategoryId: dto.primaryCategoryId }
          : {}),
      },
    });

    await this.auditService.record({
      actorId: adminId,
      action: "ADMIN_ARTICLE_UPDATED",
      entityType: "Article",
      entityId: articleId,
      metadata: dto,
      ip,
    });

    if (this.notificationsService && updated.authorId !== adminId) {
      void this.notificationsService.createNotification({
        recipientUserId: updated.authorId,
        articleId: updated.id,
        type: "ADMIN_ARTICLE_ACTION",
        title: `Super Admin updated "${updated.title}"`,
        body: `Article status is now ${updated.status}. Open Editor Studio to review changes.`,
      });
    }

    if (
      this.pushNotifications &&
      updated.status === "PUBLISHED" &&
      dto.isBreaking === true &&
      !existing.isBreaking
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

  async distributeArticlesByRbac(adminId: string, ip?: string | null) {
    const [editors, articles] = await Promise.all([
      this.prisma.user.findMany({
        where: { role: "EDITOR", status: "ACTIVE", deletedAt: null },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          editorCategoryAssignments: {
            select: { categoryId: true },
          },
        },
      }),
      this.prisma.article.findMany({
        where: { deletedAt: null },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "asc" }],
        select: {
          id: true,
          title: true,
          primaryCategoryId: true,
          authorId: true,
        },
      }),
    ]);

    const plan = planRbacArticleDistribution(
      editors.map((e) => ({
        id: e.id,
        name: e.name,
        assignedCategoryIds: e.editorCategoryAssignments.map(
          (a) => a.categoryId,
        ),
      })),
      articles,
    );

    const toUpdate = plan.assignments.filter(
      (a) => a.fromAuthorId !== a.toAuthorId,
    );

    if (toUpdate.length > 0) {
      await this.prisma.$transaction(
        toUpdate.map((a) =>
          this.prisma.article.update({
            where: { id: a.articleId },
            data: { authorId: a.toAuthorId },
          }),
        ),
      );
    }

    await this.auditService.record({
      actorId: adminId,
      action: "ARTICLES_RBAC_DISTRIBUTED",
      entityType: "Article",
      entityId: adminId,
      metadata: {
        reassignedCount: plan.reassignedCount,
        totalsByEditor: plan.totalsByEditor,
        unassignedCount: plan.unassigned.length,
      },
      ip,
    });

    return {
      totalArticles: articles.length,
      reassignedCount: plan.reassignedCount,
      totalsByEditor: plan.totalsByEditor,
      unassigned: plan.unassigned,
    };
  }

  async restoreArticleRevision(
    articleId: string,
    revId: string,
    adminId: string,
    ip?: string | null,
  ) {
    const revision = await this.prisma.articleRevision.findFirst({
      where: { id: revId, articleId },
    });
    if (!revision) {
      throw new NotFoundException({
        code: "REVISION_NOT_FOUND",
        message: "Article revision not found.",
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const current = await tx.article.findUnique({ where: { id: articleId } });
      if (!current) {
        throw new NotFoundException({
          code: "ARTICLE_NOT_FOUND",
          message: "Article not found.",
        });
      }

      const latest = await tx.articleRevision.findFirst({
        where: { articleId },
        orderBy: { revisionNumber: "desc" },
        select: { revisionNumber: true },
      });

      const restored = await tx.article.update({
        where: { id: articleId },
        data: { contentJson: revision.newContent as Prisma.InputJsonValue },
      });

      await tx.articleRevision.create({
        data: {
          articleId,
          revisionNumber: (latest?.revisionNumber ?? 0) + 1,
          editorId: adminId,
          previousContent: current.contentJson as Prisma.InputJsonValue,
          newContent: revision.newContent as Prisma.InputJsonValue,
          changeSummary: `Restored revision #${revision.revisionNumber}`,
        },
      });

      return restored;
    });

    await this.auditService.record({
      actorId: adminId,
      action: "ARTICLE_REVISION_RESTORED",
      entityType: "Article",
      entityId: articleId,
      metadata: { revisionId: revId },
      ip,
    });

    if (this.notificationsService && updated.authorId !== adminId) {
      void this.notificationsService.createNotification({
        recipientUserId: updated.authorId,
        articleId: updated.id,
        type: "ADMIN_ARTICLE_ACTION",
        title: `Revision #${revision.revisionNumber} restored on "${updated.title}"`,
        body: "Super Admin restored a previous article revision.",
      });
    }

    return updated;
  }

  async createCategory(
    dto: CategoryUpsertDto,
    adminId: string,
    ip?: string | null,
  ) {
    const slug = slugify(dto.slug ?? dto.name);
    const existing = await this.prisma.category.findUnique({ where: { slug } });
    if (existing) {
      throw new ConflictException({
        code: "CATEGORY_SLUG_EXISTS",
        message: "A category with this slug already exists.",
      });
    }

    const created = await this.prisma.category.create({
      data: {
        name: dto.name,
        slug,
        description: dto.description ?? null,
        displayOrder: dto.displayOrder ?? 0,
        isActive: dto.isActive ?? true,
        seoTitle: dto.seoTitle ?? null,
        metaDescription: dto.metaDescription ?? null,
      },
    });

    await this.auditService.record({
      actorId: adminId,
      action: "CATEGORY_CREATED",
      entityType: "Category",
      entityId: created.id,
      metadata: { slug: created.slug },
      ip,
    });

    return created;
  }

  async updateCategory(
    categoryId: string,
    dto: Partial<CategoryUpsertDto>,
    adminId: string,
    ip?: string | null,
  ) {
    const existing = await this.prisma.category.findUnique({
      where: { id: categoryId },
    });
    if (!existing) {
      throw new NotFoundException({
        code: "CATEGORY_NOT_FOUND",
        message: "Category not found.",
      });
    }

    const updated = await this.prisma.category.update({
      where: { id: categoryId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.slug !== undefined ? { slug: slugify(dto.slug) } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.displayOrder !== undefined
          ? { displayOrder: dto.displayOrder }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.seoTitle !== undefined ? { seoTitle: dto.seoTitle } : {}),
        ...(dto.metaDescription !== undefined
          ? { metaDescription: dto.metaDescription }
          : {}),
      },
    });

    await this.auditService.record({
      actorId: adminId,
      action: "CATEGORY_UPDATED",
      entityType: "Category",
      entityId: categoryId,
      metadata: dto,
      ip,
    });

    return updated;
  }

  async deleteCategory(
    categoryId: string,
    adminId: string,
    ip?: string | null,
  ) {
    const articleCount = await this.prisma.article.count({
      where: { primaryCategoryId: categoryId, deletedAt: null },
    });
    if (articleCount > 0) {
      throw new ConflictException({
        code: "CATEGORY_IN_USE",
        message: "Reassign or archive articles before deleting this category.",
      });
    }

    await this.prisma.category.delete({ where: { id: categoryId } });
    await this.auditService.record({
      actorId: adminId,
      action: "CATEGORY_DELETED",
      entityType: "Category",
      entityId: categoryId,
      ip,
    });
    return { deleted: true };
  }

  async createTag(dto: CreateTagDto, adminId: string, ip?: string | null) {
    const slug = slugify(dto.name);
    const created = await this.prisma.tag.upsert({
      where: { slug },
      create: { name: dto.name, slug },
      update: { name: dto.name },
    });

    await this.auditService.record({
      actorId: adminId,
      action: "TAG_CREATED",
      entityType: "Tag",
      entityId: created.id,
      ip,
    });
    return created;
  }

  async deleteTag(tagId: string, adminId: string, ip?: string | null) {
    await this.prisma.tag.delete({ where: { id: tagId } });
    await this.auditService.record({
      actorId: adminId,
      action: "TAG_DELETED",
      entityType: "Tag",
      entityId: tagId,
      ip,
    });
    return { deleted: true };
  }

  async listModerationCases(status?: string, page?: string, limit?: string) {
    const pagination = normalizePagination(page, limit);
    const where: Prisma.ModerationCaseWhereInput = status
      ? { status: status as Prisma.EnumModerationCaseStatusFilter }
      : {};

    const [items, total] = await Promise.all([
      this.prisma.moderationCase.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: [{ createdAt: "desc" }],
        include: {
          reporter: { select: { id: true, name: true, role: true } },
          reportedUser: {
            select: { id: true, name: true, email: true, status: true },
          },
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

  async resolveModerationCase(
    caseId: string,
    dto: ResolveModerationCaseDto,
    adminId: string,
    ip?: string | null,
  ) {
    const modCase = await this.prisma.moderationCase.findUnique({
      where: { id: caseId },
      include: {
        reporter: { select: { id: true, role: true } },
      },
    });
    if (!modCase) {
      throw new NotFoundException({
        code: "MODERATION_CASE_NOT_FOUND",
        message: "Moderation case not found.",
      });
    }

    const isTerminal =
      dto.status === "APPROVED" ||
      dto.status === "REJECTED" ||
      dto.status === "RESOLVED";

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.moderationCase.update({
        where: { id: caseId },
        data: {
          status: dto.status,
          resolution: dto.resolution ?? modCase.resolution,
          assignedAdminId: adminId,
          resolvedAt: isTerminal ? new Date() : null,
        },
      });

      await tx.moderationAction.create({
        data: {
          caseId,
          actorId: adminId,
          actionType: `STATUS_${dto.status}`,
          notes: dto.notes ?? dto.resolution ?? null,
        },
      });

      return next;
    });

    await this.auditService.record({
      actorId: adminId,
      action: "MODERATION_CASE_UPDATED",
      entityType: "ModerationCase",
      entityId: caseId,
      metadata: { status: dto.status, resolution: dto.resolution },
      ip,
    });

    if (this.notificationsService && modCase.reporterId !== adminId) {
      const notifType =
        modCase.reporter.role === "READER"
          ? "REPORT_RESOLVED"
          : "ESCALATION_RESOLVED";
      void this.notificationsService.createNotification({
        recipientUserId: modCase.reporterId,
        articleId: modCase.articleId ?? null,
        type: notifType,
        title: `Moderation case ${dto.status.toLowerCase()}: ${modCase.reason}`,
        body: dto.resolution
          ? `Resolution: ${dto.resolution}`
          : `Super Admin updated case status to ${dto.status}.`,
      });
    }

    return updated;
  }

  async listAdvertisements() {
    return this.prisma.advertisement.findMany({
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      include: {
        campaign: {
          include: {
            advertiser: { select: { id: true, name: true } },
          },
        },
        _count: { select: { events: true } },
      },
    });
  }

  async createAdvertisement(
    dto: CreateAdvertisementDto,
    adminId: string,
    ip?: string | null,
  ) {
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    if (endsAt <= startsAt) {
      throw new BadRequestException({
        code: "INVALID_CAMPAIGN_DATES",
        message: "endsAt must be after startsAt.",
      });
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const advertiser = await tx.advertiser.create({
        data: {
          name: dto.advertiserName,
          contactEmail: dto.advertiserEmail ?? null,
        },
      });

      const campaign = await tx.adCampaign.create({
        data: {
          advertiserId: advertiser.id,
          name: dto.campaignName,
          startsAt,
          endsAt,
          isActive: dto.isActive,
        },
      });

      return tx.advertisement.create({
        data: {
          campaignId: campaign.id,
          title: dto.title,
          creativeUrl: dto.creativeUrl,
          destinationUrl: dto.destinationUrl,
          placement: dto.placement,
          priority: dto.priority,
          isActive: dto.isActive,
        },
      });
    });

    await this.auditService.record({
      actorId: adminId,
      action: "ADVERTISEMENT_CREATED",
      entityType: "Advertisement",
      entityId: created.id,
      metadata: { placement: dto.placement },
      ip,
    });

    return created;
  }

  async updateAdvertisement(
    adId: string,
    dto: UpdateAdvertisementDto,
    adminId: string,
    ip?: string | null,
  ) {
    const updated = await this.prisma.advertisement.update({
      where: { id: adId },
      data: dto,
    });

    await this.auditService.record({
      actorId: adminId,
      action: "ADVERTISEMENT_UPDATED",
      entityType: "Advertisement",
      entityId: adId,
      metadata: dto,
      ip,
    });

    return updated;
  }

  async listEmailJobs(page?: string, limit?: string) {
    const pagination = normalizePagination(page, limit);
    const [items, total] = await Promise.all([
      this.prisma.emailJob.findMany({
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.emailJob.count(),
    ]);

    return {
      success: true as const,
      data: items,
      meta: buildPaginationMeta(pagination.page, pagination.limit, total),
    };
  }

  async getSettings() {
    return this.prisma.platformSetting.findMany({
      orderBy: { key: "asc" },
    });
  }

  async updateSettings(
    dto: UpdateSettingsDto,
    adminId: string,
    ip?: string | null,
  ) {
    const entries = Object.entries(dto.settings);
    await this.prisma.$transaction(async (tx) => {
      for (const [key, value] of entries) {
        await tx.platformSetting.upsert({
          where: { key },
          create: { key, value: value as Prisma.InputJsonValue },
          update: { value: value as Prisma.InputJsonValue },
        });
      }
    });

    await this.auditService.record({
      actorId: adminId,
      action: "PLATFORM_SETTINGS_UPDATED",
      entityType: "PlatformSetting",
      metadata: { keys: entries.map(([k]) => k) },
      ip,
    });

    return this.getSettings();
  }
}
