/* TrendingLines Web Push Service Worker
 * Scope: /
 * Intentionally does not intercept fetch requests or cache Next.js / API responses.
 */

const DEFAULT_ICON = "/assets/brand/logo.png";

function resolveSafeSameOriginPath(rawUrl) {
  if (typeof rawUrl !== "string") return "/";
  const trimmed = rawUrl.trim();
  if (
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    !trimmed.startsWith("/\\")
  ) {
    return trimmed;
  }
  return "/";
}

function resolveSafeImage(rawImage) {
  if (typeof rawImage !== "string") return undefined;
  const trimmed = rawImage.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("/")) {
    return trimmed;
  }
  return undefined;
}

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    id: "trendinglines-alert",
    title: "TrendingLines",
    body: "A new update is available on TrendingLines.",
    url: "/",
    type: "ARTICLE_PUBLISHED",
    image: null,
    tag: "trendinglines-update",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        payload = {
          id: typeof parsed.id === "string" ? parsed.id : payload.id,
          title:
            typeof parsed.title === "string" && parsed.title.trim()
              ? parsed.title.trim().slice(0, 120)
              : payload.title,
          body:
            typeof parsed.body === "string" && parsed.body.trim()
              ? parsed.body.trim().slice(0, 240)
              : payload.body,
          url: resolveSafeSameOriginPath(parsed.url),
          type: typeof parsed.type === "string" ? parsed.type : payload.type,
          image: parsed.image ?? null,
          tag:
            typeof parsed.tag === "string" && parsed.tag.trim()
              ? parsed.tag.trim()
              : payload.tag,
        };
      }
    } catch {
      try {
        const text = event.data.text();
        if (text && text.trim()) {
          payload.body = text.trim().slice(0, 240);
        }
      } catch {
        // Use fallback notification payload
      }
    }
  }

  const options = {
    body: payload.body,
    icon: DEFAULT_ICON,
    badge: DEFAULT_ICON,
    image: resolveSafeImage(payload.image),
    tag: payload.tag,
    renotify: false,
    data: {
      id: payload.id,
      url: resolveSafeSameOriginPath(payload.url),
      type: payload.type,
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl =
    event.notification && event.notification.data
      ? event.notification.data.url
      : "/";
  const safePath = resolveSafeSameOriginPath(rawUrl);
  const destination = new URL(safePath, self.location.origin).toString();

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (
            client.url &&
            client.url.startsWith(self.location.origin) &&
            "focus" in client
          ) {
            if ("navigate" in client) {
              return client.navigate(destination).then((c) => (c ? c.focus() : client.focus()));
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(destination);
        }
        return undefined;
      })
      .catch(() => undefined),
  );
});

self.addEventListener("notificationclose", () => {
  // Handled cleanly without blocking browser lifecycle
});
