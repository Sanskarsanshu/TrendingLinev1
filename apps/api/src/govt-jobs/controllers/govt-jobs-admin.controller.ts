import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  CurrentUser,
  Roles,
  type AuthenticatedPrincipal,
} from "../../common/decorators/auth.decorators";
import { CsrfGuard } from "../../common/guards/csrf.guard";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import {
  CreateGovtNoticeSchema,
  CreateGovtSourceSchema,
  RejectGovtNoticeSchema,
  UpdateGovtNoticeSchema,
  UpdateGovtSourceSchema,
  VerifyGovtNoticeSchema,
  type CreateGovtNoticeDto,
  type CreateGovtSourceDto,
  type RejectGovtNoticeDto,
  type UpdateGovtNoticeDto,
  type UpdateGovtSourceDto,
  type VerifyGovtNoticeDto,
} from "../dto/govt-jobs.dto";
import { GovtJobsSyncService } from "../services/govt-jobs-sync.service";
import { GovtJobsService } from "../services/govt-jobs.service";

@Controller("admin/govt-jobs")
@Roles("SUPER_ADMIN", "EDITOR")
export class GovtJobsAdminController {
  constructor(
    @Inject(GovtJobsService) private readonly govtJobsService: GovtJobsService,
    @Inject(GovtJobsSyncService)
    private readonly syncService: GovtJobsSyncService,
  ) {}

  @Get("overview")
  getOverview() {
    return this.govtJobsService.getAdminOverview();
  }

  @Get("sources")
  listSources() {
    return this.govtJobsService.listAllSources();
  }

  @Roles("SUPER_ADMIN")
  @UseGuards(CsrfGuard)
  @Post("sources")
  createSource(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(CreateGovtSourceSchema)) dto: CreateGovtSourceDto,
  ) {
    return this.govtJobsService.createSource(principal.id, dto);
  }

  @Roles("SUPER_ADMIN")
  @UseGuards(CsrfGuard)
  @Patch("sources/:id")
  updateSource(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateGovtSourceSchema)) dto: UpdateGovtSourceDto,
  ) {
    return this.govtJobsService.updateSource(principal.id, id, dto);
  }

  @Roles("SUPER_ADMIN")
  @UseGuards(CsrfGuard)
  @Post("sync")
  @HttpCode(HttpStatus.OK)
  triggerFullSync(@Query("force") force?: string) {
    return this.syncService.syncAllSources({
      triggeredBy: "ADMIN_MANUAL",
      onlyDue: false,
      force: force === "true",
    });
  }

  @Roles("SUPER_ADMIN")
  @UseGuards(CsrfGuard)
  @Post("sources/:id/sync")
  @HttpCode(HttpStatus.OK)
  triggerSingleSourceSync(@Param("id", ParseUUIDPipe) id: string) {
    return this.syncService.syncSourceById(id, { triggeredBy: "ADMIN_MANUAL" });
  }

  @Get("sync-runs")
  listSyncRuns(@Query("limit") limit?: string) {
    const parsed = limit ? Math.min(100, Math.max(1, Number(limit))) : 30;
    return this.govtJobsService.listSyncRuns(parsed);
  }

  @Get("raw-items")
  listRawItems(@Query("limit") limit?: string) {
    const parsed = limit ? Math.min(100, Math.max(1, Number(limit))) : 40;
    return this.govtJobsService.listRawItems(parsed);
  }

  @UseGuards(CsrfGuard)
  @Post()
  createNotice(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(CreateGovtNoticeSchema)) dto: CreateGovtNoticeDto,
  ) {
    return this.govtJobsService.createManualNotice(principal.id, dto);
  }

  @UseGuards(CsrfGuard)
  @Patch(":id")
  updateNotice(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateGovtNoticeSchema)) dto: UpdateGovtNoticeDto,
  ) {
    return this.govtJobsService.updateNotice(principal.id, id, dto);
  }

  @UseGuards(CsrfGuard)
  @Post(":id/verify")
  @HttpCode(HttpStatus.OK)
  verifyNotice(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(VerifyGovtNoticeSchema)) dto: VerifyGovtNoticeDto,
  ) {
    return this.govtJobsService.verifyNotice(principal.id, id, dto);
  }

  @UseGuards(CsrfGuard)
  @Post(":id/pin")
  @HttpCode(HttpStatus.OK)
  togglePin(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.govtJobsService.togglePin(principal.id, id);
  }

  @UseGuards(CsrfGuard)
  @Post(":id/reject")
  @HttpCode(HttpStatus.OK)
  rejectNotice(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(RejectGovtNoticeSchema)) dto: RejectGovtNoticeDto,
  ) {
    return this.govtJobsService.rejectNotice(principal.id, id, dto);
  }
}
