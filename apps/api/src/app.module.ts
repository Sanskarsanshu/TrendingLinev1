import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AdminModule } from "./admin/admin.module";
import { AdsModule } from "./ads/ads.module";
import { AuditModule } from "./audit/audit.module";
import { EditorModule } from "./editor/editor.module";
import { AuthModule } from "./auth/auth.module";
import { CommentsModule } from "./comments/comments.module";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard";
import { MfaGuard } from "./common/guards/mfa.guard";
import { PermissionsGuard } from "./common/guards/permissions.guard";
import { RolesGuard } from "./common/guards/roles.guard";
import { ContentModule } from "./content/content.module";
import { HealthController } from "./health/health.controller";
import { EmailModule } from "./email/email.module";
import { GovtJobsModule } from "./govt-jobs/govt-jobs.module";
import { MediaModule } from "./media/media.module";
import { PushNotificationsModule } from "./modules/push-notifications/push-notifications.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { PrismaModule } from "./prisma/prisma.module";
import { ReaderModule } from "./reader/reader.module";
import { WorkersModule } from "./workers/workers.module";

@Module({
  imports: [
    PrismaModule,
    AuditModule,
    EmailModule,
    AuthModule,
    AdminModule,
    ContentModule,
    CommentsModule,
    NotificationsModule,
    PushNotificationsModule,
    GovtJobsModule,
    ReaderModule,
    EditorModule,
    AdsModule,
    MediaModule,
    WorkersModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_GUARD, useClass: MfaGuard },
  ],
})
export class AppModule {}
