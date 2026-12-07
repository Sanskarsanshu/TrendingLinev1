import { Module } from "@nestjs/common";
import { ArticlesController } from "./articles.controller";
import { CategoriesController } from "./categories.controller";
import { ContentService } from "./content.service";
import { CreatorsController } from "./creators.controller";
import { SearchController } from "./search.controller";

@Module({
  controllers: [
    ArticlesController,
    CategoriesController,
    CreatorsController,
    SearchController,
  ],
  providers: [ContentService],
  exports: [ContentService],
})
export class ContentModule {}
