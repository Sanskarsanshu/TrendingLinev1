import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
} from "@nestjs/common";
import { Public } from "../common/decorators/auth.decorators";
import {
  NotificationsService,
  type ResendWebhookPayload,
} from "./notifications.service";

@Controller("webhooks")
export class WebhooksController {
  constructor(
    @Inject(NotificationsService)
    private readonly notificationsService: NotificationsService,
  ) {}

  @Public()
  @Post("email/resend")
  @HttpCode(HttpStatus.OK)
  handleResendWebhook(
    @Body() body: ResendWebhookPayload,
    @Headers("svix-signature") svixSignature?: string,
    @Headers("x-resend-signature") resendSignature?: string,
  ) {
    return this.notificationsService.handleResendWebhook(
      body,
      JSON.stringify(body ?? {}),
      resendSignature ?? svixSignature,
    );
  }
}
