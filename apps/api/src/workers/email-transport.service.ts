import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { Resend } from "resend";
import { loadEnv } from "../config/env";

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildArticlePublishedEmail(input: {
  articleTitle: string;
  articleUrl: string;
  authorName: string;
  categoryName: string;
  unsubscribeUrl: string;
}): { subject: string; html: string; text: string } {
  const safeTitle = escapeHtml(input.articleTitle);
  const safeAuthor = escapeHtml(input.authorName);
  const safeCategory = escapeHtml(input.categoryName);
  const safeArticleUrl = escapeHtml(input.articleUrl);
  const safeUnsubscribeUrl = escapeHtml(input.unsubscribeUrl);

  const subject = `[${input.categoryName}] ${input.articleTitle}`;
  const html = `<!doctype html>
<html lang="en">
  <body style="font-family:Inter,Arial,sans-serif;color:#111827;line-height:1.6;padding:24px;">
    <p style="font-size:12px;font-weight:700;text-transform:uppercase;color:#c81e2b;letter-spacing:0.08em;">
      ${safeCategory} · TrendingLines
    </p>
    <h1 style="font-size:22px;margin:8px 0 12px;">${safeTitle}</h1>
    <p style="color:#4b5563;font-size:14px;">Published by <strong>${safeAuthor}</strong></p>
    <p style="margin:20px 0;">
      <a href="${safeArticleUrl}" style="display:inline-block;background:#132e57;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">
        Read Full Story
      </a>
    </p>
    <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;" />
    <p style="font-size:12px;color:#6b7280;">
      You received a single deduplicated alert because you follow this category or creator.
      <a href="${safeUnsubscribeUrl}" style="color:#132e57;">Unsubscribe in one click</a>.
    </p>
  </body>
</html>`;

  const text = `${input.categoryName} · TrendingLines\n\n${input.articleTitle}\nBy ${input.authorName}\n\nRead: ${input.articleUrl}\n\nUnsubscribe: ${input.unsubscribeUrl}\n`;

  return { subject, html, text };
}

export function buildEmailOtpEmail(input: {
  recipientName: string;
  otpCode: string;
  expiresMinutes?: number;
}): { subject: string; html: string; text: string } {
  const expiresMinutes = input.expiresMinutes ?? 10;
  const safeName = escapeHtml(input.recipientName);
  const safeOtp = escapeHtml(input.otpCode);

  const subject = `Your TrendingLines Security Code: ${input.otpCode}`;
  const html = `<!doctype html>
<html lang="en">
  <body style="font-family:Inter,Arial,sans-serif;color:#111827;line-height:1.6;padding:24px;background:#f9fafb;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:28px;">
      <p style="font-size:11px;font-weight:700;text-transform:uppercase;color:#c81e2b;letter-spacing:0.1em;margin:0;">
        TrendingLines · Security Verification
      </p>
      <h1 style="font-size:20px;margin:10px 0 8px;color:#0b192c;">Super Admin Sign-In Code</h1>
      <p style="font-size:14px;color:#4b5563;margin:0 0 18px;">
        Hello ${safeName}, use the one-time verification code below to complete your sign-in:
      </p>
      <div style="background:#0b192c;color:#ffffff;font-family:'JetBrains Mono',Consolas,monospace;font-size:28px;font-weight:700;letter-spacing:0.35em;text-align:center;padding:16px 20px;border-radius:10px;margin:18px 0;">
        ${safeOtp}
      </div>
      <p style="font-size:13px;color:#4b5563;margin:16px 0 0;">
        This code expires in <strong>${expiresMinutes} minutes</strong>. If you did not request this sign-in, change your password immediately and review your audit logs.
      </p>
    </div>
  </body>
</html>`;

  const text = `TrendingLines Security Verification\n\nHello ${input.recipientName},\n\nYour Super Admin verification code is: ${input.otpCode}\n\nThis code expires in ${expiresMinutes} minutes. If you did not request this sign-in, please secure your account immediately.\n`;

  return { subject, html, text };
}

export function buildEmailVerificationEmail(input: {
  recipientName: string;
  verifyUrl: string;
}): { subject: string; html: string; text: string } {
  const safeName = escapeHtml(input.recipientName);
  const safeUrl = escapeHtml(input.verifyUrl);

  const subject = "Verify your TrendingLines account";
  const html = `<!doctype html>
<html lang="en">
  <body style="font-family:Inter,Arial,sans-serif;color:#111827;line-height:1.6;padding:24px;background:#f9fafb;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:28px;">
      <p style="font-size:11px;font-weight:700;text-transform:uppercase;color:#175a67;letter-spacing:0.1em;margin:0;">
        TrendingLines · Reader Account
      </p>
      <h1 style="font-size:20px;margin:10px 0 8px;color:#0b192c;">Confirm your email address</h1>
      <p style="font-size:14px;color:#4b5563;margin:0 0 20px;">
        Welcome to TrendingLines, ${safeName}. Confirm your email below to activate your personalized reading feed, bookmarks, and topic subscriptions.
      </p>
      <p style="margin:22px 0;">
        <a href="${safeUrl}" style="display:inline-block;background:#c81e2b;color:#ffffff;padding:11px 22px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
          Verify Email Address
        </a>
      </p>
      <p style="font-size:12px;color:#6b7280;word-break:break-all;">
        Or copy this link: <a href="${safeUrl}" style="color:#132e57;">${safeUrl}</a>
      </p>
    </div>
  </body>
</html>`;

  const text = `Welcome to TrendingLines, ${input.recipientName}.\n\nVerify your email address by visiting:\n${input.verifyUrl}\n`;

  return { subject, html, text };
}

export function buildPasswordResetEmail(input: {
  recipientName: string;
  resetUrl: string;
}): { subject: string; html: string; text: string } {
  const safeName = escapeHtml(input.recipientName);
  const safeUrl = escapeHtml(input.resetUrl);

  const subject = "Reset your TrendingLines password";
  const html = `<!doctype html>
<html lang="en">
  <body style="font-family:Inter,Arial,sans-serif;color:#111827;line-height:1.6;padding:24px;background:#f9fafb;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:28px;">
      <p style="font-size:11px;font-weight:700;text-transform:uppercase;color:#c81e2b;letter-spacing:0.1em;margin:0;">
        TrendingLines · Password Recovery
      </p>
      <h1 style="font-size:20px;margin:10px 0 8px;color:#0b192c;">Reset your password</h1>
      <p style="font-size:14px;color:#4b5563;margin:0 0 20px;">
        Hello ${safeName}, we received a request to reset your TrendingLines password. This link expires in 1 hour.
      </p>
      <p style="margin:22px 0;">
        <a href="${safeUrl}" style="display:inline-block;background:#132e57;color:#ffffff;padding:11px 22px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
          Choose New Password
        </a>
      </p>
      <p style="font-size:12px;color:#6b7280;word-break:break-all;">
        If you didn&apos;t request this, ignore this message. Link: <a href="${safeUrl}" style="color:#132e57;">${safeUrl}</a>
      </p>
    </div>
  </body>
</html>`;

  const text = `Hello ${input.recipientName},\n\nReset your TrendingLines password (valid for 1 hour):\n${input.resetUrl}\n\nIf you did not request this, you can safely ignore this email.\n`;

  return { subject, html, text };
}

@Injectable()
export class EmailTransportService {
  async sendEmail(input: {
    to: string;
    subject: string;
    html: string;
    text: string;
    idempotencyKey: string;
  }): Promise<{ providerMessageId: string; simulated: boolean }> {
    const env = loadEnv();
    const apiKey = env.RESEND_API_KEY.trim();

    if (env.NODE_ENV === "test" || !apiKey) {
      return {
        providerMessageId: `dev_${randomUUID()}`,
        simulated: true,
      };
    }

    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send(
      {
        from: env.EMAIL_FROM,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      },
      { idempotencyKey: input.idempotencyKey },
    );

    if (error) {
      throw new Error(`RESEND_ERROR_${error.name ?? "SEND"}: ${error.message}`);
    }

    return {
      providerMessageId: data?.id ?? `resend_${randomUUID()}`,
      simulated: false,
    };
  }
}
