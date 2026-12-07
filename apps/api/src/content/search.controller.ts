import { Controller, Get, Inject, Query } from "@nestjs/common";
import { Public } from "../common/decorators/auth.decorators";
import { ContentService } from "./content.service";

@Controller("search")
export class SearchController {
  constructor(
    @Inject(ContentService) private readonly contentService: ContentService,
  ) {}

  @Public()
  @Get()
  search(
    @Query("q") q?: string,
    @Query("category") category?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.contentService.searchArticles({ q, category, page, limit });
  }
}
