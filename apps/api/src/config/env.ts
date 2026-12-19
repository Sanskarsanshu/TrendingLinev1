import { createHash } from "node:crypto";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_URL: z.string().url().default("http://localhost:3000"),
  API_URL: z.string().url().default("http://localhost:4000"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DATABASE_URL_UNPOOLED: z.string().optional().default(""),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  JWT_ACCESS_TTL: z.string().default("10m"),
  JWT_ISSUER: z.string().default("https://api.trendinglines.local"),
  JWT_AUDIENCE: z.string().default("trendinglines-api"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
  MFA_ENCRYPTION_KEY: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(""),
  GOOGLE_CALLBACK_URL: z
    .string()
    .optional()
    .default("http://localhost:4000/api/v1/auth/google/callback"),
  RESEND_WEBHOOK_SECRET: z.string().optional().default(""),
  EMAIL_UNSUBSCRIBE_SECRET: z.string().optional().default(""),
  RESEND_API_KEY: z.string().optional().default(""),
  RESEND_FROM_EMAIL: z.string().optional().default(""),
  EMAIL_FROM: z
    .string()
    .optional()
    .default("TrendingLines <noreply@trendinglines.local>"),
  VAPID_PUBLIC_KEY: z.string().optional().default(""),
  VAPID_PRIVATE_KEY: z.string().optional().default(""),
  VAPID_SUBJECT: z
    .string()
    .optional()
    .default("mailto:admin@trendinglines.local"),
  ENABLE_BACKGROUND_WORKERS: z.coerce.boolean().optional().default(true),
  UPLOAD_DIR: z.string().optional().default("uploads"),
});

export type AppEnv = z.infer<typeof envSchema> & {
  mfaKeyBuffer: Buffer;
};

let cachedEnv: AppEnv | null = null;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  if (cachedEnv && source === process.env) {
    return cachedEnv;
  }

  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }

  const rawKey = parsed.data.MFA_ENCRYPTION_KEY?.trim();
  if (parsed.data.NODE_ENV === "production" && (!rawKey || rawKey.length < 32)) {
    throw new Error(
      "MFA_ENCRYPTION_KEY must be set (>= 32 chars) in production",
    );
  }

  const vapidPub = parsed.data.VAPID_PUBLIC_KEY.trim();
  const vapidPriv = parsed.data.VAPID_PRIVATE_KEY.trim();
  const vapidSub = parsed.data.VAPID_SUBJECT.trim();
  if ((vapidPub && !vapidPriv) || (!vapidPub && vapidPriv)) {
    throw new Error(
      "Both VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY must be configured together",
    );
  }
  if (
    vapidPub &&
    vapidPriv &&
    !vapidSub.startsWith("mailto:") &&
    !vapidSub.startsWith("https://")
  ) {
    throw new Error(
      "VAPID_SUBJECT must start with mailto: or https:// when VAPID keys are configured",
    );
  }

  const mfaKeyBuffer = createHash("sha256")
    .update(rawKey && rawKey.length > 0 ? rawKey : parsed.data.JWT_ACCESS_SECRET)
    .digest();

  const resolved: AppEnv = {
    ...parsed.data,
    mfaKeyBuffer,
  };

  if (source === process.env) {
    cachedEnv = resolved;
  }
  return resolved;
}

export function resetEnvCacheForTesting(): void {
  cachedEnv = null;
}
