import { Module } from "@nestjs/common";
import { MediaModule } from "../media/media.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { EditorController } from "./editor.controller";
import { EditorService } from "./editor.service";

@Module({
  imports: [NotificationsModule, MediaModule],
  controllers: [EditorController],
  providers: [EditorService],
  exports: [EditorService],
})
export class EditorModule {}
