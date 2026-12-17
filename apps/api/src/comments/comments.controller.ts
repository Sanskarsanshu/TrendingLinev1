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
  Query,
} from "@nestjs/common";
import {
  CurrentUser,
  OptionalAuth,
  type AuthenticatedPrincipal,
} from "../common/decorators/auth.decorators";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import {
  CreateCommentSchema,
  ReportCommentSchema,
  UpdateCommentSchema,
  type CreateCommentDto,
  type ReportCommentDto,
  type UpdateCommentDto,
} from "./comments.dto";
import { CommentsService } from "./comments.service";

@Controller()
export class CommentsController {
  constructor(
    @Inject(CommentsService) private readonly commentsService: CommentsService,
  ) {}

  @OptionalAuth()
  @Get("articles/:id/comments")
  listArticleComments(
    @Param("id", ParseUUIDPipe) id: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @CurrentUser() user?: AuthenticatedPrincipal,
  ) {
    return this.commentsService.listArticleComments(id, page, limit, user?.id);
  }

  @Post("articles/:id/comments")
  createComment(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(CreateCommentSchema)) dto: CreateCommentDto,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.commentsService.createComment(id, user.id, dto);
  }

  @Post("comments/:id/replies")
  replyToComment(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(CreateCommentSchema)) dto: CreateCommentDto,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.commentsService.replyToComment(id, user.id, dto);
  }

  @Patch("comments/:id")
  updateComment(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateCommentSchema)) dto: UpdateCommentDto,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.commentsService.updateComment(id, user.id, dto);
  }

  @Delete("comments/:id")
  deleteComment(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.commentsService.deleteComment(id, user);
  }

  @Post("comments/:id/like")
  @HttpCode(HttpStatus.OK)
  toggleLike(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.commentsService.toggleLike(id, user.id);
  }

  @Post("comments/:id/reports")
  reportComment(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ReportCommentSchema)) dto: ReportCommentDto,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.commentsService.reportComment(id, user.id, dto);
  }
}
