import "reflect-metadata";
import { ForbiddenException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetEnvCacheForTesting, loadEnv } from "../src/config/env";
import { ROLES_KEY, IS_PUBLIC_KEY } from "../src/common/decorators/auth.decorators";
import {
  RegisterPushSubscriptionSchema,
  UpdatePushPreferencesSchema,
} from "../src/modules/push-notifications/dto/push-notifications.dto";
import {
  PushDeliveryService,
  validateSafeAppRelativeUrl,
} from "../src/modules/push-notifications/push-delivery.service";
import { PushNotificationsController } from "../src/modules/push-notifications/push-notifications.controller";
import { PushNotificationsService } from "../src/modules/push-notifications/push-notifications.service";
import {
  deriveDeviceLabel,
  PushSubscriptionService,
} from "../src/modules/push-notifications/push-subscription.service";
import { NotificationsService } from "../src/notifications/notifications.service";
import type { PrismaService } from "../src/prisma/prisma.service";

const VALID_PUB =
  "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U";
const VALID_PRIV = "abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG";

describe("Web Push Notification System (Backend Unit + Integration)", () => {
  beforeEach(() => {
    resetEnvCacheForTesting();
  });

  it("validates VAPID environment config and never exposes private key via getPublicConfig", () => {
    expect(() =>
      loadEnv({
        DATABASE_URL: "postgresql://u:p@localhost:5432/db",
        JWT_ACCESS_SECRET: "a_very_secure_test_secret_of_at_least_32_chars",
        VAPID_PUBLIC_KEY: VALID_PUB,
        VAPID_PRIVATE_KEY: "",
      }),
    ).toThrow(/Both VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY/);

    expect(() =>
      loadEnv({
        DATABASE_URL: "postgresql://u:p@localhost:5432/db",
        JWT_ACCESS_SECRET: "a_very_secure_test_secret_of_at_least_32_chars",
        VAPID_PUBLIC_KEY: VALID_PUB,
        VAPID_PRIVATE_KEY: VALID_PRIV,
        VAPID_SUBJECT: "invalid-subject",
      }),
    ).toThrow(/VAPID_SUBJECT/);

    const delivery = new PushDeliveryService({} as PrismaService);
    const ok = delivery.configureVapidFromEnv({
      DATABASE_URL: "postgresql://u:p@localhost:5432/db",
      JWT_ACCESS_SECRET: "a_very_secure_test_secret_of_at_least_32_chars",
      VAPID_PUBLIC_KEY: VALID_PUB,
      VAPID_PRIVATE_KEY: VALID_PRIV,
      VAPID_SUBJECT: "mailto:admin@trendinglines.test",
    });

    expect(ok).toBe(true);
    const cfg = delivery.getPublicConfig();
    expect(cfg).toEqual({ enabled: true, publicKey: VALID_PUB });
    expect(JSON.stringify(cfg)).not.toContain(VALID_PRIV);
  });

  it("enforces schema validation, ownership guards, safe URLs, and redacts credentials in status", async () => {
    // DTO schema rejects non-HTTPS push endpoints & empty preferences
    expect(
      RegisterPushSubscriptionSchema.safeParse({
        subscription: {
          endpoint: "http://untrusted.example/push",
          keys: { p256dh: "12345678901234567", auth: "12345678" },
        },
      }).success,
    ).toBe(false);
    expect(UpdatePushPreferencesSchema.safeParse({}).success).toBe(false);

    // Safe relative URL sanitizer
    expect(validateSafeAppRelativeUrl("/articles/tech/my-story")).toBe(
      "/articles/tech/my-story",
    );
    expect(validateSafeAppRelativeUrl("https://evil.example/phish")).toBe("/");
    expect(validateSafeAppRelativeUrl("//evil.example/phish")).toBe("/");
    expect(validateSafeAppRelativeUrl("javascript:alert(1)")).toBe("/");

    expect(deriveDeviceLabel("Mozilla/5.0 (Windows NT 10.0) Chrome/131.0")).toBe(
      "Chrome on Windows",
    );

    const store = new Map<string, Record<string, unknown>>();
    const prismaMock = {
      pushSubscription: {
        upsert: vi.fn().mockImplementation(async ({ create, where }) => {
          const row = {
            id: "sub-1",
            ...create,
            endpoint: where.endpoint,
            createdAt: new Date("2026-12-19T00:00:00Z"),
            updatedAt: new Date("2026-12-19T00:00:00Z"),
          };
          store.set(where.endpoint, row);
          return row;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          if (where.endpoint) return store.get(where.endpoint) ?? null;
          for (const v of store.values()) {
            if (v.id === where.id) return v;
          }
          return null;
        }),
        delete: vi.fn().mockImplementation(async ({ where }) => {
          for (const [k, v] of store.entries()) {
            if (v.id === where.id) store.delete(k);
          }
          return {};
        }),
        findMany: vi.fn().mockImplementation(async ({ where }) => {
          return Array.from(store.values()).filter(
            (v) => v.readerId === where.readerId && v.isActive === true,
          );
        }),
      },
      notificationPreference: {
        upsert: vi.fn().mockResolvedValue({}),
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaService;

    const subSvc = new PushSubscriptionService(prismaMock);

    const registered = await subSvc.registerSubscription(
      "reader-1",
      {
        subscription: {
          endpoint: "https://fcm.googleapis.com/fcm/send/abc-123",
          expirationTime: null,
          keys: {
            p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
            auth: "tBHItJI5svbpez7KI4CCXg",
          },
        },
      },
      "Mozilla/5.0 (Windows NT 10.0) Edg/131.0",
    );

    expect(registered.subscribed).toBe(true);
    expect(registered.device.deviceLabel).toBe("Microsoft Edge on Windows");

    // Another reader cannot delete reader-1's subscription or device
    await expect(
      subSvc.unsubscribeEndpoint(
        "reader-2",
        "https://fcm.googleapis.com/fcm/send/abc-123",
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      subSvc.removeDeviceById("reader-2", "sub-1"),
    ).rejects.toBeInstanceOf(ForbiddenException);

    // Status exposes zero endpoints or cryptographic keys
    const status = await subSvc.getStatus("reader-1", true);
    expect(status.enabled).toBe(true);
    expect(status.deviceCount).toBe(1);
    const serializedStatus = JSON.stringify(status);
    expect(serializedStatus).not.toContain("fcm.googleapis.com");
    expect(serializedStatus).not.toContain("BNcRdreALRFX");
    expect(serializedStatus).not.toContain("tBHItJI5svbp");

    // Controller RBAC guard metadata checks
    const reflectorPublic = Reflect.getMetadata(
      IS_PUBLIC_KEY,
      PushNotificationsController.prototype.getPublicConfig,
    );
    const subscribeRoles = Reflect.getMetadata(
      ROLES_KEY,
      PushNotificationsController.prototype.registerSubscription,
    );
    expect(reflectorPublic).toBe(true);
    expect(subscribeRoles).toEqual(["READER"]);
  });

  it("delivers bulk push with isolated retries, cleans up 404/410 expired devices, and updates lastUsedAt", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 2 });
    const deleteMany = vi.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      pushSubscription: {
        updateMany,
        deleteMany,
      },
    } as unknown as PrismaService;

    const delivery = new PushDeliveryService(prisma);

    let flakyCount = 0;
    const sendFn = vi.fn().mockImplementation(async (sub: { endpoint: string }) => {
      if (sub.endpoint.endsWith("/gone")) {
        const err = Object.assign(new Error("Gone"), { statusCode: 410 });
        throw err;
      }
      if (sub.endpoint.endsWith("/ratelimit")) {
        flakyCount += 1;
        if (flakyCount === 1) {
          throw Object.assign(new Error("Too Many Requests"), { statusCode: 429 });
        }
        return { statusCode: 201 };
      }
      if (sub.endpoint.endsWith("/down")) {
        throw new Error("ECONNRESET");
      }
      return { statusCode: 201 };
    });

    const summary = await delivery.sendToSubscriptions(
      [
        {
          id: "sub-ok",
          readerId: "r-1",
          endpoint: "https://push.example/ok",
          p256dh: "k1",
          auth: "a1",
        },
        {
          id: "sub-gone",
          readerId: "r-2",
          endpoint: "https://push.example/gone",
          p256dh: "k2",
          auth: "a2",
        },
        {
          id: "sub-retry",
          readerId: "r-3",
          endpoint: "https://push.example/ratelimit",
          p256dh: "k3",
          auth: "a3",
        },
        {
          id: "sub-down",
          readerId: "r-4",
          endpoint: "https://push.example/down",
          p256dh: "k4",
          auth: "a4",
        },
      ],
      {
        id: "art-9",
        title: "AI Chips Surge",
        body: "Read analysis on TrendingLines.",
        url: "/articles/technology/ai-chips",
        type: "ARTICLE_PUBLISHED",
      },
      {
        bypassConfigCheck: true,
        retryDelayMs: 0,
        concurrency: 2,
        sendFn: sendFn as never,
      },
    );

    expect(summary.targeted).toBe(4);
    expect(summary.sent).toBe(2); // sub-ok + sub-retry on retry
    expect(summary.deactivated).toBe(1); // sub-gone 410
    expect(summary.failed).toBe(1); // sub-down isolated cleanly

    expect(deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["sub-gone"] } },
    });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: { in: expect.arrayContaining(["sub-ok", "sub-retry"]) } },
      data: { lastUsedAt: expect.any(Date) },
    });
  });

  it("integrates with article publication, breaking news preferences, and push opt-out isolation", async () => {
    const sentPayloads: Array<{ endpoint: string; body: Record<string, unknown> }> = [];
    const sendFn = vi.fn().mockImplementation(async (sub, payloadStr) => {
      sentPayloads.push({
        endpoint: sub.endpoint,
        body: JSON.parse(payloadStr as string) as Record<string, unknown>,
      });
      return { statusCode: 201 };
    });

    // Reader 1: follows Technology, push enabled + breaking enabled
    // Reader 2: opted out of BREAKING_NEWS
    let reader1PushEnabled = true;

    const prismaMock = {
      outboxEvent: {
        findUnique: vi.fn().mockResolvedValue({
          id: "evt-push-1",
          eventType: "ARTICLE_PUBLISHED",
          aggregateId: "art-tech-1",
          status: "PENDING",
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      article: {
        findFirst: vi.fn().mockResolvedValue({
          id: "art-tech-1",
          title: "Quantum Breakthrough in Pune",
          slug: "quantum-breakthrough-pune",
          authorId: "editor-1",
          isBreaking: false,
          primaryCategoryId: "cat-tech",
          author: { id: "editor-1", name: "Sanika" },
          primaryCategory: { id: "cat-tech", name: "Technology", slug: "technology" },
          extraCategories: [],
        }),
      },
      categorySubscription: {
        findMany: vi.fn().mockResolvedValue([
          {
            userId: "reader-1",
            user: {
              id: "reader-1",
              email: "r1@example.com",
              name: "R1",
              status: "ACTIVE",
              deletedAt: null,
            },
          },
        ]),
      },
      creatorSubscription: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      notificationPreference: {
        findMany: vi.fn().mockImplementation(async ({ where }) => {
          const rows: Array<Record<string, unknown>> = [];
          if (!reader1PushEnabled && where.channel === "PUSH") {
            rows.push({
              userId: "reader-1",
              channel: "PUSH",
              notificationType: "ALL",
              enabled: false,
              frequency: "NONE",
            });
          }
          if (
            where.channel === "PUSH" &&
            Array.isArray(where.notificationType?.in) &&
            where.notificationType.in.includes("BREAKING_NEWS")
          ) {
            rows.push({
              userId: "reader-2",
              channel: "PUSH",
              notificationType: "BREAKING_NEWS",
              enabled: false,
              frequency: "NONE",
            });
          }
          return rows;
        }),
      },
      emailSuppression: { findMany: vi.fn().mockResolvedValue([]) },
      notification: {
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockResolvedValue({ id: "notif-inapp-1" }),
      },
      emailJob: {
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockResolvedValue({ id: "email-job-1" }),
      },
      pushSubscription: {
        findMany: vi.fn().mockImplementation(async ({ where }) => {
          const allSubs = [
            {
              id: "s-1",
              readerId: "reader-1",
              endpoint: "https://push.example/reader1",
              p256dh: "k1",
              auth: "a1",
            },
            {
              id: "s-2",
              readerId: "reader-2",
              endpoint: "https://push.example/reader2",
              p256dh: "k2",
              auth: "a2",
            },
          ];
          if (Array.isArray(where?.readerId?.in)) {
            return allSubs.filter((s) => where.readerId.in.includes(s.readerId));
          }
          return allSubs;
        }),
        updateMany: vi.fn().mockResolvedValue({}),
        deleteMany: vi.fn().mockResolvedValue({}),
      },
    } as unknown as PrismaService;

    const delivery = new PushDeliveryService(prismaMock);
    const pushService = new PushNotificationsService(prismaMock, delivery);

    // Override delivery method check for mocked unit test
    vi.spyOn(delivery, "sendToSubscriptions").mockImplementation(
      async (subs, payload) =>
        PushDeliveryService.prototype.sendToSubscriptions.call(
          delivery,
          subs,
          payload,
          { bypassConfigCheck: true, retryDelayMs: 0, sendFn: sendFn as never },
        ),
    );

    const notifService = new NotificationsService(prismaMock, pushService);
    const out = await notifService.processArticlePublishedEvent("evt-push-1");

    expect(out.notificationsCreated).toBe(1);
    expect(out.emailJobsCreated).toBe(1);

    // Allow fire-and-forget void promise to settle
    await new Promise((r) => setTimeout(r, 20));
    expect(sentPayloads).toHaveLength(1);
    expect(sentPayloads[0]!.endpoint).toBe("https://push.example/reader1");
    expect(sentPayloads[0]!.body.url).toBe(
      "/articles/technology/quantum-breakthrough-pune",
    );

    // Breaking news excludes reader-2 (breakingNewsEnabled: false) and reaches reader-1
    await pushService.dispatchBreakingNews(
      {
        id: "art-break-1",
        title: "RBI Cuts Repo Rate",
        slug: "rbi-cuts-repo-rate",
        authorId: "editor-1",
        primaryCategory: { slug: "business", name: "Business" },
      },
      { bypassConfigCheck: true, sendFn: sendFn as never },
    );
    expect(sentPayloads).toHaveLength(2);
    expect(sentPayloads[1]!.endpoint).toBe("https://push.example/reader1");
    expect(sentPayloads[1]!.body.type).toBe("BREAKING_NEWS");

    // Reader 1 disables push -> no push dispatched
    reader1PushEnabled = false;
    const disabledSummary = await pushService.sendToReaders(
      ["reader-1"],
      {
        id: "art-2",
        title: "Another Tech Story",
        body: "Body",
        url: "/articles/technology/another",
        type: "ARTICLE_PUBLISHED",
      },
      { bypassConfigCheck: true, sendFn: sendFn as never },
    );
    expect(disabledSummary.sent).toBe(0);
  });
});
