import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import type {
  RegisterPushSubscriptionDto,
  UpdatePushPreferencesDto,
} from "./dto/push-notifications.dto";
import type {
  PushPreferenceState,
  PushStatusResponse,
  SafePushDeviceView,
} from "./interfaces/push-payload.interface";

export function deriveDeviceLabel(userAgent?: string | null): string {
  const ua = (userAgent ?? "").trim();
  if (!ua) return "Web Browser";

  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Microsoft Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Chrome\//i.test(ua)) browser = "Chrome";
  else if (/Safari\//i.test(ua)) browser = "Safari";

  let os = "";
  if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  return os ? `${browser} on ${os}` : browser;
}

@Injectable()
export class PushSubscriptionService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async registerSubscription(
    readerId: string,
    dto: RegisterPushSubscriptionDto,
    userAgent?: string | null,
  ): Promise<{ subscribed: boolean; device: SafePushDeviceView }> {
    const label = (dto.deviceLabel ?? deriveDeviceLabel(userAgent)).slice(0, 120);
    const expirationTime =
      typeof dto.subscription.expirationTime === "number" &&
      Number.isFinite(dto.subscription.expirationTime) &&
      dto.subscription.expirationTime > 0
        ? new Date(dto.subscription.expirationTime)
        : null;

    const now = new Date();
    const record = await this.prisma.pushSubscription.upsert({
      where: { endpoint: dto.subscription.endpoint },
      create: {
        readerId,
        endpoint: dto.subscription.endpoint,
        p256dh: dto.subscription.keys.p256dh,
        auth: dto.subscription.keys.auth,
        expirationTime,
        userAgent: userAgent ? userAgent.slice(0, 500) : null,
        deviceLabel: label,
        isActive: true,
        lastUsedAt: now,
      },
      update: {
        // Reassign cleanly if a different authenticated reader registers the same browser endpoint
        readerId,
        p256dh: dto.subscription.keys.p256dh,
        auth: dto.subscription.keys.auth,
        expirationTime,
        userAgent: userAgent ? userAgent.slice(0, 500) : null,
        deviceLabel: label,
        isActive: true,
        lastUsedAt: now,
      },
      select: {
        id: true,
        deviceLabel: true,
        isActive: true,
        lastUsedAt: true,
        createdAt: true,
      },
    });

    // Ensure PUSH ALL channel preference is enabled when reader explicitly subscribes a device
    await this.prisma.notificationPreference?.upsert?.({
      where: {
        userId_channel_notificationType: {
          userId: readerId,
          channel: "PUSH",
          notificationType: "ALL",
        },
      },
      create: {
        userId: readerId,
        channel: "PUSH",
        notificationType: "ALL",
        enabled: true,
        frequency: "INSTANT",
      },
      update: { enabled: true, frequency: "INSTANT" },
    });

    return {
      subscribed: true,
      device: {
        id: record.id,
        deviceLabel: record.deviceLabel ?? "Web Browser",
        isActive: record.isActive,
        lastUsedAt: record.lastUsedAt?.toISOString() ?? null,
        createdAt: record.createdAt.toISOString(),
      },
    };
  }

  async unsubscribeEndpoint(
    readerId: string,
    endpoint: string,
  ): Promise<{ unsubscribed: boolean }> {
    const existing = await this.prisma.pushSubscription.findUnique({
      where: { endpoint },
      select: { id: true, readerId: true },
    });

    if (!existing) {
      return { unsubscribed: false };
    }

    if (existing.readerId !== readerId) {
      throw new ForbiddenException({
        code: "PUSH_SUBSCRIPTION_FORBIDDEN",
        message: "You cannot modify another reader's push subscription.",
      });
    }

    await this.prisma.pushSubscription.delete({
      where: { id: existing.id },
    });

    return { unsubscribed: true };
  }

  async removeDeviceById(
    readerId: string,
    deviceId: string,
  ): Promise<{ removed: boolean }> {
    const existing = await this.prisma.pushSubscription.findUnique({
      where: { id: deviceId },
      select: { id: true, readerId: true },
    });

    if (!existing) {
      throw new NotFoundException({
        code: "PUSH_DEVICE_NOT_FOUND",
        message: "Registered push device not found.",
      });
    }

    if (existing.readerId !== readerId) {
      throw new ForbiddenException({
        code: "PUSH_SUBSCRIPTION_FORBIDDEN",
        message: "You cannot remove another reader's push device.",
      });
    }

    await this.prisma.pushSubscription.delete({
      where: { id: existing.id },
    });

    return { removed: true };
  }

  async removeAllDevices(readerId: string): Promise<{ removedCount: number }> {
    const res = await this.prisma.pushSubscription.deleteMany({
      where: { readerId },
    });
    return { removedCount: res.count };
  }

  async deactivateForLogout(readerId: string, endpoint?: string): Promise<void> {
    if (endpoint) {
      await this.prisma.pushSubscription.updateMany({
        where: { readerId, endpoint, isActive: true },
        data: { isActive: false },
      });
      return;
    }

    await this.prisma.pushSubscription.updateMany({
      where: { readerId, isActive: true },
      data: { isActive: false },
    });
  }

  async getPreferences(readerId: string): Promise<PushPreferenceState> {
    const rows =
      (await this.prisma.notificationPreference?.findMany?.({
        where: { userId: readerId },
        select: {
          channel: true,
          notificationType: true,
          enabled: true,
          frequency: true,
        },
      })) ?? [];

    const find = (
      channel: "PUSH" | "EMAIL" | "IN_APP",
      type: string,
    ) => rows.find((r) => r.channel === channel && r.notificationType === type);

    const pushAll = find("PUSH", "ALL");
    const emailAll = find("EMAIL", "ALL");
    const emailArticle = find("EMAIL", "ARTICLE_PUBLISHED");
    const inAppAll = find("IN_APP", "ALL");
    const pushBreaking = find("PUSH", "BREAKING_NEWS");
    const pushArticle = find("PUSH", "ARTICLE_PUBLISHED");
    const pushCategory = find("PUSH", "CATEGORY_UPDATES");
    const pushDigest = find("PUSH", "WEEKLY_DIGEST");
    const emailDigest = find("EMAIL", "WEEKLY_DIGEST");

    return {
      pushEnabled: pushAll ? pushAll.enabled : true,
      emailEnabled: emailAll
        ? emailAll.enabled && emailAll.frequency !== "NONE"
        : emailArticle
          ? emailArticle.enabled && emailArticle.frequency !== "NONE"
          : true,
      inAppEnabled: inAppAll ? inAppAll.enabled : true,
      breakingNewsEnabled: pushBreaking ? pushBreaking.enabled : true,
      articlePublishedEnabled: pushArticle ? pushArticle.enabled : true,
      categoryUpdatesEnabled: pushCategory ? pushCategory.enabled : true,
      weeklyDigestEnabled: pushDigest
        ? pushDigest.enabled
        : emailDigest
          ? emailDigest.enabled
          : false,
    };
  }

  async updatePreferences(
    readerId: string,
    dto: UpdatePushPreferencesDto,
  ): Promise<PushPreferenceState> {
    const upsertPref = async (
      channel: "PUSH" | "EMAIL" | "IN_APP",
      notificationType: string,
      enabled: boolean,
      frequency: "INSTANT" | "WEEKLY_DIGEST" | "NONE" = enabled ? "INSTANT" : "NONE",
    ) => {
      await this.prisma.notificationPreference.upsert({
        where: {
          userId_channel_notificationType: {
            userId: readerId,
            channel,
            notificationType,
          },
        },
        create: {
          userId: readerId,
          channel,
          notificationType,
          enabled,
          frequency,
        },
        update: {
          enabled,
          frequency,
        },
      });
    };

    if (dto.pushEnabled !== undefined) {
      await upsertPref("PUSH", "ALL", dto.pushEnabled);
    }

    if (dto.emailEnabled !== undefined) {
      await upsertPref("EMAIL", "ALL", dto.emailEnabled);
      const existingEmailArticle =
        await this.prisma.notificationPreference.findUnique({
          where: {
            userId_channel_notificationType: {
              userId: readerId,
              channel: "EMAIL",
              notificationType: "ARTICLE_PUBLISHED",
            },
          },
        });
      const nextFreq = dto.emailEnabled
        ? existingEmailArticle &&
          existingEmailArticle.frequency !== "NONE"
          ? existingEmailArticle.frequency
          : "INSTANT"
        : "NONE";
      await this.prisma.notificationPreference.upsert({
        where: {
          userId_channel_notificationType: {
            userId: readerId,
            channel: "EMAIL",
            notificationType: "ARTICLE_PUBLISHED",
          },
        },
        create: {
          userId: readerId,
          channel: "EMAIL",
          notificationType: "ARTICLE_PUBLISHED",
          enabled: dto.emailEnabled,
          frequency: nextFreq,
        },
        update: {
          enabled: dto.emailEnabled,
          frequency: nextFreq,
        },
      });
    }

    if (dto.inAppEnabled !== undefined) {
      await upsertPref("IN_APP", "ALL", dto.inAppEnabled);
    }

    if (dto.breakingNewsEnabled !== undefined) {
      await upsertPref("PUSH", "BREAKING_NEWS", dto.breakingNewsEnabled);
      await upsertPref("IN_APP", "BREAKING_NEWS", dto.breakingNewsEnabled);
    }

    if (dto.articlePublishedEnabled !== undefined) {
      await upsertPref("PUSH", "ARTICLE_PUBLISHED", dto.articlePublishedEnabled);
    }

    if (dto.categoryUpdatesEnabled !== undefined) {
      await upsertPref("PUSH", "CATEGORY_UPDATES", dto.categoryUpdatesEnabled);
    }

    if (dto.weeklyDigestEnabled !== undefined) {
      await upsertPref(
        "PUSH",
        "WEEKLY_DIGEST",
        dto.weeklyDigestEnabled,
        dto.weeklyDigestEnabled ? "WEEKLY_DIGEST" : "NONE",
      );
    }

    return this.getPreferences(readerId);
  }

  async getStatus(
    readerId: string,
    serverConfigured: boolean,
  ): Promise<PushStatusResponse> {
    const [devices, preferences] = await Promise.all([
      this.prisma.pushSubscription.findMany({
        where: { readerId, isActive: true },
        orderBy: [{ lastUsedAt: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          deviceLabel: true,
          isActive: true,
          lastUsedAt: true,
          createdAt: true,
        },
      }),
      this.getPreferences(readerId),
    ]);

    const safeDevices: SafePushDeviceView[] = devices.map((d) => ({
      id: d.id,
      deviceLabel: d.deviceLabel ?? "Web Browser",
      isActive: d.isActive,
      lastUsedAt: d.lastUsedAt?.toISOString() ?? null,
      createdAt: d.createdAt.toISOString(),
    }));

    return {
      serverConfigured,
      enabled: preferences.pushEnabled && safeDevices.length > 0,
      deviceCount: safeDevices.length,
      devices: safeDevices,
      preferences,
    };
  }
}
