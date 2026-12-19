import {
  AD_PLACEMENT_SLOTS,
  ARTICLE_STATUSES,
  EDITOR_PERMISSIONS,
  MODERATION_CASE_STATUSES,
} from "@trendinglines/shared-types";
import { z } from "zod";

export const CreateEditorSchema = z
  .object({
    name: z.string().trim().min(2).max(150),
    email: z.string().trim().email().max(255),
    designation: z.string().trim().max(120).optional(),
    password: z
      .string()
      .min(12, "Password must be at least 12 characters")
      .max(128)
      .optional(),
    confirmPassword: z.string().optional(),
    requirePasswordChange: z.boolean().optional().default(false),
    categoryIds: z.array(z.string().uuid()).min(1),
    permissions: z.array(z.enum(EDITOR_PERMISSIONS)).min(1),
  })
  .refine(
    (d) => !d.password || !d.confirmPassword || d.password === d.confirmPassword,
    { message: "Passwords do not match.", path: ["confirmPassword"] },
  );
export type CreateEditorDto = z.infer<typeof CreateEditorSchema>;

export const UpdateEditorPermissionsSchema = z.object({
  categoryIds: z.array(z.string().uuid()).optional(),
  permissions: z.array(z.enum(EDITOR_PERMISSIONS)).min(1),
});
export type UpdateEditorPermissionsDto = z.infer<
  typeof UpdateEditorPermissionsSchema
>;

export const UpdateReaderStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
  reason: z.string().trim().min(3).max(500),
  expiresAt: z.string().datetime().optional(),
});
export type UpdateReaderStatusDto = z.infer<typeof UpdateReaderStatusSchema>;

export const BanReaderSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});
export type BanReaderDto = z.infer<typeof BanReaderSchema>;

export const AdminUpdateArticleSchema = z.object({
  title: z.string().trim().min(4).max(300).optional(),
  status: z.enum(ARTICLE_STATUSES).optional(),
  isBreaking: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isPinned: z.boolean().optional(),
  authorId: z.string().uuid().optional(),
  primaryCategoryId: z.string().uuid().optional(),
});
export type AdminUpdateArticleDto = z.infer<typeof AdminUpdateArticleSchema>;

export const CategoryUpsertSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  displayOrder: z.coerce.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
  seoTitle: z.string().trim().max(255).nullable().optional(),
  metaDescription: z.string().trim().max(500).nullable().optional(),
});
export type CategoryUpsertDto = z.infer<typeof CategoryUpsertSchema>;

export const CreateTagSchema = z.object({
  name: z.string().trim().min(2).max(80),
});
export type CreateTagDto = z.infer<typeof CreateTagSchema>;

export const ResolveModerationCaseSchema = z.object({
  status: z.enum(MODERATION_CASE_STATUSES),
  resolution: z.string().trim().max(2000).optional(),
  notes: z.string().trim().max(1000).optional(),
  enforcementAction: z
    .enum([
      "NONE",
      "HIDE_COMMENT",
      "REMOVE_COMMENT",
      "SUSPEND_READER_14D",
      "BAN_READER",
    ])
    .optional(),
});
export type ResolveModerationCaseDto = z.infer<
  typeof ResolveModerationCaseSchema
>;

export const ResolveCommentReportSchema = z.object({
  action: z.enum(["HIDE_COMMENT", "REMOVE_COMMENT", "DISMISS"]),
  notes: z.string().trim().max(1000).optional(),
});
export type ResolveCommentReportDto = z.infer<
  typeof ResolveCommentReportSchema
>;

export const ResolveArticleReportSchema = z.object({
  action: z.enum(["UNPUBLISH_ARTICLE", "MARK_REVIEWED", "DISMISS"]),
  notes: z.string().trim().max(1000).optional(),
});
export type ResolveArticleReportDto = z.infer<
  typeof ResolveArticleReportSchema
>;

export const CreateAdvertisementSchema = z.object({
  advertiserName: z.string().trim().min(2).max(150),
  advertiserEmail: z.string().trim().email().max(255).optional(),
  campaignName: z.string().trim().min(2).max(150),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  title: z.string().trim().min(2).max(180),
  creativeUrl: z.string().trim().max(500),
  destinationUrl: z.string().trim().url().max(500),
  placement: z.enum(AD_PLACEMENT_SLOTS),
  priority: z.coerce.number().int().min(0).max(100).default(10),
  isActive: z.boolean().default(true),
});
export type CreateAdvertisementDto = z.infer<
  typeof CreateAdvertisementSchema
>;

export const UpdateAdvertisementSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  creativeUrl: z.string().trim().max(500).optional(),
  destinationUrl: z.string().trim().url().max(500).optional(),
  placement: z.enum(AD_PLACEMENT_SLOTS).optional(),
  priority: z.coerce.number().int().min(0).max(100).optional(),
  isActive: z.boolean().optional(),
});
export type UpdateAdvertisementDto = z.infer<
  typeof UpdateAdvertisementSchema
>;

export const UpdateSettingsSchema = z.object({
  settings: z.record(z.string().min(1).max(100), z.unknown()),
});
export type UpdateSettingsDto = z.infer<typeof UpdateSettingsSchema>;
