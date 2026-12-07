import { Controller, Get, Inject, Param, ParseUUIDPipe } from "@nestjs/common";
import { Public } from "../common/decorators/auth.decorators";
import { ContentService } from "./content.service";

@Controller("creators")
export class CreatorsController {
  constructor(
    @Inject(ContentService) private readonly contentService: ContentService,
  ) {}

  @Public()
  @Get(":id")
  getCreatorProfile(@Param("id", ParseUUIDPipe) id: string) {
    return this.contentService.getCreatorProfile(id);
  }
}
