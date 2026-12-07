import { z } from "zod";

export const CreateCommentSchema = z.object({
  content: z.string().trim().min(1).max(2000),
});
export type CreateCommentDto = z.infer<typeof CreateCommentSchema>;

export const UpdateCommentSchema = z.object({
  content: z.string().trim().min(1).max(2000),
});
export type UpdateCommentDto = z.infer<typeof UpdateCommentSchema>;

export const ReportCommentSchema = z.object({
  reason: z.string().trim().min(3).max(120),
  details: z.string().trim().max(1000).optional(),
});
export type ReportCommentDto = z.infer<typeof ReportCommentSchema>;
