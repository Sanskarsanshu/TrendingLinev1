import { Module } from "@nestjs/common";
import { NotificationsModule } from "../notifications/notifications.module";
import { BackgroundWorkerService } from "./background-worker.service";
import { EmailTransportService } from "./email-transport.service";

@Module({
  imports: [NotificationsModule],
  providers: [EmailTransportService, BackgroundWorkerService],
  exports: [EmailTransportService, BackgroundWorkerService],
})
export class WorkersModule {}
