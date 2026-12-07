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
  Query,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import {
  CurrentUser,
  OptionalAuth,
  Public,
  type AuthenticatedPrincipal,
} from "../common/decorators/auth.decorators";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import {
  RecordArticleViewSchema,
  ReportArticleSchema,
  type RecordArticleViewDto,
  type ReportArticleDto,
} from "./content.dto";
import { ContentService } from "./content.service";

@Controller("articles")
export class ArticlesController {
  constructor(
    @Inject(ContentService) private readonly contentService: ContentService,
  ) {}

  @Public()
  @Get()
  listArticles(
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("category") category?: string,
    @Query("tag") tag?: string,
    @Query("authorId") authorId?: string,
    @Query("sort") sort?: string,
  ) {
    return this.contentService.listArticles({
      page,
      limit,
      category,
      tag,
      authorId,
      sort,
    });
  }

  @Public()
  @Get("trending")
  listTrending(@Query("limit") limit?: string) {
    return this.contentService.listTrending(limit);
  }

  @OptionalAuth()
  @Get("recommended")
  listRecommended(
    @CurrentUser() user?: AuthenticatedPrincipal,
    @Query("limit") limit?: string,
  ) {
    return this.contentService.listRecommended(user, limit);
  }

  @OptionalAuth()
  @Get(":slug")
  getArticleBySlug(
    @Param("slug") slug: string,
    @CurrentUser() user?: AuthenticatedPrincipal,
  ) {
    return this.contentService.getArticleBySlug(slug, user);
  }

  @OptionalAuth()
  @Post(":id/view")
  @HttpCode(HttpStatus.OK)
  recordView(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(RecordArticleViewSchema))
    dto: RecordArticleViewDto,
    @Req() req: Request,
    @CurrentUser() user?: AuthenticatedPrincipal,
  ) {
    return this.contentService.recordView(id, dto, user, req.ip);
  }

  @Post(":id/like")
  @HttpCode(HttpStatus.OK)
  toggleLike(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.contentService.toggleLike(id, user.id);
  }

  @Post(":id/bookmark")
  @HttpCode(HttpStatus.OK)
  toggleBookmark(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.contentService.toggleBookmark(id, user.id);
  }

  @Post(":id/reports")
  reportArticle(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ReportArticleSchema)) dto: ReportArticleDto,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.contentService.reportArticle(id, user.id, dto);
  }
}
