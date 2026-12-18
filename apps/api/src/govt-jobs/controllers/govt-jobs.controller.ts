import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import {
  CurrentUser,
  Public,
  type AuthenticatedPrincipal,
} from "../../common/decorators/auth.decorators";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import {
  GovtSubscriptionSchema,
  type GovtSubscriptionDto,
} from "../dto/govt-jobs.dto";
import { GovtJobsService } from "../services/govt-jobs.service";

@Controller("govt-jobs")
export class GovtJobsController {
  constructor(
    @Inject(GovtJobsService) private readonly govtJobsService: GovtJobsService,
  ) {}

  @Public()
  @Get("board")
  getBoard() {
    return this.govtJobsService.getBoard();
  }

  @Public()
  @Get("departments")
  getDepartments() {
    return this.govtJobsService.getDepartments();
  }

  @Public()
  @Get("categories")
  getCategories() {
    return this.govtJobsService.getDepartments();
  }

  @Public()
  @Get("calendar")
  getCalendar(
    @Query("department") department?: string,
    @Query("state") state?: string,
  ) {
    return this.govtJobsService.getCalendar({ department, state });
  }

  @Public()
  @Get("sources")
  getSources() {
    return this.govtJobsService.getPublicSources();
  }

  @Get("subscriptions")
  listSubscriptions(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.govtJobsService.listUserSubscriptions(user.id);
  }

  @Post("subscriptions")
  @HttpCode(HttpStatus.OK)
  updateSubscription(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(GovtSubscriptionSchema)) dto: GovtSubscriptionDto,
  ) {
    return this.govtJobsService.upsertUserSubscription(user.id, dto);
  }

  @Public()
  @Get()
  listNotices(
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("type") type?: string,
    @Query("department") department?: string,
    @Query("state") state?: string,
    @Query("verificationStatus") verificationStatus?: string,
    @Query("closingSoon") closingSoon?: string,
    @Query("q") q?: string,
  ) {
    return this.govtJobsService.listNotices({
      page,
      limit,
      type,
      department,
      state,
      verificationStatus,
      closingSoon,
      q,
    });
  }

  @Public()
  @Get(":slug")
  getNoticeBySlug(@Param("slug") slug: string) {
    return this.govtJobsService.getNoticeBySlug(slug);
  }
}
