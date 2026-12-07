import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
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

    if (!apiKey) {
      return {
        providerMessageId: `dev_${randomUUID()}`,
        simulated: true,
      };
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": input.idempotencyKey,
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });

    if (!res.ok) {
      throw new Error(`RESEND_HTTP_${res.status}`);
    }

    const json = (await res.json()) as { id?: string };
    return {
      providerMessageId: json.id ?? `resend_${randomUUID()}`,
      simulated: false,
    };
  }
}
