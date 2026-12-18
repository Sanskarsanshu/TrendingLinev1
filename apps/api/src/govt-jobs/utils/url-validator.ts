import dns from "node:dns/promises";
import net from "node:net";
import { isHostInAllowlist } from "./official-domain-validator";

export const DEFAULT_FETCH_TIMEOUT_MS = 9_000;
export const MAX_FETCH_BYTES = 2 * 1024 * 1024;
export const MAX_SAFE_REDIRECTS = 3;

export function isPrivateOrReservedIp(ip: string): boolean {
  if (!net.isIP(ip)) return true;

  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map((n) => Number(n));
    const [a = 0, b = 0] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }

  const normalized = ip.toLowerCase();
  if (
    normalized === "::" ||
    normalized === "::1" ||
    normalized.startsWith("fe80:") ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd")
  ) {
    return true;
  }
  if (normalized.startsWith("::ffff:")) {
    const mapped = normalized.slice(7);
    if (net.isIPv4(mapped)) {
      return isPrivateOrReservedIp(mapped);
    }
  }
  return false;
}

export async function validateSafePublicUrl(
  rawUrl: string,
  allowedDomains?: string[],
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error(`Invalid URL: ${rawUrl}`);
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Disallowed protocol: ${parsed.protocol}`);
  }

  if (parsed.username || parsed.password) {
    throw new Error("Embedded URL credentials are not permitted.");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error(`Localhost/internal host rejected: ${host}`);
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error(`Private/reserved IP rejected: ${host}`);
    }
  }

  if (allowedDomains && allowedDomains.length > 0) {
    if (!isHostInAllowlist(parsed.toString(), allowedDomains)) {
      throw new Error(`Host ${host} is outside configured allowedDomains.`);
    }
  }

  if (!net.isIP(host) && process.env.NODE_ENV !== "test") {
    const resolved = await dns.lookup(host, { all: true });
    if (resolved.length === 0) {
      throw new Error(`DNS resolution returned no addresses for ${host}`);
    }
    for (const entry of resolved) {
      if (isPrivateOrReservedIp(entry.address)) {
        throw new Error(
          `Resolved private/reserved IP (${entry.address}) rejected for ${host}`,
        );
      }
    }
  }

  return parsed;
}

export async function safeFetchText(
  rawUrl: string,
  options: {
    allowedDomains?: string[];
    timeoutMs?: number;
    maxBytes?: number;
    userAgent?: string;
  } = {},
): Promise<{ finalUrl: string; contentType: string; body: string }> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? MAX_FETCH_BYTES;
  let currentUrl = rawUrl;

  for (let hop = 0; hop <= MAX_SAFE_REDIRECTS; hop++) {
    const validated = await validateSafePublicUrl(
      currentUrl,
      hop === 0 ? options.allowedDomains : undefined,
    );

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: globalThis.Response;
    try {
      response = await fetch(validated.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent":
            options.userAgent ??
            "TrendingLinesGovtJobsBot/1.0 (+https://trendinglines.local)",
          Accept:
            "application/rss+xml, application/xml, text/xml, text/html, application/json;q=0.9, */*;q=0.8",
        },
      });
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        throw new Error(`Redirect (${response.status}) missing Location header.`);
      }
      currentUrl = new URL(location, validated).toString();
      continue;
    }

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} from ${validated.hostname}`);
    }

    const contentLengthHeader = response.headers.get("content-length");
    if (contentLengthHeader && Number(contentLengthHeader) > maxBytes) {
      throw new Error(
        `Response size (${contentLengthHeader} bytes) exceeds cap (${maxBytes}).`,
      );
    }

    const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength > maxBytes) {
      throw new Error(
        `Downloaded payload (${buffer.byteLength} bytes) exceeds limit (${maxBytes}).`,
      );
    }

    return {
      finalUrl: validated.toString(),
      contentType,
      body: buffer.toString("utf8"),
    };
  }

  throw new Error(`Exceeded max redirects (${MAX_SAFE_REDIRECTS}) for ${rawUrl}`);
}

export function stripUnsafeHtml(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}
