import { ARTICLE_STATUSES, MODERATION_SEVERITIES } from "@trendinglines/shared-types";
import { z } from "zod";

export const CreateArticleSchema = z.object({
  title: z.string().trim().min(4).max(300),
  subtitle: z.string().trim().max(500).nullable().optional(),
  excerpt: z.string().trim().max(800).nullable().optional(),
  contentJson: z.unknown(),
  primaryCategoryId: z.string().uuid(),
  extraCategoryIds: z.array(z.string().uuid()).max(5).optional(),
  featuredImageId: z.string().uuid().nullable().optional(),
  tagNames: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
  isBreaking: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  seoTitle: z.string().trim().max(255).nullable().optional(),
  metaDescription: z.string().trim().max(500).nullable().optional(),
  canonicalUrl: z.string().trim().url().nullable().optional(),
  focusKeyword: z.string().trim().max(120).nullable().optional(),
});
export type CreateArticleDto = z.infer<typeof CreateArticleSchema>;

export const UpdateArticleSchema = CreateArticleSchema.partial().extend({
  changeSummary: z.string().trim().max(300).optional(),
  status: z.enum(ARTICLE_STATUSES).optional(),
});
export type UpdateArticleDto = z.infer<typeof UpdateArticleSchema>;

export const ScheduleArticleSchema = z.object({
  scheduledAt: z.string().datetime(),
});
export type ScheduleArticleDto = z.infer<typeof ScheduleArticleSchema>;

export const RegisterMediaAssetSchema = z
  .object({
    filename: z.string().trim().min(1).max(200),
    mimeType: z.enum([
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "video/mp4",
      "video/webm",
      "video/quicktime",
    ]),
    sizeBytes: z.coerce.number().int().min(1).max(50 * 1024 * 1024),
    width: z.coerce.number().int().min(1).max(10_000).optional(),
    height: z.coerce.number().int().min(1).max(10_000).optional(),
    altText: z.string().trim().max(300).optional(),
    caption: z.string().trim().max(500).optional(),
    publicUrl: z
      .string()
      .trim()
      .max(500)
      .refine(
        (val) =>
          val.startsWith("https://") ||
          val.startsWith("/assets/") ||
          val.startsWith("/uploads/"),
        "Media publicUrl must be an https:// URL or local asset path.",
      ),
  })
  .superRefine((val, ctx) => {
    if (val.mimeType.startsWith("image/") && val.sizeBytes > 5 * 1024 * 1024) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sizeBytes"],
        message: "Images cannot exceed 5 MB.",
      });
    }
  });
export type RegisterMediaAssetDto = z.infer<typeof RegisterMediaAssetSchema>;

export const UploadMediaFileSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),
  dataBase64: z.string().min(8).max(7_500_000),
  altText: z.string().trim().max(300).optional(),
  caption: z.string().trim().max(500).optional(),
});
export type UploadMediaFileDto = z.infer<typeof UploadMediaFileSchema>;

export const ModerateCommentSchema = z.object({
  status: z.enum(["VISIBLE", "HIDDEN", "REMOVED"]),
  reason: z.string().trim().min(3).max(500),
});
export type ModerateCommentDto = z.infer<typeof ModerateCommentSchema>;

export const EditorReplyCommentSchema = z.object({
  content: z.string().trim().min(1).max(2000),
});
export type EditorReplyCommentDto = z.infer<typeof EditorReplyCommentSchema>;

export const CreateModerationCaseSchema = z.object({
  reportedUserId: z.string().uuid(),
  articleId: z.string().uuid().optional(),
  commentId: z.string().uuid().optional(),
  reason: z.string().trim().min(3).max(120),
  severity: z.enum(MODERATION_SEVERITIES).default("MEDIUM"),
  description: z.string().trim().min(5).max(2000),
  evidenceSummary: z.string().trim().max(500).optional(),
  evidenceSnapshot: z.record(z.unknown()).optional(),
});
export type CreateModerationCaseDto = z.infer<typeof CreateModerationCaseSchema>;
