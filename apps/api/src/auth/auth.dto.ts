import { z } from "zod";

export const RegisterSchema = z.object({
  name: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(255),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters")
    .max(128),
});
export type RegisterDto = z.infer<typeof RegisterSchema>;

export const VerifyEmailSchema = z.object({
  token: z.string().min(16),
});
export type VerifyEmailDto = z.infer<typeof VerifyEmailSchema>;

export const LoginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
  mfaCode: z.string().trim().optional(),
});
export type LoginDto = z.infer<typeof LoginSchema>;

export const ForgotPasswordSchema = z.object({
  email: z.string().trim().email().max(255),
});
export type ForgotPasswordDto = z.infer<typeof ForgotPasswordSchema>;

export const ResetPasswordSchema = z.object({
  token: z.string().min(16),
  newPassword: z.string().min(10).max(128),
});
export type ResetPasswordDto = z.infer<typeof ResetPasswordSchema>;

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z
    .string()
    .min(12, "New password must be at least 12 characters")
    .max(128),
});
export type ChangePasswordDto = z.infer<typeof ChangePasswordSchema>;

export const MfaVerifySchema = z.object({
  code: z.string().trim().min(6).max(16),
});
export type MfaVerifyDto = z.infer<typeof MfaVerifySchema>;

export const ToggleEmailOtpMfaSchema = z.object({
  enabled: z.boolean(),
});
export type ToggleEmailOtpMfaDto = z.infer<typeof ToggleEmailOtpMfaSchema>;

export const AcceptAuditorInviteSchema = z.object({
  token: z.string().min(16),
  password: z.string().min(12).max(128),
  name: z.string().trim().min(2).max(150).optional(),
});
export type AcceptAuditorInviteDto = z.infer<typeof AcceptAuditorInviteSchema>;
