import { Module } from "@nestjs/common";
import { GovtJobsModule } from "../govt-jobs/govt-jobs.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { BackgroundWorkerService } from "./background-worker.service";
import { EmailTransportService } from "./email-transport.service";

@Module({
  imports: [NotificationsModule, GovtJobsModule],
  providers: [EmailTransportService, BackgroundWorkerService],
  exports: [EmailTransportService, BackgroundWorkerService],
})
export class WorkersModule {}
