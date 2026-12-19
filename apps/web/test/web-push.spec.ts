import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getNotificationPermission,
  isWebPushSupported,
  subscribeBrowserToPush,
  unsubscribeBrowserFromPush,
  urlBase64ToUint8Array,
} from "../src/lib/web-push";

describe("Frontend Web Push Client & Service Worker", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllGlobals();
  });

  it("detects browser push support and converts URL-safe VAPID base64 key to 65-byte Uint8Array", () => {
    expect(isWebPushSupported()).toBe(false);
    expect(getNotificationPermission()).toBe("unsupported");

    const sampleKey =
      "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U";
    const bytes = urlBase64ToUint8Array(sampleKey);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBe(65);
    expect(bytes[0]).toBe(0x04);
  });

  it("handles permission denial cleanly without subscribing", async () => {
    const notifMock = {
      permission: "default" as const,
      requestPermission: vi.fn().mockResolvedValue("denied"),
    };
    vi.stubGlobal("window", { PushManager: class {}, Notification: notifMock });
    vi.stubGlobal("navigator", {
      serviceWorker: {},
      userAgent: "Mozilla/5.0 Chrome/131.0",
    });
    vi.stubGlobal("Notification", notifMock);

    expect(isWebPushSupported()).toBe(true);
    const result = await subscribeBrowserToPush();
    expect(result.subscribed).toBe(false);
    expect(result.permission).toBe("denied");
    expect(result.error).toContain("blocked in browser settings");
  });

  it("registers service worker, fetches VAPID config, subscribes, sends to API, and unsubscribes", async () => {
    const mockUnsub = vi.fn().mockResolvedValue(true);
    const mockSub = {
      endpoint: "https://fcm.googleapis.com/fcm/send/front-test-1",
      expirationTime: null,
      toJSON: () => ({
        endpoint: "https://fcm.googleapis.com/fcm/send/front-test-1",
        expirationTime: null,
        keys: {
          p256dh:
            "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
          auth: "tBHItJI5svbpez7KI4CCXg",
        },
      }),
      unsubscribe: mockUnsub,
    };

    const pushSubscribe = vi.fn().mockResolvedValue(mockSub);
    let currentSub: typeof mockSub | null = null;
    const swRegistration = {
      active: { scriptURL: "http://localhost:3000/sw.js" },
      pushManager: {
        getSubscription: vi.fn().mockImplementation(async () => currentSub),
        subscribe: vi.fn().mockImplementation(async (opts) => {
          currentSub = mockSub;
          return pushSubscribe(opts);
        }),
      },
    };

    const notifGranted = {
      permission: "granted" as const,
      requestPermission: vi.fn().mockResolvedValue("granted"),
    };
    vi.stubGlobal("window", {
      PushManager: class {},
      Notification: notifGranted,
      location: { origin: "http://localhost:3000" },
    });
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/131.0",
      serviceWorker: {
        getRegistration: vi.fn().mockResolvedValue(swRegistration),
        register: vi.fn().mockResolvedValue(swRegistration),
        ready: Promise.resolve(swRegistration),
      },
    });
    vi.stubGlobal("Notification", notifGranted);

    const apiCalls: Array<{ url: string; method: string; body?: string }> = [];
    globalThis.fetch = vi.fn().mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      apiCalls.push({ url, method, body: init?.body ? String(init.body) : undefined });

      if (url.endsWith("/push/config")) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              enabled: true,
              publicKey:
                "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.endsWith("/push/subscribe")) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              subscribed: true,
              device: {
                id: "dev-1",
                deviceLabel: "Chrome on Windows",
                isActive: true,
                lastUsedAt: null,
                createdAt: "2026-12-19T00:00:00Z",
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.endsWith("/push/unsubscribe")) {
        return new Response(
          JSON.stringify({ success: true, data: { unsubscribed: true } }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("{}", { status: 404 });
    });

    const res = await subscribeBrowserToPush();
    expect(res.subscribed).toBe(true);
    expect(res.device?.deviceLabel).toBe("Chrome on Windows");
    expect(pushSubscribe).toHaveBeenCalledWith(
      expect.objectContaining({
        userVisibleOnly: true,
        applicationServerKey: expect.any(Uint8Array),
      }),
    );

    const subCall = apiCalls.find((c) => c.url.endsWith("/push/subscribe"));
    expect(subCall?.method).toBe("POST");
    expect(subCall?.body).toContain("fcm.googleapis.com");

    const unsub = await unsubscribeBrowserFromPush();
    expect(unsub.unsubscribed).toBe(true);
    expect(mockUnsub).toHaveBeenCalledTimes(1);
    expect(apiCalls.some((c) => c.url.endsWith("/push/unsubscribe") && c.method === "DELETE")).toBe(
      true,
    );
  });

  it("verifies public/sw.js handles push display and safe same-origin notification clicks", async () => {
    const swCode = readFileSync(
      path.resolve(__dirname, "../public/sw.js"),
      "utf8",
    );

    const listeners = new Map<string, (ev: unknown) => void>();
    const showNotification = vi.fn().mockResolvedValue(undefined);
    const openWindow = vi.fn().mockResolvedValue(undefined);

    const sandbox = {
      URL,
      self: {
        location: { origin: "https://trendinglines.com" },
        skipWaiting: vi.fn().mockResolvedValue(undefined),
        clients: {
          claim: vi.fn().mockResolvedValue(undefined),
          matchAll: vi.fn().mockResolvedValue([]),
          openWindow,
        },
        registration: { showNotification },
        addEventListener: (event: string, fn: (ev: unknown) => void) => {
          listeners.set(event, fn);
        },
      },
    };
    vm.runInNewContext(swCode, sandbox);

    expect(listeners.has("push")).toBe(true);
    expect(listeners.has("notificationclick")).toBe(true);
    expect(listeners.has("notificationclose")).toBe(true);

    let waitPromise: Promise<unknown> = Promise.resolve();
    listeners.get("push")!({
      data: {
        json: () => ({
          id: "art-5",
          title: "Breaking News · TrendingLines",
          body: "Major policy shift announced",
          url: "/articles/politics/major-policy-shift",
          type: "BREAKING_NEWS",
        }),
      },
      waitUntil: (p: Promise<unknown>) => {
        waitPromise = p;
      },
    });
    await waitPromise;

    expect(showNotification).toHaveBeenCalledWith(
      "Breaking News · TrendingLines",
      expect.objectContaining({
        body: "Major policy shift announced",
        icon: "/assets/brand/logo.png",
        data: expect.objectContaining({
          url: "/articles/politics/major-policy-shift",
        }),
      }),
    );

    // Click with safe path opens same-origin article
    const close = vi.fn();
    listeners.get("notificationclick")!({
      notification: {
        close,
        data: { url: "/articles/politics/major-policy-shift" },
      },
      waitUntil: (p: Promise<unknown>) => {
        waitPromise = p;
      },
    });
    await waitPromise;
    expect(close).toHaveBeenCalledTimes(1);
    expect(openWindow).toHaveBeenCalledWith(
      "https://trendinglines.com/articles/politics/major-policy-shift",
    );

    // External URL in click data must sanitize to "/"
    listeners.get("notificationclick")!({
      notification: {
        close,
        data: { url: "https://evil.example/redirect" },
      },
      waitUntil: (p: Promise<unknown>) => {
        waitPromise = p;
      },
    });
    await waitPromise;
    expect(openWindow).toHaveBeenLastCalledWith("https://trendinglines.com/");
  });
});
