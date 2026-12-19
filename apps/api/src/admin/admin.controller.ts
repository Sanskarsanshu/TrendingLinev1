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
  Put,
  Query,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import {
  CurrentUser,
  RequireMfa,
  Roles,
  type AuthenticatedPrincipal,
} from "../common/decorators/auth.decorators";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import {
  AdminUpdateArticleSchema,
  BanReaderSchema,
  CategoryUpsertSchema,
  CreateAdvertisementSchema,
  CreateEditorSchema,
  CreateTagSchema,
  ResolveArticleReportSchema,
  ResolveCommentReportSchema,
  ResolveModerationCaseSchema,
  UpdateAdvertisementSchema,
  UpdateEditorPermissionsSchema,
  UpdateReaderStatusSchema,
  UpdateSettingsSchema,
  type AdminUpdateArticleDto,
  type BanReaderDto,
  type CategoryUpsertDto,
  type CreateAdvertisementDto,
  type CreateEditorDto,
  type CreateTagDto,
  type ResolveArticleReportDto,
  type ResolveCommentReportDto,
  type ResolveModerationCaseDto,
  type UpdateAdvertisementDto,
  type UpdateEditorPermissionsDto,
  type UpdateReaderStatusDto,
  type UpdateSettingsDto,
} from "./admin.dto";
import { AdminService } from "./admin.service";

@Roles("SUPER_ADMIN")
@RequireMfa()
@Controller("admin")
export class AdminController {
  constructor(
    @Inject(AdminService) private readonly adminService: AdminService,
  ) {}

  @Post("editors")
  createEditor(
    @Body(new ZodValidationPipe(CreateEditorSchema)) dto: CreateEditorDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.createEditor(dto, admin.id, req.ip);
  }

  @Get("editors")
  listEditors() {
    return this.adminService.listEditors();
  }

  @Patch("editors/:id/permissions")
  updateEditorPermissions(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateEditorPermissionsSchema))
    dto: UpdateEditorPermissionsDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.updateEditorPermissions(id, dto, admin.id, req.ip);
  }

  @Post("editors/:id/suspend")
  @HttpCode(HttpStatus.OK)
  suspendEditor(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.suspendEditor(id, admin.id, req.ip);
  }

  @Delete("editors/:id")
  @HttpCode(HttpStatus.OK)
  deleteEditor(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.deleteEditor(id, admin.id, req.ip);
  }

  @Get("users")
  listReaders(
    @Query("q") q?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.adminService.listReaders(
      q,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
  }

  @Patch("users/:id/status")
  updateReaderStatus(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateReaderStatusSchema))
    dto: UpdateReaderStatusDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.updateReaderStatus(id, dto, admin.id, req.ip);
  }

  @Post("users/:id/ban")
  @HttpCode(HttpStatus.OK)
  banReader(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(BanReaderSchema)) dto: BanReaderDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.banReader(id, dto, admin.id, req.ip);
  }

  @Post("users/:id/restore")
  @HttpCode(HttpStatus.OK)
  restoreReader(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.restoreReader(id, admin.id, req.ip);
  }

  @Get("audit-logs")
  listAuditLogs(
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.adminService.listAuditLogs(
      page ? Number(page) : 1,
      limit ? Number(limit) : 30,
    );
  }

  @Get("dashboard")
  getDashboard(@Query("range") range?: string) {
    return this.adminService.getDashboard(range);
  }

  @Get("articles")
  listArticles(
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("status") status?: string,
  ) {
    return this.adminService.listArticles(page, limit, status);
  }

  @Post("articles/distribute")
  @HttpCode(HttpStatus.OK)
  distributeArticles(
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.distributeArticlesByRbac(admin.id, req.ip);
  }

  @Patch("articles/:id")
  updateArticle(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminUpdateArticleSchema))
    dto: AdminUpdateArticleDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.updateArticle(id, dto, admin.id, req.ip);
  }

  @Post("articles/:id/revisions/:revId/restore")
  @HttpCode(HttpStatus.OK)
  restoreRevision(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("revId", ParseUUIDPipe) revId: string,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.restoreArticleRevision(id, revId, admin.id, req.ip);
  }

  @Post("categories")
  createCategory(
    @Body(new ZodValidationPipe(CategoryUpsertSchema)) dto: CategoryUpsertDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.createCategory(dto, admin.id, req.ip);
  }

  @Patch("categories/:id")
  updateCategory(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(CategoryUpsertSchema.partial()))
    dto: Partial<CategoryUpsertDto>,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.updateCategory(id, dto, admin.id, req.ip);
  }

  @Delete("categories/:id")
  deleteCategory(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.deleteCategory(id, admin.id, req.ip);
  }

  @Post("tags")
  createTag(
    @Body(new ZodValidationPipe(CreateTagSchema)) dto: CreateTagDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.createTag(dto, admin.id, req.ip);
  }

  @Delete("tags/:id")
  deleteTag(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.deleteTag(id, admin.id, req.ip);
  }

  @Get("moderation-cases")
  listModerationCases(
    @Query("status") status?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.adminService.listModerationCases(status, page, limit);
  }

  @Patch("moderation-cases/:id")
  resolveModerationCase(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ResolveModerationCaseSchema))
    dto: ResolveModerationCaseDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.resolveModerationCase(id, dto, admin.id, req.ip);
  }

  @Get("reports")
  listReaderReports() {
    return this.adminService.listReaderReports();
  }

  @Patch("comment-reports/:id")
  resolveCommentReport(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ResolveCommentReportSchema))
    dto: ResolveCommentReportDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.resolveCommentReport(id, dto, admin.id, req.ip);
  }

  @Patch("article-reports/:id")
  resolveArticleReport(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ResolveArticleReportSchema))
    dto: ResolveArticleReportDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.resolveArticleReport(id, dto, admin.id, req.ip);
  }

  @Get("advertisements")
  listAdvertisements() {
    return this.adminService.listAdvertisements();
  }

  @Post("advertisements")
  createAdvertisement(
    @Body(new ZodValidationPipe(CreateAdvertisementSchema))
    dto: CreateAdvertisementDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.createAdvertisement(dto, admin.id, req.ip);
  }

  @Patch("advertisements/:id")
  updateAdvertisement(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateAdvertisementSchema))
    dto: UpdateAdvertisementDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.updateAdvertisement(id, dto, admin.id, req.ip);
  }

  @Get("email-jobs")
  listEmailJobs(
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.adminService.listEmailJobs(page, limit);
  }

  @Get("settings")
  getSettings() {
    return this.adminService.getSettings();
  }

  @Put("settings")
  updateSettings(
    @Body(new ZodValidationPipe(UpdateSettingsSchema)) dto: UpdateSettingsDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.updateSettings(dto, admin.id, req.ip);
  }
}
