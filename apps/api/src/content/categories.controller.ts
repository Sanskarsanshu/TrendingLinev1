import { Controller, Get, Inject, Param, Query } from "@nestjs/common";
import { Public } from "../common/decorators/auth.decorators";
import { ContentService } from "./content.service";

@Controller("categories")
export class CategoriesController {
  constructor(
    @Inject(ContentService) private readonly contentService: ContentService,
  ) {}

  @Public()
  @Get()
  listCategories() {
    return this.contentService.listCategories();
  }

  @Public()
  @Get(":slug")
  getCategoryBySlug(
    @Param("slug") slug: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.contentService.getCategoryBySlug(slug, page, limit);
  }
}
