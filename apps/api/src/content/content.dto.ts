import { z } from "zod";

export const RecordArticleViewSchema = z.object({
  activeReadSecs: z.coerce.number().int().min(0).max(86_400).optional(),
  progressPct: z.coerce.number().int().min(0).max(100).optional(),
  completed: z.boolean().optional(),
});
export type RecordArticleViewDto = z.infer<typeof RecordArticleViewSchema>;

export const ReportArticleSchema = z.object({
  reason: z.string().trim().min(3).max(120),
  description: z.string().trim().max(1000).optional(),
});
export type ReportArticleDto = z.infer<typeof ReportArticleSchema>;
