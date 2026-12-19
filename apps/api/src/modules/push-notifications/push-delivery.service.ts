import { Inject, Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import * as webpushNamespace from "web-push";
import { loadEnv } from "../../config/env";
import { PrismaService } from "../../prisma/prisma.service";
import type {
  PushDeliverySummary,
  WebPushPayload,
} from "./interfaces/push-payload.interface";

const webpush =
  (webpushNamespace as unknown as { default?: typeof webpushNamespace })
    .default ?? webpushNamespace;

export interface PushSubscriptionTarget {
  id: string;
  readerId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  expirationTime?: Date | null;
}

export function validateSafeAppRelativeUrl(rawUrl?: string | null): string {
  const candidate = (rawUrl ?? "").trim();
  if (!candidate) return "/";
  // Only allow safe same-origin relative paths starting with single "/"
  if (
    candidate.startsWith("/") &&
    !candidate.startsWith("//") &&
    !candidate.startsWith("/\\") &&
    !/[\u0000-\u001f\u007f]/.test(candidate)
  ) {
    return candidate.slice(0, 500);
  }
  return "/";
}

@Injectable()
export class PushDeliveryService implements OnModuleInit {
  private readonly logger = new Logger(PushDeliveryService.name);
  private configured = false;
  private publicKey: string | null = null;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  onModuleInit(): void {
    this.configureVapidFromEnv();
  }

  configureVapidFromEnv(source: NodeJS.ProcessEnv = process.env): boolean {
    try {
      const env = loadEnv(source);
      const pub = env.VAPID_PUBLIC_KEY.trim();
      const priv = env.VAPID_PRIVATE_KEY.trim();
      const subj = env.VAPID_SUBJECT.trim();
      if (!pub || !priv) {
        this.configured = false;
        this.publicKey = null;
        return false;
      }

      webpush.setVapidDetails(subj, pub, priv);
      this.configured = true;
      this.publicKey = pub;
      return true;
    } catch (err) {
      this.configured = false;
      this.publicKey = null;
      this.logger.warn(
        `Web Push disabled due to VAPID configuration error: ${err instanceof Error ? err.message : String(err)}`,
      );
      return false;
    }
  }

  isConfigured(): boolean {
    return this.configured;
  }

  getPublicConfig(): { enabled: boolean; publicKey: string | null } {
    return {
      enabled: this.configured && Boolean(this.publicKey),
      publicKey: this.configured ? this.publicKey : null,
    };
  }

  buildSafePayload(input: WebPushPayload): string {
    const safeUrl = validateSafeAppRelativeUrl(input.url);
    const compact: WebPushPayload = {
      id: String(input.id).slice(0, 120),
      title: input.title.trim().slice(0, 110),
      body: input.body.trim().slice(0, 240),
      url: safeUrl,
      type: input.type,
      image:
        input.image &&
        (input.image.startsWith("https://") || input.image.startsWith("/"))
          ? input.image.slice(0, 500)
          : null,
      tag: input.tag ? input.tag.slice(0, 100) : `tl-${input.type.toLowerCase()}`,
    };
    return JSON.stringify(compact);
  }

  private async sendSingleWithRetry(
    target: PushSubscriptionTarget,
    serializedPayload: string,
    sendFn: typeof webpush.sendNotification,
    retryDelayMs: number,
  ): Promise<"SENT" | "EXPIRED" | "INVALID" | "FAILED"> {
    const pushSub = {
      endpoint: target.endpoint,
      expirationTime: target.expirationTime
        ? target.expirationTime.getTime()
        : null,
      keys: {
        p256dh: target.p256dh,
        auth: target.auth,
      },
    };

    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await sendFn(pushSub, serializedPayload, { TTL: 3600 });
        return "SENT";
      } catch (err) {
        const statusCode =
          typeof err === "object" &&
          err !== null &&
          "statusCode" in err &&
          typeof (err as { statusCode?: unknown }).statusCode === "number"
            ? (err as { statusCode: number }).statusCode
            : undefined;

        if (statusCode === 404 || statusCode === 410) {
          return "EXPIRED";
        }
        if (statusCode === 400 || statusCode === 401 || statusCode === 403) {
          return "INVALID";
        }

        if (
          attempt < maxAttempts &&
          (statusCode === 429 || (statusCode !== undefined && statusCode >= 500))
        ) {
          if (retryDelayMs > 0) {
            await new Promise((r) => setTimeout(r, retryDelayMs));
          }
          continue;
        }

        this.logger.warn(
          `Push delivery failed for subscription ${target.id} (status=${statusCode ?? "NETWORK"}): ${err instanceof Error ? err.message : String(err)}`,
        );
        return "FAILED";
      }
    }

    return "FAILED";
  }

  async sendToSubscriptions(
    subscriptions: PushSubscriptionTarget[],
    payload: WebPushPayload,
    options?: {
      concurrency?: number;
      retryDelayMs?: number;
      sendFn?: typeof webpush.sendNotification;
      bypassConfigCheck?: boolean;
    },
  ): Promise<PushDeliverySummary> {
    if (!options?.bypassConfigCheck && !this.configured) {
      return {
        targeted: subscriptions.length,
        sent: 0,
        deactivated: 0,
        retried: 0,
        failed: 0,
      };
    }

    if (subscriptions.length === 0) {
      return {
        targeted: 0,
        sent: 0,
        deactivated: 0,
        retried: 0,
        failed: 0,
      };
    }

    const now = new Date();
    const expiredLocalIds: string[] = [];
    const activeTargets: PushSubscriptionTarget[] = [];

    for (const sub of subscriptions) {
      if (sub.expirationTime && sub.expirationTime.getTime() <= now.getTime()) {
        expiredLocalIds.push(sub.id);
      } else {
        activeTargets.push(sub);
      }
    }

    if (expiredLocalIds.length > 0) {
      await this.prisma.pushSubscription
        .deleteMany({ where: { id: { in: expiredLocalIds } } })
        .catch(() => undefined);
    }

    const serialized = this.buildSafePayload(payload);
    const sendFn = options?.sendFn ?? webpush.sendNotification.bind(webpush);
    const concurrency = Math.max(1, Math.min(10, options?.concurrency ?? 5));
    const retryDelayMs = options?.retryDelayMs ?? 300;

    let sent = 0;
    let deactivated = expiredLocalIds.length;
    let failed = 0;
    const succeededIds: string[] = [];
    const expiredRemoteIds: string[] = [];
    const invalidIds: string[] = [];

    for (let i = 0; i < activeTargets.length; i += concurrency) {
      const batch = activeTargets.slice(i, i + concurrency);
      const outcomes = await Promise.all(
        batch.map(async (target) => ({
          id: target.id,
          outcome: await this.sendSingleWithRetry(
            target,
            serialized,
            sendFn,
            retryDelayMs,
          ),
        })),
      );

      for (const item of outcomes) {
        if (item.outcome === "SENT") {
          sent += 1;
          succeededIds.push(item.id);
        } else if (item.outcome === "EXPIRED") {
          deactivated += 1;
          expiredRemoteIds.push(item.id);
        } else if (item.outcome === "INVALID") {
          deactivated += 1;
          invalidIds.push(item.id);
        } else {
          failed += 1;
        }
      }
    }

    if (succeededIds.length > 0) {
      await this.prisma.pushSubscription
        .updateMany({
          where: { id: { in: succeededIds } },
          data: { lastUsedAt: now },
        })
        .catch(() => undefined);
    }

    if (expiredRemoteIds.length > 0) {
      // Remove 404/410 gone subscriptions after marking inactive cleanly
      await this.prisma.pushSubscription
        .deleteMany({ where: { id: { in: expiredRemoteIds } } })
        .catch(() => undefined);
    }

    if (invalidIds.length > 0) {
      await this.prisma.pushSubscription
        .updateMany({
          where: { id: { in: invalidIds } },
          data: { isActive: false },
        })
        .catch(() => undefined);
    }

    return {
      targeted: subscriptions.length,
      sent,
      deactivated,
      retried: 0,
      failed,
    };
  }
}
