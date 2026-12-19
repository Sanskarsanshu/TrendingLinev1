import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@trendinglines/database";
import {
  buildPaginationMeta,
  normalizePagination,
} from "../common/utils/pagination";
import { MediaStorageService } from "../media/media-storage.service";
import { verifyUnsubscribeToken } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import type {
  NotificationPreferenceDto,
  UpdateInterestsDto,
  UpdateProfileDto,
  UploadAvatarDto,
} from "./reader.dto";

@Injectable()
export class ReaderService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(MediaStorageService)
    private readonly mediaStorage: MediaStorageService,
  ) {}

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        designation: true,
        bio: true,
        profileImageUrl: true,
        emailVerifiedAt: true,
        createdAt: true,
      },
    });
    if (!user) {
      throw new NotFoundException({
        code: "USER_NOT_FOUND",
        message: "User profile not found.",
      });
    }
    return user;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.designation !== undefined ? { designation: dto.designation } : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio } : {}),
        ...(dto.profileImageUrl !== undefined
          ? { profileImageUrl: dto.profileImageUrl }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        designation: true,
        bio: true,
        profileImageUrl: true,
      },
    });
  }

  async uploadAvatar(userId: string, dto: UploadAvatarDto) {
    const asset = await this.mediaStorage.uploadImage(userId, {
      filename: dto.filename,
      mimeType: dto.mimeType,
      dataBase64: dto.dataBase64,
      altText: "User profile avatar",
    });

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { profileImageUrl: asset.publicUrl },
      select: {
        id: true,
        name: true,
        email: true,
        profileImageUrl: true,
      },
    });

    return { asset, user };
  }

  async getInterests(userId: string) {
    return this.prisma.userInterest.findMany({
      where: { userId },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });
  }

  async replaceInterests(userId: string, dto: UpdateInterestsDto) {
    const uniqueCategoryIds = Array.from(new Set(dto.categoryIds));
    if (uniqueCategoryIds.length > 0) {
      const validCategories = await this.prisma.category.findMany({
        where: { id: { in: uniqueCategoryIds }, isActive: true },
        select: { id: true },
      });
      if (validCategories.length !== uniqueCategoryIds.length) {
        throw new BadRequestException({
          code: "INVALID_CATEGORIES",
          message: "One or more selected categories do not exist or are inactive.",
        });
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.userInterest.deleteMany({ where: { userId } });
      if (uniqueCategoryIds.length > 0) {
        await tx.userInterest.createMany({
          data: uniqueCategoryIds.map((categoryId) => ({ userId, categoryId })),
        });
      }
    });

    return this.getInterests(userId);
  }

  async listBookmarks(userId: string, page?: string, limit?: string) {
    const pagination = normalizePagination(page, limit);
    const [items, total] = await Promise.all([
      this.prisma.bookmark.findMany({
        where: { userId },
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { createdAt: "desc" },
        include: {
          article: {
            select: {
              id: true,
              title: true,
              slug: true,
              subtitle: true,
              readingTimeMinutes: true,
              publishedAt: true,
              primaryCategory: { select: { id: true, name: true, slug: true } },
              author: {
                select: { id: true, name: true, profileImageUrl: true },
              },
            },
          },
        },
      }),
      this.prisma.bookmark.count({ where: { userId } }),
    ]);

    return {
      success: true as const,
      data: items,
      meta: buildPaginationMeta(pagination.page, pagination.limit, total),
    };
  }

  async listHistory(userId: string, page?: string, limit?: string) {
    const pagination = normalizePagination(page, limit);
    const [items, total] = await Promise.all([
      this.prisma.readingHistory.findMany({
        where: { userId },
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { lastReadAt: "desc" },
        include: {
          article: {
            select: {
              id: true,
              title: true,
              slug: true,
              readingTimeMinutes: true,
              primaryCategory: { select: { id: true, name: true, slug: true } },
              author: { select: { id: true, name: true } },
            },
          },
        },
      }),
      this.prisma.readingHistory.count({ where: { userId } }),
    ]);

    return {
      success: true as const,
      data: items,
      meta: buildPaginationMeta(pagination.page, pagination.limit, total),
    };
  }

  async listMyComments(userId: string, page?: string, limit?: string) {
    const pagination = normalizePagination(page, limit);
    const where = { userId, deletedAt: null };
    const [items, total] = await Promise.all([
      this.prisma.comment.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { createdAt: "desc" },
        include: {
          article: {
            select: {
              id: true,
              title: true,
              slug: true,
              primaryCategory: { select: { slug: true } },
            },
          },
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

  async listSessions(userId: string) {
    return this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: "desc" },
      select: {
        id: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
        userAgentSummary: true,
      },
    });
  }

  async revokeSession(userId: string, sessionId: string) {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
    });
    if (!session || session.userId !== userId) {
      throw new NotFoundException({
        code: "SESSION_NOT_FOUND",
        message: "Active session not found.",
      });
    }

    await this.prisma.$transaction([
      this.prisma.session.update({
        where: { id: sessionId },
        data: { revokedAt: new Date() },
      }),
      this.prisma.refreshToken.updateMany({
        where: { sessionId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { revoked: true };
  }

  async getSubscriptions(userId: string) {
    const [categories, creators, preferences] = await Promise.all([
      this.prisma.categorySubscription.findMany({
        where: { userId },
        include: {
          category: { select: { id: true, name: true, slug: true } },
        },
      }),
      this.prisma.creatorSubscription.findMany({
        where: { userId },
        include: {
          creator: {
            select: {
              id: true,
              name: true,
              designation: true,
              profileImageUrl: true,
            },
          },
        },
      }),
      this.prisma.notificationPreference.findMany({
        where: { userId },
      }),
    ]);

    return { categories, creators, preferences };
  }

  async subscribeCategory(userId: string, categoryId: string) {
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, isActive: true },
      select: { id: true, name: true, slug: true },
    });
    if (!category) {
      throw new NotFoundException({
        code: "CATEGORY_NOT_FOUND",
        message: "Category not found.",
      });
    }

    return this.prisma.categorySubscription.upsert({
      where: { userId_categoryId: { userId, categoryId } },
      create: { userId, categoryId },
      update: {},
    });
  }

  async unsubscribeCategory(userId: string, categoryId: string) {
    await this.prisma.categorySubscription.deleteMany({
      where: { userId, categoryId },
    });
    return { unsubscribed: true };
  }

  async subscribeCreator(userId: string, creatorId: string) {
    if (userId === creatorId) {
      throw new BadRequestException({
        code: "CANNOT_FOLLOW_SELF",
        message: "You cannot subscribe to yourself.",
      });
    }

    const creator = await this.prisma.user.findFirst({
      where: {
        id: creatorId,
        role: { in: ["EDITOR", "SUPER_ADMIN"] },
        status: "ACTIVE",
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!creator) {
      throw new NotFoundException({
        code: "CREATOR_NOT_FOUND",
        message: "Creator not found.",
      });
    }

    return this.prisma.creatorSubscription.upsert({
      where: { userId_creatorId: { userId, creatorId } },
      create: { userId, creatorId },
      update: {},
    });
  }

  async unsubscribeCreator(userId: string, creatorId: string) {
    await this.prisma.creatorSubscription.deleteMany({
      where: { userId, creatorId },
    });
    return { unsubscribed: true };
  }

  async updateNotificationPreference(
    userId: string,
    dto: NotificationPreferenceDto,
  ) {
    return this.prisma.notificationPreference.upsert({
      where: {
        userId_channel_notificationType: {
          userId,
          channel: dto.channel,
          notificationType: dto.notificationType,
        },
      },
      create: {
        userId,
        channel: dto.channel,
        notificationType: dto.notificationType,
        enabled: dto.enabled,
        frequency: dto.frequency,
      },
      update: {
        enabled: dto.enabled,
        frequency: dto.frequency,
      },
    });
  }

  async listNotifications(userId: string, page?: string, limit?: string) {
    const pagination = normalizePagination(page, limit);
    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { recipientUserId: userId },
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { createdAt: "desc" },
        include: {
          article: {
            select: {
              id: true,
              title: true,
              slug: true,
              primaryCategory: { select: { slug: true } },
            },
          },
        },
      }),
      this.prisma.notification.count({ where: { recipientUserId: userId } }),
      this.prisma.notification.count({
        where: { recipientUserId: userId, readAt: null },
      }),
    ]);

    return {
      success: true as const,
      data: {
        items,
        unreadCount,
      },
      meta: buildPaginationMeta(pagination.page, pagination.limit, total),
    };
  }

  async markNotificationRead(userId: string, notificationId: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id: notificationId },
    });
    if (!notification || notification.recipientUserId !== userId) {
      throw new NotFoundException({
        code: "NOTIFICATION_NOT_FOUND",
        message: "Notification not found.",
      });
    }

    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { readAt: notification.readAt ?? new Date() },
    });
  }

  async markAllNotificationsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { recipientUserId: userId, readAt: null },
      data: { readAt: new Date() },
    });

    return { updated: result.count };
  }

  async deleteNotification(userId: string, notificationId: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id: notificationId },
    });
    if (!notification || notification.recipientUserId !== userId) {
      throw new NotFoundException({
        code: "NOTIFICATION_NOT_FOUND",
        message: "Notification not found.",
      });
    }

    await this.prisma.notification.delete({
      where: { id: notificationId },
    });

    return { deleted: true };
  }

  async unsubscribeBySignedToken(token: string) {
    if (!token) {
      throw new BadRequestException({
        code: "MISSING_UNSUBSCRIBE_TOKEN",
        message: "Unsubscribe token is required.",
      });
    }
    const claims = verifyUnsubscribeToken(token);
    const normalizedEmail = claims.email.trim().toLowerCase();

    await this.prisma.$transaction(async (tx) => {
      await tx.emailSuppression.upsert({
        where: { email: normalizedEmail },
        create: { email: normalizedEmail, reason: "UNSUBSCRIBED" },
        update: { reason: "UNSUBSCRIBED" },
      });
      await tx.notificationPreference.updateMany({
        where: { userId: claims.userId, channel: "EMAIL" },
        data: { enabled: false, frequency: "NONE" },
      });
    });

    return {
      unsubscribed: true,
      email: normalizedEmail,
    };
  }

  async anonymizeReaderAccount(userId: string) {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt !== null) {
      throw new NotFoundException({
        code: "USER_NOT_FOUND",
        message: "Account not found.",
      });
    }
    if (existing.role !== "READER") {
      throw new ForbiddenException({
        code: "STAFF_SELF_DELETE_FORBIDDEN",
        message:
          "Editorial and administrator accounts cannot self-delete from the reader portal.",
      });
    }

    const now = new Date();
    const anonymizedEmail = `deleted-${userId}@anonymized.trendinglines.local`;

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          name: "Deleted Reader",
          email: anonymizedEmail,
          passwordHash: null,
          designation: null,
          bio: null,
          profileImageUrl: null,
          status: "DELETED",
          deletedAt: now,
        },
      });
      await tx.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.refreshToken.updateMany({
        where: { session: { userId }, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.pushSubscription?.deleteMany?.({
        where: { readerId: userId },
      });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: "READER_ACCOUNT_ANONYMIZED",
          entityType: "User",
          entityId: userId,
        },
      });
    });

    return { deleted: true };
  }

  async subscribeNewsletter(email: string) {
    const normalized = email.trim().toLowerCase();
    const suppressed = await this.prisma.emailSuppression.findUnique({
      where: { email: normalized },
    });
    if (suppressed) {
      throw new BadRequestException({
        code: "EMAIL_SUPPRESSED",
        message:
          "This address is currently opted out from email communications.",
      });
    }

    const settingKey = "newsletter_subscribers";
    const existing = await this.prisma.platformSetting.findUnique({
      where: { key: settingKey },
    });

    const currentList: Array<{ email: string; subscribedAt: string }> =
      Array.isArray(existing?.value)
        ? (existing.value as Array<{ email?: unknown; subscribedAt?: unknown }>)
            .filter(
              (entry): entry is { email: string; subscribedAt: string } =>
                Boolean(entry && typeof entry.email === "string"),
            )
            .map((entry) => ({
              email: entry.email.trim().toLowerCase(),
              subscribedAt:
                typeof entry.subscribedAt === "string"
                  ? entry.subscribedAt
                  : new Date().toISOString(),
            }))
        : [];

    const alreadySubscribed = currentList.some((e) => e.email === normalized);
    if (!alreadySubscribed) {
      currentList.push({
        email: normalized,
        subscribedAt: new Date().toISOString(),
      });
      await this.prisma.platformSetting.upsert({
        where: { key: settingKey },
        create: {
          key: settingKey,
          value: currentList as unknown as Prisma.InputJsonValue,
        },
        update: {
          value: currentList as unknown as Prisma.InputJsonValue,
        },
      });
    }

    return {
      subscribed: true,
      alreadySubscribed,
    };
  }
}
