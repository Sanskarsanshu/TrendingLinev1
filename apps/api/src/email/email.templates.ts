export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sanitizeHttpUrl(url: string): string {
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return "#";
}

function renderResponsiveEmailLayout(input: {
  eyebrow: string;
  eyebrowColor?: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  ctaColor?: string;
  footerHtml?: string;
}): string {
  const eyebrowColor = input.eyebrowColor ?? "#175A67";
  const ctaColor = input.ctaColor ?? "#0B192C";
  const safeEyebrow = escapeHtml(input.eyebrow);
  const safeHeading = escapeHtml(input.heading);
  const safeCtaUrl = input.ctaUrl ? escapeHtml(sanitizeHttpUrl(input.ctaUrl)) : "";
  const safeCtaLabel = input.ctaLabel ? escapeHtml(input.ctaLabel) : "";

  const ctaBlock =
    safeCtaLabel && safeCtaUrl && safeCtaUrl !== "#"
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 18px;">
           <tr>
             <td align="left" bgcolor="${ctaColor}" style="border-radius:8px;">
               <a href="${safeCtaUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-family:Inter,Arial,sans-serif;font-size:14px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:8px;">
                 ${safeCtaLabel}
               </a>
             </td>
           </tr>
         </table>`
      : "";

  const fallbackFooter =
    input.footerHtml ??
    `<p style="margin:0;font-size:12px;line-height:1.5;color:#6B7280;">
       Sent by TrendingLines · Independent News &amp; Editorial. If you have questions, reply to our editorial desk at contact@trendinglines.com.
     </p>`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="x-apple-disable-message-reformatting" />
    <title>${safeHeading}</title>
    <style>
      @media only screen and (max-width: 600px) {
        .email-container { width: 100% !important; padding: 20px !important; }
        .email-heading { font-size: 20px !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background-color:#F4F5F7;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F4F5F7;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" class="email-container" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;background-color:#FFFFFF;border:1px solid #E5E7EB;border-radius:14px;padding:32px;text-align:left;">
            <tr>
              <td>
                <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:${eyebrowColor};">
                  ${safeEyebrow}
                </p>
                <h1 class="email-heading" style="margin:10px 0 14px;font-size:22px;line-height:1.3;font-weight:700;color:#0B192C;">
                  ${safeHeading}
                </h1>
                ${input.bodyHtml}
                ${ctaBlock}
                <hr style="border:none;border-top:1px solid #E5E7EB;margin:24px 0 16px;" />
                ${fallbackFooter}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildWelcomeEmail(input: {
  recipientName: string;
  dashboardUrl: string;
}): RenderedEmailTemplate {
  const safeName = escapeHtml(input.recipientName);
  const subject = "Welcome to TrendingLines";
  const html = renderResponsiveEmailLayout({
    eyebrow: "TrendingLines · Welcome",
    eyebrowColor: "#175A67",
    heading: `Welcome aboard, ${input.recipientName}`,
    bodyHtml: `
      <p style="margin:0 0 14px;font-size:14px;line-height:1.65;color:#374151;">
        Hi ${safeName}, thank you for confirming your email address with TrendingLines. Your account is now active.
      </p>
      <p style="margin:0 0 8px;font-size:14px;line-height:1.65;color:#374151;">
        You can customize your topic interests, bookmark stories, follow creators, and manage deduplicated email alerts anytime from your account settings.
      </p>
    `,
    ctaLabel: "Open TrendingLines",
    ctaUrl: input.dashboardUrl,
    ctaColor: "#132E57",
  });
  const text = `Welcome to TrendingLines, ${input.recipientName}.\n\nYour account is active. Explore stories and personalize your topics here:\n${input.dashboardUrl}\n`;
  return { subject, html, text };
}

export function buildEmailOtpEmail(input: {
  recipientName: string;
  otpCode: string;
  expiresMinutes?: number;
}): RenderedEmailTemplate {
  const expiresMinutes = input.expiresMinutes ?? 10;
  const safeName = escapeHtml(input.recipientName);
  const safeOtp = escapeHtml(input.otpCode);

  const subject = `Your TrendingLines Security Code: ${input.otpCode}`;
  const html = renderResponsiveEmailLayout({
    eyebrow: "TrendingLines · Security Verification",
    eyebrowColor: "#C81E2B",
    heading: "One-Time Verification Code",
    bodyHtml: `
      <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#374151;">
        Hello ${safeName}, enter the 6-digit verification code below to complete your sign-in:
      </p>
      <div style="background-color:#0B192C;color:#FFFFFF;font-family:'JetBrains Mono',Consolas,monospace;font-size:28px;font-weight:700;letter-spacing:0.35em;text-align:center;padding:16px 20px;border-radius:10px;margin:18px 0;">
        ${safeOtp}
      </div>
      <p style="margin:14px 0 0;font-size:13px;line-height:1.6;color:#4B5563;">
        This code expires in <strong>${expiresMinutes} minutes</strong>. Never share this code with anyone. If you did not attempt to sign in, rotate your password immediately.
      </p>
    `,
  });

  const text = `TrendingLines Security Verification\n\nHello ${input.recipientName},\n\nYour verification code is: ${input.otpCode}\n\nThis code expires in ${expiresMinutes} minutes. If you did not request this sign-in, please secure your account immediately.\n`;

  return { subject, html, text };
}

export const buildOtpVerificationEmail = buildEmailOtpEmail;

export function buildEmailVerificationEmail(input: {
  recipientName: string;
  verifyUrl: string;
}): RenderedEmailTemplate {
  const safeName = escapeHtml(input.recipientName);
  const safeUrl = escapeHtml(sanitizeHttpUrl(input.verifyUrl));

  const subject = "Verify your TrendingLines account";
  const html = renderResponsiveEmailLayout({
    eyebrow: "TrendingLines · Email Verification",
    eyebrowColor: "#175A67",
    heading: "Confirm your email address",
    bodyHtml: `
      <p style="margin:0 0 14px;font-size:14px;line-height:1.65;color:#374151;">
        Welcome to TrendingLines, ${safeName}. Confirm your email below to activate your account, bookmarks, and topic subscriptions.
      </p>
      <p style="margin:0;font-size:12px;line-height:1.5;color:#6B7280;word-break:break-all;">
        If the button doesn&apos;t work, copy this link into your browser:<br />
        <a href="${safeUrl}" style="color:#132E57;">${safeUrl}</a>
      </p>
    `,
    ctaLabel: "Verify Email Address",
    ctaUrl: input.verifyUrl,
    ctaColor: "#C81E2B",
  });

  const text = `Welcome to TrendingLines, ${input.recipientName}.\n\nVerify your email address by visiting:\n${input.verifyUrl}\n`;

  return { subject, html, text };
}

export function buildPasswordResetEmail(input: {
  recipientName: string;
  resetUrl: string;
}): RenderedEmailTemplate {
  const safeName = escapeHtml(input.recipientName);
  const safeUrl = escapeHtml(sanitizeHttpUrl(input.resetUrl));

  const subject = "Reset your TrendingLines password";
  const html = renderResponsiveEmailLayout({
    eyebrow: "TrendingLines · Password Recovery",
    eyebrowColor: "#C81E2B",
    heading: "Reset your password",
    bodyHtml: `
      <p style="margin:0 0 14px;font-size:14px;line-height:1.65;color:#374151;">
        Hello ${safeName}, we received a request to reset your TrendingLines password. This link is valid for <strong>1 hour</strong> and can only be used once.
      </p>
      <p style="margin:0;font-size:12px;line-height:1.5;color:#6B7280;word-break:break-all;">
        If you didn&apos;t request this reset, you can safely ignore this message.<br />
        Direct link: <a href="${safeUrl}" style="color:#132E57;">${safeUrl}</a>
      </p>
    `,
    ctaLabel: "Choose New Password",
    ctaUrl: input.resetUrl,
    ctaColor: "#132E57",
  });

  const text = `Hello ${input.recipientName},\n\nReset your TrendingLines password (valid for 1 hour):\n${input.resetUrl}\n\nIf you did not request this, you can safely ignore this email.\n`;

  return { subject, html, text };
}

export function buildAccountNotificationEmail(input: {
  recipientName: string;
  headline: string;
  message: string;
  actionLabel?: string;
  actionUrl?: string;
}): RenderedEmailTemplate {
  const safeName = escapeHtml(input.recipientName);
  const safeMessage = escapeHtml(input.message);

  const subject = `TrendingLines Account Notice: ${input.headline}`;
  const html = renderResponsiveEmailLayout({
    eyebrow: "TrendingLines · Account Notification",
    eyebrowColor: "#132E57",
    heading: input.headline,
    bodyHtml: `
      <p style="margin:0 0 12px;font-size:14px;line-height:1.65;color:#374151;">
        Hello ${safeName},
      </p>
      <p style="margin:0;font-size:14px;line-height:1.65;color:#374151;">
        ${safeMessage}
      </p>
    `,
    ctaLabel: input.actionLabel,
    ctaUrl: input.actionUrl,
    ctaColor: "#175A67",
  });

  const text = `TrendingLines Account Notification\n\nHello ${input.recipientName},\n\n${input.headline}\n\n${input.message}${input.actionUrl ? `\n\n${input.actionUrl}` : ""}\n`;

  return { subject, html, text };
}

export function buildGeneralTransactionalEmail(input: {
  recipientName?: string;
  subject: string;
  message: string;
  actionLabel?: string;
  actionUrl?: string;
}): RenderedEmailTemplate {
  const greeting = input.recipientName
    ? `<p style="margin:0 0 12px;font-size:14px;line-height:1.65;color:#374151;">Hello ${escapeHtml(input.recipientName)},</p>`
    : "";
  const paragraphs = input.message
    .split(/\r?\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(
      (p) =>
        `<p style="margin:0 0 12px;font-size:14px;line-height:1.65;color:#374151;">${escapeHtml(p).replaceAll("\n", "<br />")}</p>`,
    )
    .join("");

  const html = renderResponsiveEmailLayout({
    eyebrow: "TrendingLines · Dispatch",
    eyebrowColor: "#175A67",
    heading: input.subject,
    bodyHtml: `${greeting}${paragraphs}`,
    ctaLabel: input.actionLabel,
    ctaUrl: input.actionUrl,
    ctaColor: "#132E57",
  });

  const text = `${input.recipientName ? `Hello ${input.recipientName},\n\n` : ""}${input.message}${input.actionUrl ? `\n\n${input.actionUrl}` : ""}\n`;

  return { subject: input.subject, html, text };
}

export function buildArticlePublishedEmail(input: {
  articleTitle: string;
  articleUrl: string;
  authorName: string;
  categoryName: string;
  unsubscribeUrl: string;
}): RenderedEmailTemplate {
  const safeAuthor = escapeHtml(input.authorName);
  const safeCategory = escapeHtml(input.categoryName);
  const safeUnsubscribeUrl = escapeHtml(sanitizeHttpUrl(input.unsubscribeUrl));

  const subject = `[${input.categoryName}] ${input.articleTitle}`;
  const html = renderResponsiveEmailLayout({
    eyebrow: `${safeCategory} · TrendingLines`,
    eyebrowColor: "#C81E2B",
    heading: input.articleTitle,
    bodyHtml: `
      <p style="margin:0;font-size:14px;line-height:1.65;color:#4B5563;">
        Published by <strong style="color:#111827;">${safeAuthor}</strong> in ${safeCategory}.
      </p>
    `,
    ctaLabel: "Read Full Story",
    ctaUrl: input.articleUrl,
    ctaColor: "#132E57",
    footerHtml: `
      <p style="margin:0;font-size:12px;line-height:1.5;color:#6B7280;">
        You received a single deduplicated alert because you follow this category or creator.
        <a href="${safeUnsubscribeUrl}" style="color:#132E57;">Unsubscribe in one click</a>.
      </p>
    `,
  });

  const text = `${input.categoryName} · TrendingLines\n\n${input.articleTitle}\nBy ${input.authorName}\n\nRead: ${input.articleUrl}\n\nUnsubscribe: ${input.unsubscribeUrl}\n`;

  return { subject, html, text };
}
