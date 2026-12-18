import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { GovtJobsAdminController } from "./controllers/govt-jobs-admin.controller";
import { GovtJobsController } from "./controllers/govt-jobs.controller";
import { GovtJobsClassificationService } from "./services/govt-jobs-classification.service";
import { GovtJobsNotificationService } from "./services/govt-jobs-notification.service";
import { GovtJobsSyncService } from "./services/govt-jobs-sync.service";
import { GovtJobsVerificationService } from "./services/govt-jobs-verification.service";
import { GovtJobsService } from "./services/govt-jobs.service";

@Module({
  imports: [AuditModule, NotificationsModule],
  controllers: [GovtJobsController, GovtJobsAdminController],
  providers: [
    GovtJobsClassificationService,
    GovtJobsVerificationService,
    GovtJobsNotificationService,
    GovtJobsSyncService,
    GovtJobsService,
  ],
  exports: [GovtJobsSyncService, GovtJobsNotificationService, GovtJobsService],
})
export class GovtJobsModule {}
