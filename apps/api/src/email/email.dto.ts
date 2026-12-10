import { z } from "zod";

export const SendTestEmailSchema = z.object({
  to: z.string().trim().email("Provide a valid recipient email address."),
  subject: z
    .string()
    .trim()
    .min(1, "Subject is required.")
    .max(200, "Subject must be 200 characters or fewer.")
    .default("Email Integration Test"),
  message: z
    .string()
    .trim()
    .min(1, "Message body is required.")
    .max(5000, "Message must be 5000 characters or fewer."),
});

export type SendTestEmailDto = z.infer<typeof SendTestEmailSchema>;
