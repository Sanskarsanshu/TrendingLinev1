import { Module } from "@nestjs/common";
import { NotificationsModule } from "../notifications/notifications.module";
import { AuditorController } from "./auditor.controller";
import { AuditorService } from "./auditor.service";

@Module({
  imports: [NotificationsModule],
  controllers: [AuditorController],
  providers: [AuditorService],
  exports: [AuditorService],
})
export class AuditorModule {}
