import type { NextFunction, Request, Response } from "express";

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  keyPrefix?: string;
}

export function createRateLimiter(options: RateLimitOptions) {
  const hits = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const key = `${options.keyPrefix ?? "global"}:${ip}`;

    const recent = (hits.get(key) ?? []).filter((ts) => ts > cutoff);
    if (recent.length >= options.max) {
      const oldest = recent[0] ?? now;
      const retryAfterSec = Math.max(
        1,
        Math.ceil((oldest + options.windowMs - now) / 1000),
      );
      res.setHeader("Retry-After", String(retryAfterSec));
      res.status(429).json({
        success: false,
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "Too many requests. Please try again shortly.",
        },
      });
      return;
    }

    recent.push(now);
    hits.set(key, recent);
    next();
  };
}
