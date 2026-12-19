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
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Request } from "express";
import { MAX_VIDEO_UPLOAD_BYTES } from "../media/video-magic";
import {
  CurrentUser,
  RequirePermissions,
  Roles,
  type AuthenticatedPrincipal,
} from "../common/decorators/auth.decorators";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import {
  EditorReplyCommentSchema,
  CreateArticleSchema,
  CreateModerationCaseSchema,
  ModerateCommentSchema,
  RegisterMediaAssetSchema,
  ScheduleArticleSchema,
  UpdateArticleSchema,
  UploadMediaFileSchema,
  type EditorReplyCommentDto,
  type CreateArticleDto,
  type CreateModerationCaseDto,
  type ModerateCommentDto,
  type RegisterMediaAssetDto,
  type ScheduleArticleDto,
  type UpdateArticleDto,
  type UploadMediaFileDto,
} from "./editor.dto";
import { EditorService } from "./editor.service";

@Roles("EDITOR", "SUPER_ADMIN")
@Controller("editor")
export class EditorController {
  constructor(
    @Inject(EditorService) private readonly editorService: EditorService,
  ) {}

  @RequirePermissions("analytics:view_own")
  @Get("dashboard")
  getDashboard(@CurrentUser() principal: AuthenticatedPrincipal) {
    return this.editorService.getDashboard(principal);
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
    return this.editorService.listArticles(principal, {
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
    return this.editorService.createArticle(principal, dto, req.ip);
  }

  @RequirePermissions("article:create")
  @Get("articles/:id")
  getArticle(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.editorService.getArticle(principal, id);
  }

  @RequirePermissions("article:edit_own")
  @Patch("articles/:id")
  updateArticle(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateArticleSchema)) dto: UpdateArticleDto,
    @Req() req: Request,
  ) {
    return this.editorService.updateArticle(principal, id, dto, req.ip);
  }

  @RequirePermissions("article:create")
  @Get("articles/:id/revisions")
  listRevisions(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.editorService.listRevisions(principal, id);
  }

  @RequirePermissions("article:publish")
  @Post("articles/:id/publish")
  @HttpCode(HttpStatus.OK)
  publishArticle(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.editorService.publishArticle(principal, id, req.ip);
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
    return this.editorService.scheduleArticle(principal, id, dto, req.ip);
  }

  @RequirePermissions("article:unpublish_own")
  @Post("articles/:id/unpublish")
  @HttpCode(HttpStatus.OK)
  unpublishArticle(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.editorService.unpublishArticle(principal, id, req.ip);
  }

  @RequirePermissions("article:create")
  @Get("media")
  listMedia(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.editorService.listMedia(principal, page, limit);
  }

  @RequirePermissions("article:create")
  @Post("media/upload")
  registerMediaAsset(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(RegisterMediaAssetSchema))
    dto: RegisterMediaAssetDto,
  ) {
    return this.editorService.registerMediaAsset(principal, dto);
  }

  @RequirePermissions("article:create")
  @Post("media/upload-file")
  uploadMediaFile(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(UploadMediaFileSchema)) dto: UploadMediaFileDto,
  ) {
    return this.editorService.uploadMediaFile(principal, dto);
  }

  @RequirePermissions("article:create")
  @Post("media/upload-video")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: MAX_VIDEO_UPLOAD_BYTES },
    }),
  )
  uploadVideoFile(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @UploadedFile()
    file:
      | {
          buffer: Buffer;
          originalname: string;
          mimetype: string;
          size: number;
        }
      | undefined,
    @Body("caption") caption?: string,
    @Body("altText") altText?: string,
  ) {
    return this.editorService.uploadVideoFile(principal, file, {
      caption,
      altText,
    });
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
    return this.editorService.listScopedComments(principal, {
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
    @Body(new ZodValidationPipe(EditorReplyCommentSchema))
    dto: EditorReplyCommentDto,
  ) {
    return this.editorService.replyToScopedComment(principal, id, dto);
  }

  @RequirePermissions("comment:moderate_assigned")
  @Patch("comments/:id/moderation")
  moderateComment(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ModerateCommentSchema)) dto: ModerateCommentDto,
    @Req() req: Request,
  ) {
    return this.editorService.moderateComment(principal, id, dto, req.ip);
  }

  @RequirePermissions("moderation_case:create")
  @Post("moderation-cases")
  createModerationCase(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(CreateModerationCaseSchema))
    dto: CreateModerationCaseDto,
    @Req() req: Request,
  ) {
    return this.editorService.createModerationCase(principal, dto, req.ip);
  }

  @RequirePermissions("moderation_case:create")
  @Get("moderation-cases")
  listModerationCases(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.editorService.listModerationCases(principal, page, limit);
  }

  @RequirePermissions("analytics:view_own")
  @Get("analytics")
  getAnalytics(@CurrentUser() principal: AuthenticatedPrincipal) {
    return this.editorService.getAnalytics(principal);
  }
}
