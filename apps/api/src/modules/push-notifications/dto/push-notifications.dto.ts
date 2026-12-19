import { z } from "zod";

export const RegisterPushSubscriptionSchema = z.object({
  subscription: z.object({
    endpoint: z
      .string()
      .trim()
      .url()
      .max(2000)
      .refine(
        (u) =>
          u.startsWith("https://") ||
          u.startsWith("http://localhost") ||
          u.startsWith("http://127.0.0.1"),
        "Push endpoint must use HTTPS.",
      ),
    expirationTime: z.number().finite().nullable().optional(),
    keys: z.object({
      p256dh: z.string().trim().min(16).max(512),
      auth: z.string().trim().min(8).max(256),
    }),
  }),
  deviceLabel: z.string().trim().min(1).max(120).optional(),
});
export type RegisterPushSubscriptionDto = z.infer<
  typeof RegisterPushSubscriptionSchema
>;

export const UnsubscribePushSchema = z.object({
  endpoint: z.string().trim().url().max(2000),
});
export type UnsubscribePushDto = z.infer<typeof UnsubscribePushSchema>;

export const UpdatePushPreferencesSchema = z
  .object({
    pushEnabled: z.boolean().optional(),
    emailEnabled: z.boolean().optional(),
    inAppEnabled: z.boolean().optional(),
    breakingNewsEnabled: z.boolean().optional(),
    articlePublishedEnabled: z.boolean().optional(),
    categoryUpdatesEnabled: z.boolean().optional(),
    weeklyDigestEnabled: z.boolean().optional(),
  })
  .refine(
    (obj) => Object.values(obj).some((v) => typeof v === "boolean"),
    "At least one notification preference toggle must be supplied.",
  );
export type UpdatePushPreferencesDto = z.infer<
  typeof UpdatePushPreferencesSchema
>;
