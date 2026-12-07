import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { AD_PLACEMENT_SLOTS, type AdPlacementSlot } from "@trendinglines/shared-types";
import { z } from "zod";
import type { AuthenticatedPrincipal } from "../common/decorators/auth.decorators";
import { PrismaService } from "../prisma/prisma.service";

export const RecordAdEventSchema = z.object({
  eventType: z.enum(["IMPRESSION", "CLICK"]),
});
export type RecordAdEventDto = z.infer<typeof RecordAdEventSchema>;

@Injectable()
export class AdsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async getActivePlacement(slot: string) {
    if (!AD_PLACEMENT_SLOTS.includes(slot as AdPlacementSlot)) {
      throw new BadRequestException({
        code: "INVALID_AD_SLOT",
        message: "Unknown advertisement placement slot.",
      });
    }

    const now = new Date();
    return this.prisma.advertisement.findFirst({
      where: {
        placement: slot as AdPlacementSlot,
        isActive: true,
        campaign: {
          isActive: true,
          startsAt: { lte: now },
          endsAt: { gte: now },
        },
      },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        creativeUrl: true,
        destinationUrl: true,
        placement: true,
        campaign: {
          select: {
            id: true,
            name: true,
            advertiser: { select: { name: true, websiteUrl: true } },
          },
        },
      },
    });
  }

  async recordEvent(
    adId: string,
    dto: RecordAdEventDto,
    user?: AuthenticatedPrincipal,
  ) {
    await this.prisma.advertisementEvent.create({
      data: {
        advertisementId: adId,
        eventType: dto.eventType,
        userId: user?.id ?? null,
      },
    });
    return { recorded: true };
  }
}
