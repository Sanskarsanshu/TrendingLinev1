import { AUDITOR_PERMISSIONS } from "@trendinglines/shared-types";
import { z } from "zod";

export const CreateAuditorSchema = z.object({
  name: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(255),
  designation: z.string().trim().max(120).optional(),
  categoryIds: z.array(z.string().uuid()).min(1),
  permissions: z.array(z.enum(AUDITOR_PERMISSIONS)).min(1),
});
export type CreateAuditorDto = z.infer<typeof CreateAuditorSchema>;

export const UpdateAuditorPermissionsSchema = z.object({
  categoryIds: z.array(z.string().uuid()).optional(),
  permissions: z.array(z.enum(AUDITOR_PERMISSIONS)).min(1),
});
export type UpdateAuditorPermissionsDto = z.infer<
  typeof UpdateAuditorPermissionsSchema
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
