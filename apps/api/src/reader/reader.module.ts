import { Module } from "@nestjs/common";
import { MediaModule } from "../media/media.module";
import { ReaderController } from "./reader.controller";
import { ReaderService } from "./reader.service";

@Module({
  imports: [MediaModule],
  controllers: [ReaderController],
  providers: [ReaderService],
  exports: [ReaderService],
})
export class ReaderModule {}
