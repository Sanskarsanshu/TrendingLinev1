import { Global, Module } from "@nestjs/common";
import { NotificationsService } from "./notifications.service";
import { WebhooksController } from "./webhooks.controller";

@Global()
@Module({
  controllers: [WebhooksController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
