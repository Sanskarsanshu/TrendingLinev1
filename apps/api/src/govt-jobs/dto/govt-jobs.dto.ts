import { z } from "zod";
import {
  GOVT_NOTICE_TYPES,
  GOVT_PUBLICATION_STATUSES,
  GOVT_SOURCE_TYPES,
  GOVT_VERIFICATION_STATUSES,
} from "@trendinglines/shared-types";

export const CreateGovtNoticeSchema = z.object({
  title: z.string().trim().min(5).max(340),
  type: z.enum(GOVT_NOTICE_TYPES).default("JOB_NOTIFICATION"),
  department: z.string().trim().min(2).max(100),
  organization: z.string().trim().min(2).max(200),
  advertisementNumber: z.string().trim().max(120).optional().nullable(),
  state: z.string().trim().max(80).optional().nullable(),
  employmentType: z.string().trim().max(80).optional().nullable(),
  qualification: z.string().trim().max(200).optional().nullable(),
  vacanciesCount: z.number().int().min(0).max(10_000_000).optional().nullable(),
  vacanciesText: z.string().trim().max(200).optional().nullable(),
  ageLimitMin: z.number().int().min(14).max(75).optional().nullable(),
  ageLimitMax: z.number().int().min(14).max(80).optional().nullable(),
  ageRelaxation: z.string().trim().max(1000).optional().nullable(),
  applicationFee: z.string().trim().max(1000).optional().nullable(),
  selectionProcess: z.string().trim().max(2000).optional().nullable(),
  examPattern: z.string().trim().max(4000).optional().nullable(),
  applicationStartDate: z.string().datetime().optional().nullable(),
  lastDate: z.string().datetime().optional().nullable(),
  examDate: z.string().datetime().optional().nullable(),
  resultDate: z.string().datetime().optional().nullable(),
  officialUrl: z.string().trim().url().optional().nullable(),
  applyUrl: z.string().trim().url().optional().nullable(),
  syllabusUrl: z.string().trim().url().optional().nullable(),
  admitCardUrl: z.string().trim().url().optional().nullable(),
  resultUrl: z.string().trim().url().optional().nullable(),
  answerKeyUrl: z.string().trim().url().optional().nullable(),
  notificationPdfUrl: z.string().trim().url().optional().nullable(),
  summary: z.string().trim().max(4000).optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(60)).max(15).optional(),
  verificationStatus: z.enum(GOVT_VERIFICATION_STATUSES).optional(),
  status: z.enum(GOVT_PUBLICATION_STATUSES).optional(),
  isPinned: z.boolean().optional(),
  changeSummary: z.string().trim().max(300).optional(),
});
export type CreateGovtNoticeDto = z.infer<typeof CreateGovtNoticeSchema>;

export const UpdateGovtNoticeSchema = CreateGovtNoticeSchema.partial();
export type UpdateGovtNoticeDto = z.infer<typeof UpdateGovtNoticeSchema>;

export const VerifyGovtNoticeSchema = z.object({
  verificationStatus: z
    .enum(["OFFICIALLY_VERIFIED", "CORRECTED", "WITHDRAWN", "PENDING_VERIFICATION"])
    .default("OFFICIALLY_VERIFIED"),
  officialUrl: z.string().trim().url().optional(),
  notificationPdfUrl: z.string().trim().url().optional(),
  vacanciesCount: z.number().int().min(0).optional().nullable(),
  lastDate: z.string().datetime().optional().nullable(),
  notes: z.string().trim().max(400).optional(),
});
export type VerifyGovtNoticeDto = z.infer<typeof VerifyGovtNoticeSchema>;

export const RejectGovtNoticeSchema = z.object({
  reason: z.string().trim().min(3).max(400),
});
export type RejectGovtNoticeDto = z.infer<typeof RejectGovtNoticeSchema>;

export const CreateGovtSourceSchema = z.object({
  key: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(160),
  sourceType: z.enum(GOVT_SOURCE_TYPES),
  extractionMethod: z.enum(["RSS", "HTML", "JSON", "PDF", "SITEMAP"]).default("RSS"),
  baseUrl: z.string().trim().url(),
  feedUrl: z.string().trim().url(),
  allowedDomains: z.array(z.string().trim().min(3)).min(1),
  defaultDepartment: z.string().trim().max(80).optional().nullable(),
  defaultState: z.string().trim().max(80).optional().nullable(),
  pollingIntervalMinutes: z.number().int().min(5).max(1440).default(30),
  rateLimitPerMinute: z.number().int().min(1).max(60).default(6),
  isActive: z.boolean().default(true),
  isOfficialAuthority: z.boolean().default(false),
});
export type CreateGovtSourceDto = z.infer<typeof CreateGovtSourceSchema>;

export const UpdateGovtSourceSchema = CreateGovtSourceSchema.partial();
export type UpdateGovtSourceDto = z.infer<typeof UpdateGovtSourceSchema>;

export const GovtSubscriptionSchema = z.object({
  scopeType: z.enum(["ALL", "DEPARTMENT", "STATE", "NOTICE"]),
  scopeValue: z.string().trim().min(1).max(160),
  subscribed: z.boolean().default(true),
});
export type GovtSubscriptionDto = z.infer<typeof GovtSubscriptionSchema>;
