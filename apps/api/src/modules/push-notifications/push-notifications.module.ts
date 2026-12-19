import { Global, Module } from "@nestjs/common";
import { PushDeliveryService } from "./push-delivery.service";
import { PushNotificationsController } from "./push-notifications.controller";
import { PushNotificationsService } from "./push-notifications.service";
import { PushSubscriptionService } from "./push-subscription.service";

@Global()
@Module({
  controllers: [PushNotificationsController],
  providers: [
    PushSubscriptionService,
    PushDeliveryService,
    PushNotificationsService,
  ],
  exports: [
    PushSubscriptionService,
    PushDeliveryService,
    PushNotificationsService,
  ],
})
export class PushNotificationsModule {}
