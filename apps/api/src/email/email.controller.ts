import {
  BadGatewayException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  UnprocessableEntityException,
} from "@nestjs/common";
import type { Request } from "express";
import { randomUUID } from "node:crypto";
import { AuditService } from "../audit/audit.service";
import {
  CurrentUser,
  Roles,
  type AuthenticatedPrincipal,
} from "../common/decorators/auth.decorators";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import { SendTestEmailSchema, type SendTestEmailDto } from "./email.dto";
import { EmailService, maskRecipientEmail } from "./email.service";

@Roles("SUPER_ADMIN")
@Controller("email")
export class EmailController {
  constructor(
    @Inject(EmailService) private readonly emailService: EmailService,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  @Get("status")
  getStatus() {
    return this.emailService.getConfigurationStatus();
  }

  @Post("test")
  @HttpCode(HttpStatus.OK)
  async sendTestEmail(
    @Body(new ZodValidationPipe(SendTestEmailSchema)) dto: SendTestEmailDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    try {
      const result = await this.emailService.sendGeneralTransactionalEmail({
        to: dto.to,
        subject: dto.subject,
        message: dto.message,
        idempotencyKey: `email_test:${admin.id}:${randomUUID()}`,
      });

      await this.auditService.record({
        actorId: admin.id,
        action: "EMAIL_TEST_DISPATCHED",
        entityType: "Email",
        metadata: {
          recipientMasked: maskRecipientEmail(dto.to),
          simulated: result.simulated,
          providerMessageId: result.providerMessageId,
        },
        ip: req.ip,
      });

      return {
        delivered: true,
        providerMessageId: result.providerMessageId,
        from: result.from,
        to: result.to,
        simulated: result.simulated,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const colonIdx = msg.indexOf(":");
      const code =
        colonIdx > 0 ? msg.slice(0, colonIdx).trim() : "EMAIL_DELIVERY_FAILED";
      const safeMessage =
        colonIdx > 0 ? msg.slice(colonIdx + 1).trim() : msg;

      if (
        code === "RESEND_SANDBOX_RECIPIENT_RESTRICTED" ||
        code === "RESEND_DOMAIN_NOT_VERIFIED" ||
        code === "RESEND_SANDBOX_SENDER_FORBIDDEN"
      ) {
        throw new UnprocessableEntityException({
          code,
          message: safeMessage,
        });
      }

      throw new BadGatewayException({
        code,
        message: safeMessage,
      });
    }
  }
}
