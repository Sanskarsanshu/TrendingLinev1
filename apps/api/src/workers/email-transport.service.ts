import { Inject, Injectable, Optional } from "@nestjs/common";
import { EmailService } from "../email/email.service";

export {
  buildAccountNotificationEmail,
  buildArticlePublishedEmail,
  buildEmailOtpEmail,
  buildEmailVerificationEmail,
  buildGeneralTransactionalEmail,
  buildOtpVerificationEmail,
  buildPasswordResetEmail,
  buildWelcomeEmail,
} from "../email/email.templates";

@Injectable()
export class EmailTransportService {
  private readonly fallbackService = new EmailService();

  constructor(
    @Optional()
    @Inject(EmailService)
    private readonly emailService?: EmailService,
  ) {}

  async sendEmail(input: {
    to: string;
    subject: string;
    html: string;
    text: string;
    idempotencyKey?: string;
  }): Promise<{ providerMessageId: string; simulated: boolean }> {
    const service = this.emailService ?? this.fallbackService;
    const result = await service.sendEmail(input);
    return {
      providerMessageId: result.providerMessageId,
      simulated: result.simulated,
    };
  }
}
