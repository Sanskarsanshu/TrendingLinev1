import { Module } from "@nestjs/common";
import { MediaModule } from "../media/media.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { AuditorController } from "./auditor.controller";
import { AuditorService } from "./auditor.service";

@Module({
  imports: [NotificationsModule, MediaModule],
  controllers: [AuditorController],
  providers: [AuditorService],
  exports: [AuditorService],
})
export class AuditorModule {}
