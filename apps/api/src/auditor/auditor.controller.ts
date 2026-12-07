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
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import {
  CurrentUser,
  RequirePermissions,
  Roles,
  type AuthenticatedPrincipal,
} from "../common/decorators/auth.decorators";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import {
  AuditorReplyCommentSchema,
  CreateArticleSchema,
  CreateModerationCaseSchema,
  ModerateCommentSchema,
  RegisterMediaAssetSchema,
  ScheduleArticleSchema,
  UpdateArticleSchema,
  UploadMediaFileSchema,
  type AuditorReplyCommentDto,
  type CreateArticleDto,
  type CreateModerationCaseDto,
  type ModerateCommentDto,
  type RegisterMediaAssetDto,
  type ScheduleArticleDto,
  type UpdateArticleDto,
  type UploadMediaFileDto,
} from "./auditor.dto";
import { AuditorService } from "./auditor.service";

@Roles("AUDITOR", "SUPER_ADMIN")
@Controller("auditor")
export class AuditorController {
  constructor(
    @Inject(AuditorService) private readonly auditorService: AuditorService,
  ) {}

  @RequirePermissions("analytics:view_own")
  @Get("dashboard")
  getDashboard(@CurrentUser() principal: AuthenticatedPrincipal) {
    return this.auditorService.getDashboard(principal);
  }

  @RequirePermissions("article:create")
  @Get("articles")
  listArticles(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Query("status") status?: string,
    @Query("categoryId") categoryId?: string,
    @Query("search") search?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.auditorService.listArticles(principal, {
      status,
      categoryId,
      search,
      page,
      limit,
    });
  }

  @RequirePermissions("article:create")
  @Post("articles")
  createArticle(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(CreateArticleSchema)) dto: CreateArticleDto,
    @Req() req: Request,
  ) {
    return this.auditorService.createArticle(principal, dto, req.ip);
  }

  @RequirePermissions("article:create")
  @Get("articles/:id")
  getArticle(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.auditorService.getArticle(principal, id);
  }

  @RequirePermissions("article:edit_own")
  @Patch("articles/:id")
  updateArticle(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateArticleSchema)) dto: UpdateArticleDto,
    @Req() req: Request,
  ) {
    return this.auditorService.updateArticle(principal, id, dto, req.ip);
  }

  @RequirePermissions("article:create")
  @Get("articles/:id/revisions")
  listRevisions(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.auditorService.listRevisions(principal, id);
  }

  @RequirePermissions("article:publish")
  @Post("articles/:id/publish")
  @HttpCode(HttpStatus.OK)
  publishArticle(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.auditorService.publishArticle(principal, id, req.ip);
  }

  @RequirePermissions("article:schedule")
  @Post("articles/:id/schedule")
  @HttpCode(HttpStatus.OK)
  scheduleArticle(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ScheduleArticleSchema)) dto: ScheduleArticleDto,
    @Req() req: Request,
  ) {
    return this.auditorService.scheduleArticle(principal, id, dto, req.ip);
  }

  @RequirePermissions("article:unpublish_own")
  @Post("articles/:id/unpublish")
  @HttpCode(HttpStatus.OK)
  unpublishArticle(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.auditorService.unpublishArticle(principal, id, req.ip);
  }

  @RequirePermissions("article:create")
  @Get("media")
  listMedia(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.auditorService.listMedia(principal, page, limit);
  }

  @RequirePermissions("article:create")
  @Post("media/upload")
  registerMediaAsset(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(RegisterMediaAssetSchema))
    dto: RegisterMediaAssetDto,
  ) {
    return this.auditorService.registerMediaAsset(principal, dto);
  }

  @RequirePermissions("article:create")
  @Post("media/upload-file")
  uploadMediaFile(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(UploadMediaFileSchema)) dto: UploadMediaFileDto,
  ) {
    return this.auditorService.uploadMediaFile(principal, dto);
  }

  @RequirePermissions("comment:moderate_assigned")
  @Get("comments")
  listScopedComments(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Query("status") status?: string,
    @Query("articleId") articleId?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.auditorService.listScopedComments(principal, {
      status,
      articleId,
      page,
      limit,
    });
  }

  @RequirePermissions("comment:moderate_assigned")
  @Post("comments/:id/reply")
  replyToScopedComment(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AuditorReplyCommentSchema))
    dto: AuditorReplyCommentDto,
  ) {
    return this.auditorService.replyToScopedComment(principal, id, dto);
  }

  @RequirePermissions("comment:moderate_assigned")
  @Patch("comments/:id/moderation")
  moderateComment(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ModerateCommentSchema)) dto: ModerateCommentDto,
    @Req() req: Request,
  ) {
    return this.auditorService.moderateComment(principal, id, dto, req.ip);
  }

  @RequirePermissions("moderation_case:create")
  @Post("moderation-cases")
  createModerationCase(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(CreateModerationCaseSchema))
    dto: CreateModerationCaseDto,
    @Req() req: Request,
  ) {
    return this.auditorService.createModerationCase(principal, dto, req.ip);
  }

  @RequirePermissions("moderation_case:create")
  @Get("moderation-cases")
  listModerationCases(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.auditorService.listModerationCases(principal, page, limit);
  }

  @RequirePermissions("analytics:view_own")
  @Get("analytics")
  getAnalytics(@CurrentUser() principal: AuthenticatedPrincipal) {
    return this.auditorService.getAnalytics(principal);
  }
}
