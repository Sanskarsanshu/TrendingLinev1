import {
  BadGatewayException,
  BadRequestException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuditService } from "../src/audit/audit.service";
import { ROLES_KEY } from "../src/common/decorators/auth.decorators";
import { RolesGuard } from "../src/common/guards/roles.guard";
import { resetEnvCacheForTesting } from "../src/config/env";
import { EmailController } from "../src/email/email.controller";
import {
  classifyResendError,
  EmailService,
  maskRecipientEmail,
  resolveResendFromEmail,
} from "../src/email/email.service";
import {
  buildAccountNotificationEmail,
  buildEmailOtpEmail,
  buildEmailVerificationEmail,
  buildGeneralTransactionalEmail,
  buildPasswordResetEmail,
  buildWelcomeEmail,
} from "../src/email/email.templates";

describe("Resend EmailService, Templates & Protected Test Controller", () => {
  beforeEach(() => {
    resetEnvCacheForTesting();
    process.env.NODE_ENV = "test";
    process.env.DATABASE_URL = "postgresql://u:p@localhost:5432/db";
    process.env.JWT_ACCESS_SECRET =
      "test_jwt_access_secret_must_exceed_32_characters_long";
    process.env.MFA_ENCRYPTION_KEY =
      "test_mfa_encryption_key_must_exceed_32_characters_long";
    process.env.WEB_URL = "http://localhost:3000";
    process.env.RESEND_API_KEY = "re_test_dummy_key";
    process.env.RESEND_FROM_EMAIL = "";
    process.env.EMAIL_FROM = "TrendingLines <onboarding@resend.dev>";
  });

  it("prefers RESEND_FROM_EMAIL over legacy EMAIL_FROM when resolving sender", () => {
    process.env.RESEND_FROM_EMAIL = "TrendingLines <noreply@trendinglines.com>";
    resetEnvCacheForTesting();

    expect(resolveResendFromEmail()).toBe(
      "TrendingLines <noreply@trendinglines.com>",
    );
    const service = new EmailService();
    const status = service.getConfigurationStatus();
    expect(status.productionReady).toBe(true);
    expect(status.isSandboxSender).toBe(false);
  });

  it("flags onboarding@resend.dev as sandbox (not productionReady) and blocks it in production", async () => {
    const service = new EmailService();
    expect(service.getConfigurationStatus()).toMatchObject({
      isSandboxSender: true,
      productionReady: false,
    });

    process.env.NODE_ENV = "production";
    process.env.RESEND_FROM_EMAIL = "TrendingLines <onboarding@resend.dev>";
    resetEnvCacheForTesting();

    await expect(
      service.sendGeneralTransactionalEmail({
        to: "user@gmail.com",
        subject: "Prod Check",
        message: "Testing prod guard",
      }),
    ).rejects.toThrow("RESEND_SANDBOX_SENDER_FORBIDDEN");
  });

  it("rejects invalid recipient emails with BadRequestException", async () => {
    const service = new EmailService();

    await expect(
      service.sendGeneralTransactionalEmail({
        to: "not-a-valid-email",
        subject: "Test",
        message: "Hello",
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("renders all responsive HTML templates cleanly and escapes unsafe HTML input", () => {
    const xss = '<script>alert("xss")</script>';

    const welcome = buildWelcomeEmail({
      recipientName: xss,
      dashboardUrl: "https://trendinglines.com/account",
    });
    const otp = buildEmailOtpEmail({
      recipientName: "Sanskar",
      otpCode: "123456",
      expiresMinutes: 10,
    });
    const verify = buildEmailVerificationEmail({
      recipientName: "Sanskar",
      verifyUrl: "https://trendinglines.com/verify?t=abc",
    });
    const reset = buildPasswordResetEmail({
      recipientName: "Sanskar",
      resetUrl: "https://trendinglines.com/reset?t=xyz",
    });
    const notice = buildAccountNotificationEmail({
      recipientName: "Sanskar",
      headline: "Password updated",
      message: "Your password changed cleanly.",
      actionLabel: "Security Settings",
      actionUrl: "https://trendinglines.com/portal",
    });
    const general = buildGeneralTransactionalEmail({
      subject: "Custom Dispatch",
      message: "Line 1\n\nLine 2",
    });

    expect(welcome.html).not.toContain("<script>alert");
    expect(welcome.html).toContain("&lt;script&gt;");
    expect(otp.html).toContain("123456");
    expect(verify.html).toContain("Verify Email Address");
    expect(reset.html).toContain("Choose New Password");
    expect(notice.html).toContain("Password updated");
    expect(general.html).toContain("Custom Dispatch");
  });

  it("classifies Resend sandbox and domain errors cleanly and masks logged recipients", () => {
    const sandbox = classifyResendError(
      "validation_error",
      "You can only send testing emails to your own email address (owner@gmail.com). To send emails to other recipients, please verify a domain at resend.com/domains.",
    );
    expect(sandbox.code).toBe("RESEND_SANDBOX_RECIPIENT_RESTRICTED");

    const unverified = classifyResendError(
      "validation_error",
      "The trendinglines.com domain is not verified.",
    );
    expect(unverified.code).toBe("RESEND_DOMAIN_NOT_VERIFIED");

    expect(maskRecipientEmail("testuser@gmail.com")).toBe("te***@gmail.com");
  });

  it("enforces SUPER_ADMIN RBAC on EmailController test endpoint and maps sandbox rejections cleanly", async () => {
    const rolesGuard = new RolesGuard(new Reflector());
    const rolesMeta = Reflect.getMetadata(ROLES_KEY, EmailController) as string[];
    expect(rolesMeta).toEqual(["SUPER_ADMIN"]);
    expect(rolesGuard).toBeDefined();

    const auditRecord = vi.fn().mockResolvedValue(undefined);
    const emailService = new EmailService();
    const controller = new EmailController(
      emailService,
      { record: auditRecord } as unknown as AuditService,
    );

    process.env.RESEND_FROM_EMAIL = "TrendingLines <noreply@trendinglines.com>";
    resetEnvCacheForTesting();

    const okResult = await controller.sendTestEmail(
      {
        to: "reader@outlook.com",
        subject: "Email Integration Test",
        message: "Testing Resend integration.",
      },
      {
        id: "admin-1",
        email: "admin@trendinglines.com",
        role: "SUPER_ADMIN",
        sessionId: "sess-1",
        mfaVerified: true,
      },
      { ip: "127.0.0.1" } as never,
    );

    expect(okResult).toMatchObject({
      delivered: true,
      to: "reader@outlook.com",
      from: "TrendingLines <noreply@trendinglines.com>",
      simulated: true,
    });
    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "EMAIL_TEST_DISPATCHED",
      }),
    );

    const failingService = {
      getConfigurationStatus: () => emailService.getConfigurationStatus(),
      sendGeneralTransactionalEmail: vi
        .fn()
        .mockRejectedValueOnce(
          new Error(
            "RESEND_SANDBOX_RECIPIENT_RESTRICTED: Verify a custom domain.",
          ),
        )
        .mockRejectedValueOnce(
          new Error("RESEND_ERROR_API: Upstream error"),
        ),
    } as unknown as EmailService;

    const errController = new EmailController(
      failingService,
      { record: auditRecord } as unknown as AuditService,
    );

    await expect(
      errController.sendTestEmail(
        {
          to: "user@yahoo.com",
          subject: "Test",
          message: "Hello",
        },
        {
          id: "admin-1",
          email: "admin@trendinglines.com",
          role: "SUPER_ADMIN",
          sessionId: "sess-1",
          mfaVerified: true,
        },
        { ip: "127.0.0.1" } as never,
      ),
    ).rejects.toThrow(UnprocessableEntityException);

    await expect(
      errController.sendTestEmail(
        {
          to: "user@yahoo.com",
          subject: "Test",
          message: "Hello",
        },
        {
          id: "admin-1",
          email: "admin@trendinglines.com",
          role: "SUPER_ADMIN",
          sessionId: "sess-1",
          mfaVerified: true,
        },
        { ip: "127.0.0.1" } as never,
      ),
    ).rejects.toThrow(BadGatewayException);
  });
});
