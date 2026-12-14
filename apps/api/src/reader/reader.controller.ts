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
} from "@nestjs/common";
import {
  CurrentUser,
  Public,
  Roles,
  type AuthenticatedPrincipal,
} from "../common/decorators/auth.decorators";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import {
  CategorySubscriptionSchema,
  CreatorSubscriptionSchema,
  NewsletterSubscribeSchema,
  NotificationPreferenceSchema,
  UpdateInterestsSchema,
  UpdateProfileSchema,
  UploadAvatarSchema,
  type CategorySubscriptionDto,
  type CreatorSubscriptionDto,
  type NewsletterSubscribeDto,
  type NotificationPreferenceDto,
  type UpdateInterestsDto,
  type UpdateProfileDto,
  type UploadAvatarDto,
} from "./reader.dto";
import { ReaderService } from "./reader.service";

@Controller()
export class ReaderController {
  constructor(
    @Inject(ReaderService) private readonly readerService: ReaderService,
  ) {}

  @Get("users/me/profile")
  getProfile(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.readerService.getProfile(user.id);
  }

  @Patch("users/me/profile")
  updateProfile(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(UpdateProfileSchema)) dto: UpdateProfileDto,
  ) {
    return this.readerService.updateProfile(user.id, dto);
  }

  @Post("users/me/avatar")
  uploadAvatar(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(UploadAvatarSchema)) dto: UploadAvatarDto,
  ) {
    return this.readerService.uploadAvatar(user.id, dto);
  }

  @Roles("READER")
  @Get("users/me/interests")
  getInterests(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.readerService.getInterests(user.id);
  }

  @Roles("READER")
  @Put("users/me/interests")
  replaceInterests(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(UpdateInterestsSchema))
    dto: UpdateInterestsDto,
  ) {
    return this.readerService.replaceInterests(user.id, dto);
  }

  @Get("users/me/bookmarks")
  listBookmarks(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.readerService.listBookmarks(user.id, page, limit);
  }

  @Get("users/me/history")
  listHistory(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.readerService.listHistory(user.id, page, limit);
  }

  @Get("users/me/comments")
  listMyComments(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.readerService.listMyComments(user.id, page, limit);
  }

  @Get("users/me/sessions")
  listSessions(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.readerService.listSessions(user.id);
  }

  @Delete("users/me/sessions/:id")
  revokeSession(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.readerService.revokeSession(user.id, id);
  }

  @Get("users/me/subscriptions")
  getSubscriptions(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.readerService.getSubscriptions(user.id);
  }

  @Roles("READER")
  @Post("subscriptions/categories")
  @HttpCode(HttpStatus.OK)
  subscribeCategory(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(CategorySubscriptionSchema))
    dto: CategorySubscriptionDto,
  ) {
    return this.readerService.subscribeCategory(user.id, dto.categoryId);
  }

  @Roles("READER")
  @Delete("subscriptions/categories/:categoryId")
  unsubscribeCategory(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param("categoryId", ParseUUIDPipe) categoryId: string,
  ) {
    return this.readerService.unsubscribeCategory(user.id, categoryId);
  }

  @Roles("READER")
  @Post("subscriptions/creators")
  @HttpCode(HttpStatus.OK)
  subscribeCreator(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(CreatorSubscriptionSchema))
    dto: CreatorSubscriptionDto,
  ) {
    return this.readerService.subscribeCreator(user.id, dto.creatorId);
  }

  @Roles("READER")
  @Delete("subscriptions/creators/:creatorId")
  unsubscribeCreator(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param("creatorId", ParseUUIDPipe) creatorId: string,
  ) {
    return this.readerService.unsubscribeCreator(user.id, creatorId);
  }

  @Patch("users/me/notification-preferences")
  updateNotificationPreference(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(NotificationPreferenceSchema))
    dto: NotificationPreferenceDto,
  ) {
    return this.readerService.updateNotificationPreference(user.id, dto);
  }

  @Get("users/me/notifications")
  listNotifications(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.readerService.listNotifications(user.id, page, limit);
  }

  @Patch("users/me/notifications/read-all")
  markAllNotificationsRead(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.readerService.markAllNotificationsRead(user.id);
  }

  @Patch("users/me/notifications/:id/read")
  markNotificationRead(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.readerService.markNotificationRead(user.id, id);
  }

  @Delete("users/me/notifications/:id")
  deleteNotification(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.readerService.deleteNotification(user.id, id);
  }

  @Public()
  @Get("email/unsubscribe")
  unsubscribeBySignedToken(@Query("token") token: string) {
    return this.readerService.unsubscribeBySignedToken(token ?? "");
  }

  @Roles("READER")
  @Delete("users/me")
  @HttpCode(HttpStatus.OK)
  deleteMyAccount(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.readerService.anonymizeReaderAccount(user.id);
  }

  @Public()
  @Post("newsletter/subscribe")
  @HttpCode(HttpStatus.OK)
  subscribeNewsletter(
    @Body(new ZodValidationPipe(NewsletterSubscribeSchema))
    dto: NewsletterSubscribeDto,
  ) {
    return this.readerService.subscribeNewsletter(dto.email);
  }
}
