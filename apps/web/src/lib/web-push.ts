import { apiClient, type PushSubscriptionDeviceView } from "@/lib/api-client";

export type BrowserPermissionState =
  | "granted"
  | "denied"
  | "default"
  | "unsupported";

export function isWebPushSupported(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function getNotificationPermission(): BrowserPermissionState {
  if (!isWebPushSupported()) return "unsupported";
  return Notification.permission;
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function detectClientDeviceLabel(): string {
  if (typeof navigator === "undefined") return "Web Browser";
  const ua = navigator.userAgent || "";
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

export async function registerPushServiceWorker(): Promise<ServiceWorkerRegistration> {
  if (!isWebPushSupported()) {
    throw new Error("Push notifications are not supported in this browser.");
  }
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing && existing.active?.scriptURL.endsWith("/sw.js")) {
    return existing;
  }
  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  return reg;
}

export async function getCurrentBrowserSubscription(): Promise<PushSubscription | null> {
  if (!isWebPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration("/");
    if (!reg) return null;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export interface SubscribeBrowserPushResult {
  subscribed: boolean;
  permission: BrowserPermissionState;
  device?: PushSubscriptionDeviceView;
  error?: string;
}

export async function subscribeBrowserToPush(): Promise<SubscribeBrowserPushResult> {
  if (!isWebPushSupported()) {
    return {
      subscribed: false,
      permission: "unsupported",
      error: "This browser does not support Web Push notifications.",
    };
  }

  let permission = Notification.permission;
  if (permission === "default") {
    permission = await Notification.requestPermission();
  }

  if (permission === "denied") {
    return {
      subscribed: false,
      permission: "denied",
      error:
        "Notifications are blocked in browser settings. Allow notifications for this site to subscribe.",
    };
  }

  if (permission !== "granted") {
    return {
      subscribed: false,
      permission,
      error: "Notification permission was dismissed.",
    };
  }

  const config = await apiClient.push.config().catch(() => ({
    enabled: Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY),
    publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null,
  }));

  const vapidPublicKey =
    config.publicKey || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null;

  if (!config.enabled || !vapidPublicKey) {
    return {
      subscribed: false,
      permission,
      error:
        "Push notification keys are not configured on the server yet.",
    };
  }

  const registration = await registerPushServiceWorker();
  let subscription = await registration.pushManager.getSubscription();

  // Renew if missing or expired
  if (
    subscription &&
    subscription.expirationTime &&
    subscription.expirationTime <= Date.now()
  ) {
    await subscription.unsubscribe().catch(() => false);
    subscription = null;
  }

  if (!subscription) {
    const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey as unknown as BufferSource,
    });
  }

  const serialized = subscription.toJSON();
  const p256dh = serialized.keys?.p256dh;
  const auth = serialized.keys?.auth;

  if (!serialized.endpoint || !p256dh || !auth) {
    throw new Error("Browser returned an incomplete push subscription.");
  }

  const registered = await apiClient.push.subscribe({
    subscription: {
      endpoint: serialized.endpoint,
      expirationTime: serialized.expirationTime ?? null,
      keys: { p256dh, auth },
    },
    deviceLabel: detectClientDeviceLabel(),
  });

  return {
    subscribed: registered.subscribed,
    permission: "granted",
    device: registered.device,
  };
}

export async function unsubscribeBrowserFromPush(): Promise<{
  unsubscribed: boolean;
}> {
  const current = await getCurrentBrowserSubscription();
  if (!current) {
    return { unsubscribed: false };
  }

  try {
    await apiClient.push.unsubscribe(current.endpoint);
  } finally {
    await current.unsubscribe().catch(() => false);
  }

  return { unsubscribed: true };
}
