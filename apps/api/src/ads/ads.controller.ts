import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import {
  CurrentUser,
  OptionalAuth,
  Public,
  type AuthenticatedPrincipal,
} from "../common/decorators/auth.decorators";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import {
  AdsService,
  RecordAdEventSchema,
  type RecordAdEventDto,
} from "./ads.service";

@Controller("ads")
export class AdsController {
  constructor(@Inject(AdsService) private readonly adsService: AdsService) {}

  @Public()
  @Get("placements/:slot")
  getPlacement(@Param("slot") slot: string) {
    return this.adsService.getActivePlacement(slot);
  }

  @OptionalAuth()
  @Post(":id/events")
  @HttpCode(HttpStatus.OK)
  recordEvent(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(RecordAdEventSchema)) dto: RecordAdEventDto,
    @CurrentUser() user?: AuthenticatedPrincipal,
  ) {
    return this.adsService.recordEvent(id, dto, user);
  }
}
