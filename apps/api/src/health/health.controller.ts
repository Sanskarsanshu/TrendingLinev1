import { Controller, Get, Inject, Optional } from "@nestjs/common";
import { Public } from "../common/decorators/auth.decorators";
import { PrismaService } from "../prisma/prisma.service";

@Controller("health")
export class HealthController {
  constructor(
    @Optional() @Inject(PrismaService) private readonly prisma?: PrismaService,
  ) {}

  @Public()
  @Get()
  async getHealth() {
    if (!this.prisma) {
      return {
        status: "ok",
        service: "trendinglines-api",
        database: "not_configured",
        timestamp: new Date().toISOString(),
      };
    }

    const db = await this.prisma.ping();
    return {
      status: db.connected ? "ok" : "degraded",
      service: "trendinglines-api",
      database: db.connected ? "connected" : "unreachable",
      latencyMs: db.latencyMs,
      timestamp: new Date().toISOString(),
    };
  }
}
