import { Controller, Get } from "@nestjs/common";
import { Public } from "../common/decorators/auth.decorators";

@Controller("health")
export class HealthController {
  @Public()
  @Get()
  getHealth() {
    return {
      status: "ok",
      service: "trendinglines-api",
      timestamp: new Date().toISOString(),
    };
  }
}
