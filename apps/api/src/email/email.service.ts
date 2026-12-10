import {
  BadRequestException,
  Injectable,
  Logger,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { Resend } from "resend";
import { z } from "zod";
import { loadEnv, type AppEnv } from "../config/env";
import {
  buildAccountNotificationEmail,
  buildArticlePublishedEmail,
  buildEmailOtpEmail,
  buildEmailVerificationEmail,
  buildGeneralTransactionalEmail,
  buildPasswordResetEmail,
  buildWelcomeEmail,
} from "./email.templates";

const EmailAddressSchema = z.string().trim().email();

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
  replyTo?: string;
}

export interface SendEmailResult {
  providerMessageId: string;
  simulated: boolean;
  from: string;
  to: string;
}

export interface EmailConfigurationStatus {
  provider: "resend";
  apiKeyConfigured: boolean;
  fromAddress: string;
  isSandboxSender: boolean;
  isLocalPlaceholderSender: boolean;
  productionReady: boolean;
  note: string;
}

export function extractEmailAddress(fromHeader: string): string {
  const angleMatch = fromHeader.match(/<([^<>]+)>/);
  const candidate = angleMatch?.[1] ?? fromHeader;
  return candidate.trim().toLowerCase();
}

export function resolveResendFromEmail(env: AppEnv = loadEnv()): string {
  const explicit = env.RESEND_FROM_EMAIL.trim();
  if (explicit) return explicit;
  return env.EMAIL_FROM.trim();
}

export function maskRecipientEmail(email: string): string {
  const [local = "", domain = ""] = email.trim().toLowerCase().split("@");
  if (!domain) return "***";
  const prefix = local.slice(0, 2);
  return `${prefix}***@${domain}`;
}

export function classifyResendError(
  name: string | undefined,
  message: string,
): { code: string; safeMessage: string } {
  const normalizedMsg = message.trim();
  const lower = normalizedMsg.toLowerCase();

  if (
    lower.includes("testing email") ||
    lower.includes("verify a domain at resend.com/domains")
  ) {
    return {
      code: "RESEND_SANDBOX_RECIPIENT_RESTRICTED",
      safeMessage:
        "Resend rejected this recipient because your sender address is still in sandbox/unverified mode (onboarding@resend.dev). Verify a custom domain at resend.com/domains and set RESEND_FROM_EMAIL=noreply@yourdomain.com.",
    };
  }

  if (lower.includes("domain") && lower.includes("not verified")) {
    return {
      code: "RESEND_DOMAIN_NOT_VERIFIED",
      safeMessage:
        "The domain in RESEND_FROM_EMAIL is not yet verified in Resend. Complete SPF/DKIM DNS verification at resend.com/domains.",
    };
  }

  if (lower.includes("api key") || lower.includes("unauthorized")) {
    return {
      code: "RESEND_API_KEY_INVALID",
      safeMessage:
        "Resend authentication failed. Verify that RESEND_API_KEY is valid and active.",
    };
  }

  if (name === "rate_limit_exceeded" || lower.includes("rate limit")) {
    return {
      code: "RESEND_RATE_LIMITED",
      safeMessage: "Resend rate limit exceeded. Please retry shortly.",
    };
  }

  return {
    code: `RESEND_ERROR_${(name ?? "SEND").toUpperCase()}`,
    safeMessage: normalizedMsg,
  };
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  getConfigurationStatus(): EmailConfigurationStatus {
    const env = loadEnv();
    const apiKeyConfigured = env.RESEND_API_KEY.trim().length > 0;
    const fromAddress = resolveResendFromEmail(env);
    const senderEmail = extractEmailAddress(fromAddress);
    const isSandboxSender = senderEmail.endsWith("@resend.dev");
    const isLocalPlaceholderSender = senderEmail.endsWith(".local");
    const productionReady =
      apiKeyConfigured && !isSandboxSender && !isLocalPlaceholderSender;

    let note = "Resend sender domain configured.";
    if (!apiKeyConfigured) {
      note = "RESEND_API_KEY is missing; emails cannot be sent externally.";
    } else if (isSandboxSender) {
      note =
        "Currently using Resend sandbox sender (onboarding@resend.dev). Only the Resend account owner's email can receive mail until a custom domain is verified and configured via RESEND_FROM_EMAIL.";
    } else if (isLocalPlaceholderSender) {
      note =
        "Set RESEND_FROM_EMAIL to a verified domain sender (e.g., TrendingLines <noreply@yourdomain.com>).";
    }

    return {
      provider: "resend",
      apiKeyConfigured,
      fromAddress,
      isSandboxSender,
      isLocalPlaceholderSender,
      productionReady,
      note,
    };
  }

  async sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
    const env = loadEnv();
    const recipientCheck = EmailAddressSchema.safeParse(input.to);
    if (!recipientCheck.success) {
      throw new BadRequestException({
        code: "INVALID_EMAIL_RECIPIENT",
        message: "Recipient must be a valid email address.",
      });
    }
    const normalizedTo = recipientCheck.data.toLowerCase();
    const fromAddress = resolveResendFromEmail(env);
    const senderEmail = extractEmailAddress(fromAddress);

    if (
      env.NODE_ENV === "test" ||
      (!env.RESEND_API_KEY.trim() && env.NODE_ENV === "development")
    ) {
      this.logger.log(
        `Simulated email dispatch to ${maskRecipientEmail(normalizedTo)} (NODE_ENV=${env.NODE_ENV})`,
      );
      return {
        providerMessageId: `dev_${randomUUID()}`,
        simulated: true,
        from: fromAddress,
        to: normalizedTo,
      };
    }

    const apiKey = env.RESEND_API_KEY.trim();
    if (!apiKey) {
      throw new Error(
        "RESEND_API_KEY_MISSING: RESEND_API_KEY must be configured in production.",
      );
    }

    if (
      env.NODE_ENV === "production" &&
      (senderEmail.endsWith("@resend.dev") || senderEmail.endsWith(".local"))
    ) {
      throw new Error(
        "RESEND_SANDBOX_SENDER_FORBIDDEN: Production email requires a verified custom domain in RESEND_FROM_EMAIL (do not use onboarding@resend.dev).",
      );
    }

    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send(
      {
        from: fromAddress,
        to: [normalizedTo],
        subject: input.subject,
        html: input.html,
        text: input.text,
        ...(input.replyTo ? { replyTo: input.replyTo } : {}),
      },
      input.idempotencyKey
        ? { idempotencyKey: input.idempotencyKey }
        : undefined,
    );

    if (error) {
      const classified = classifyResendError(error.name, error.message);
      this.logger.warn(
        `Email send failed (${classified.code}) for ${maskRecipientEmail(normalizedTo)} from ${senderEmail}`,
      );
      throw new Error(`${classified.code}: ${classified.safeMessage}`);
    }

    const providerMessageId = data?.id ?? `resend_${randomUUID()}`;
    this.logger.log(
      `Email dispatched via Resend (${providerMessageId}) to ${maskRecipientEmail(normalizedTo)}`,
    );

    return {
      providerMessageId,
      simulated: false,
      from: fromAddress,
      to: normalizedTo,
    };
  }

  async sendWelcomeEmail(input: {
    to: string;
    recipientName: string;
    dashboardUrl?: string;
    idempotencyKey?: string;
  }) {
    const env = loadEnv();
    const rendered = buildWelcomeEmail({
      recipientName: input.recipientName,
      dashboardUrl: input.dashboardUrl ?? env.WEB_URL,
    });
    return this.sendEmail({
      to: input.to,
      ...rendered,
      idempotencyKey: input.idempotencyKey,
    });
  }

  async sendOtpVerificationEmail(input: {
    to: string;
    recipientName: string;
    otpCode: string;
    expiresMinutes?: number;
    idempotencyKey?: string;
  }) {
    const rendered = buildEmailOtpEmail({
      recipientName: input.recipientName,
      otpCode: input.otpCode,
      expiresMinutes: input.expiresMinutes,
    });
    return this.sendEmail({
      to: input.to,
      ...rendered,
      idempotencyKey: input.idempotencyKey,
    });
  }

  async sendEmailVerificationEmail(input: {
    to: string;
    recipientName: string;
    verifyUrl: string;
    idempotencyKey?: string;
  }) {
    const rendered = buildEmailVerificationEmail({
      recipientName: input.recipientName,
      verifyUrl: input.verifyUrl,
    });
    return this.sendEmail({
      to: input.to,
      ...rendered,
      idempotencyKey: input.idempotencyKey,
    });
  }

  async sendPasswordResetEmail(input: {
    to: string;
    recipientName: string;
    resetUrl: string;
    idempotencyKey?: string;
  }) {
    const rendered = buildPasswordResetEmail({
      recipientName: input.recipientName,
      resetUrl: input.resetUrl,
    });
    return this.sendEmail({
      to: input.to,
      ...rendered,
      idempotencyKey: input.idempotencyKey,
    });
  }

  async sendAccountNotificationEmail(input: {
    to: string;
    recipientName: string;
    headline: string;
    message: string;
    actionLabel?: string;
    actionUrl?: string;
    idempotencyKey?: string;
  }) {
    const rendered = buildAccountNotificationEmail({
      recipientName: input.recipientName,
      headline: input.headline,
      message: input.message,
      actionLabel: input.actionLabel,
      actionUrl: input.actionUrl,
    });
    return this.sendEmail({
      to: input.to,
      ...rendered,
      idempotencyKey: input.idempotencyKey,
    });
  }

  async sendGeneralTransactionalEmail(input: {
    to: string;
    recipientName?: string;
    subject: string;
    message: string;
    actionLabel?: string;
    actionUrl?: string;
    idempotencyKey?: string;
  }) {
    const rendered = buildGeneralTransactionalEmail({
      recipientName: input.recipientName,
      subject: input.subject,
      message: input.message,
      actionLabel: input.actionLabel,
      actionUrl: input.actionUrl,
    });
    return this.sendEmail({
      to: input.to,
      ...rendered,
      idempotencyKey: input.idempotencyKey,
    });
  }

  async sendArticlePublishedNotification(input: {
    to: string;
    articleTitle: string;
    articleUrl: string;
    authorName: string;
    categoryName: string;
    unsubscribeUrl: string;
    idempotencyKey?: string;
  }) {
    const rendered = buildArticlePublishedEmail({
      articleTitle: input.articleTitle,
      articleUrl: input.articleUrl,
      authorName: input.authorName,
      categoryName: input.categoryName,
      unsubscribeUrl: input.unsubscribeUrl,
    });
    return this.sendEmail({
      to: input.to,
      ...rendered,
      idempotencyKey: input.idempotencyKey,
    });
  }
}
