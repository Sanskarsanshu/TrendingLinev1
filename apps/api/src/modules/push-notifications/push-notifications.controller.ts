import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import {
  CurrentUser,
  Public,
  Roles,
  type AuthenticatedPrincipal,
} from "../../common/decorators/auth.decorators";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import {
  RegisterPushSubscriptionSchema,
  UnsubscribePushSchema,
  UpdatePushPreferencesSchema,
  type RegisterPushSubscriptionDto,
  type UnsubscribePushDto,
  type UpdatePushPreferencesDto,
} from "./dto/push-notifications.dto";
import { PushDeliveryService } from "./push-delivery.service";
import { PushSubscriptionService } from "./push-subscription.service";

@Controller("push")
export class PushNotificationsController {
  constructor(
    @Inject(PushSubscriptionService)
    private readonly subscriptionService: PushSubscriptionService,
    @Inject(PushDeliveryService)
    private readonly deliveryService: PushDeliveryService,
  ) {}

  @Public()
  @Get("config")
  getPublicConfig() {
    return this.deliveryService.getPublicConfig();
  }

  @Roles("READER")
  @Post("subscribe")
  @HttpCode(HttpStatus.OK)
  registerSubscription(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(RegisterPushSubscriptionSchema))
    dto: RegisterPushSubscriptionDto,
    @Req() req: Request,
  ) {
    const userAgent =
      typeof req.headers["user-agent"] === "string"
        ? req.headers["user-agent"]
        : null;
    return this.subscriptionService.registerSubscription(
      user.id,
      dto,
      userAgent,
    );
  }

  @Roles("READER")
  @Delete("unsubscribe")
  @HttpCode(HttpStatus.OK)
  unsubscribe(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(UnsubscribePushSchema))
    dto: UnsubscribePushDto,
  ) {
    return this.subscriptionService.unsubscribeEndpoint(user.id, dto.endpoint);
  }

  @Roles("READER")
  @Get("status")
  getStatus(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.subscriptionService.getStatus(
      user.id,
      this.deliveryService.isConfigured(),
    );
  }

  @Roles("READER")
  @Patch("preferences")
  updatePreferences(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(UpdatePushPreferencesSchema))
    dto: UpdatePushPreferencesDto,
  ) {
    return this.subscriptionService.updatePreferences(user.id, dto);
  }

  @Roles("READER")
  @Delete("devices/:id")
  @HttpCode(HttpStatus.OK)
  removeDevice(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) deviceId: string,
  ) {
    return this.subscriptionService.removeDeviceById(user.id, deviceId);
  }

  @Roles("READER")
  @Delete("devices")
  @HttpCode(HttpStatus.OK)
  removeAllDevices(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.subscriptionService.removeAllDevices(user.id);
  }
}
