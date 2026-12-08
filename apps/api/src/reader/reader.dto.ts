import { z } from "zod";

export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  designation: z.string().trim().max(120).nullable().optional(),
  bio: z.string().trim().max(1000).nullable().optional(),
  profileImageUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (val) =>
        val.startsWith("https://") ||
        val.startsWith("/assets/") ||
        val.startsWith("/uploads/"),
      "Profile image must be an https:// URL or a validated local asset path.",
    )
    .nullable()
    .optional(),
});
export type UpdateProfileDto = z.infer<typeof UpdateProfileSchema>;

export const UpdateInterestsSchema = z.object({
  categoryIds: z.array(z.string().uuid()).max(20),
});
export type UpdateInterestsDto = z.infer<typeof UpdateInterestsSchema>;

export const CategorySubscriptionSchema = z.object({
  categoryId: z.string().uuid(),
});
export type CategorySubscriptionDto = z.infer<typeof CategorySubscriptionSchema>;

export const CreatorSubscriptionSchema = z.object({
  creatorId: z.string().uuid(),
});
export type CreatorSubscriptionDto = z.infer<typeof CreatorSubscriptionSchema>;

export const NotificationPreferenceSchema = z.object({
  channel: z.enum(["IN_APP", "EMAIL"]),
  notificationType: z.string().trim().min(2).max(60),
  enabled: z.boolean(),
  frequency: z.enum(["INSTANT", "DAILY_DIGEST", "WEEKLY_DIGEST", "NONE"]),
});
export type NotificationPreferenceDto = z.infer<
  typeof NotificationPreferenceSchema
>;

export const UploadAvatarSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),
  dataBase64: z.string().min(8).max(7_500_000),
});
export type UploadAvatarDto = z.infer<typeof UploadAvatarSchema>;

export const NewsletterSubscribeSchema = z.object({
  email: z.string().trim().email().max(255),
});
export type NewsletterSubscribeDto = z.infer<typeof NewsletterSubscribeSchema>;
