import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@trendinglines/database";
import { AuditService } from "../../audit/audit.service";
import { buildPaginationMeta, normalizePagination } from "../../common/utils/pagination";
import { PrismaService } from "../../prisma/prisma.service";
import type {
  CreateGovtNoticeDto,
  CreateGovtSourceDto,
  GovtSubscriptionDto,
  RejectGovtNoticeDto,
  UpdateGovtNoticeDto,
  UpdateGovtSourceDto,
  VerifyGovtNoticeDto,
} from "../dto/govt-jobs.dto";
import {
  buildCanonicalExternalKey,
  buildNoticeSlug,
  extractAdvertisementNumber,
} from "../utils/deduplication";
import { enrichGovtNoticeRecord } from "../utils/notice-enrichment";
import { GovtJobsNotificationService } from "./govt-jobs-notification.service";

@Injectable()
export class GovtJobsService {
  private readonly logger = new Logger(GovtJobsService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly auditService: AuditService,
    @Inject(GovtJobsNotificationService)
    private readonly notifier: GovtJobsNotificationService,
  ) {}

  async getBoard() {
    const now = new Date();
    const horizon7d = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const basePublished: Prisma.GovtNoticeWhereInput = {
      status: "PUBLISHED",
      verificationStatus: { not: "REJECTED" },
    };

    const [
      latestJobs,
      results,
      admitCardsAndKeys,
      closingSoon,
      deptGroups,
      sources,
    ] = await Promise.all([
      this.prisma.govtNotice.findMany({
        where: {
          ...basePublished,
          type: { in: ["JOB_NOTIFICATION", "DATE_EXTENSION", "APPLICATION_CORRECTION"] },
        },
        orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
        take: 14,
      }),
      this.prisma.govtNotice.findMany({
        where: {
          ...basePublished,
          type: { in: ["RESULT", "FINAL_SELECTION"] },
        },
        orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
        take: 14,
      }),
      this.prisma.govtNotice.findMany({
        where: {
          ...basePublished,
          type: {
            in: [
              "ADMIT_CARD",
              "ANSWER_KEY",
              "EXAM_DATE",
              "EXAM_CITY_SLIP",
              "SYLLABUS",
              "INTERVIEW",
              "DOCUMENT_VERIFICATION",
            ],
          },
        },
        orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
        take: 14,
      }),
      this.prisma.govtNotice.findMany({
        where: {
          ...basePublished,
          lastDate: { gte: now, lte: horizon7d },
        },
        orderBy: [{ lastDate: "asc" }],
        take: 8,
      }),
      this.prisma.govtNotice.groupBy({
        by: ["department"],
        where: basePublished,
        _count: { _all: true },
        orderBy: { _count: { department: "desc" } },
      }),
      this.prisma.govtSource.findMany({
        where: { isActive: true },
        select: {
          key: true,
          name: true,
          sourceType: true,
          isOfficialAuthority: true,
          lastSuccessAt: true,
          consecutiveFailures: true,
        },
        orderBy: [{ isOfficialAuthority: "desc" }, { key: "asc" }],
      }),
    ]);

    const lastSyncedAt =
      sources
        .map((s) => s.lastSuccessAt?.getTime() ?? 0)
        .filter((t) => t > 0)
        .sort((a, b) => b - a)[0] ?? null;

    return {
      latestJobs,
      results,
      admitCardsAndKeys,
      closingSoon,
      departments: deptGroups.map((d) => ({
        department: d.department,
        count: d._count._all,
      })),
      sources,
      lastSyncedAt: lastSyncedAt ? new Date(lastSyncedAt).toISOString() : null,
    };
  }

  async listNotices(query: {
    page?: string;
    limit?: string;
    type?: string;
    department?: string;
    state?: string;
    verificationStatus?: string;
    closingSoon?: string;
    q?: string;
  }) {
    const { page, limit, skip } = normalizePagination(query.page, query.limit, 50, 20);
    const now = new Date();
    const horizon7d = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const term = query.q?.trim();

    const where: Prisma.GovtNoticeWhereInput = {
      status: "PUBLISHED",
      verificationStatus: { not: "REJECTED" },
      ...(query.type ? { type: query.type as Prisma.EnumGovtNoticeTypeFilter } : {}),
      ...(query.department
        ? { department: { equals: query.department, mode: "insensitive" } }
        : {}),
      ...(query.state ? { state: { equals: query.state, mode: "insensitive" } } : {}),
      ...(query.verificationStatus
        ? {
            verificationStatus:
              query.verificationStatus as Prisma.EnumGovtVerificationStatusFilter,
          }
        : {}),
      ...(query.closingSoon === "true"
        ? { lastDate: { gte: now, lte: horizon7d } }
        : {}),
      ...(term
        ? {
            OR: [
              { title: { contains: term, mode: "insensitive" } },
              { department: { contains: term, mode: "insensitive" } },
              { organization: { contains: term, mode: "insensitive" } },
              { qualification: { contains: term, mode: "insensitive" } },
              { advertisementNumber: { contains: term, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.govtNotice.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
      }),
      this.prisma.govtNotice.count({ where }),
    ]);

    return {
      success: true as const,
      data: items,
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async getNoticeBySlug(slug: string) {
    const includeSpec = {
      source: {
        select: {
          key: true,
          name: true,
          sourceType: true,
          isOfficialAuthority: true,
          baseUrl: true,
          lastSuccessAt: true,
        },
      },
      revisions: {
        orderBy: { revisionNumber: "desc" as const },
        take: 15,
      },
      events: {
        orderBy: { eventDate: "asc" as const },
      },
      sourceItems: {
        select: {
          id: true,
          title: true,
          rawUrl: true,
          resolvedOfficialUrl: true,
          fetchedAt: true,
          source: {
            select: { name: true, isOfficialAuthority: true },
          },
        },
        take: 10,
      },
    };

    let notice = await this.prisma.govtNotice.findFirst({
      where: { slug, status: "PUBLISHED", verificationStatus: { not: "REJECTED" } },
      include: includeSpec,
    });

    if (!notice) {
      throw new NotFoundException({
        code: "GOVT_NOTICE_NOT_FOUND",
        message: "Government notice not found.",
      });
    }

    const meta = notice.extraMetadataJson as Record<string, unknown> | null;
    if (!meta || typeof meta.enrichedAt !== "string") {
      try {
        const enriched = await enrichGovtNoticeRecord(this.prisma, notice.id, {
          logger: this.logger,
          timeoutMs: 6000,
        });
        if (enriched) {
          const refreshed = await this.prisma.govtNotice.findFirst({
            where: { id: notice.id },
            include: includeSpec,
          });
          if (refreshed) {
            notice = refreshed;
          }
        }
      } catch (err) {
        this.logger.debug(
          `On-demand enrichment failed for ${slug}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    const related = await this.prisma.govtNotice.findMany({
      where: {
        id: { not: notice.id },
        status: "PUBLISHED",
        verificationStatus: { not: "REJECTED" },
        department: notice.department,
      },
      orderBy: { publishedAt: "desc" },
      take: 5,
    });

    return { notice, related };
  }

  async getDepartments() {
    const rows = await this.prisma.govtNotice.groupBy({
      by: ["department"],
      where: { status: "PUBLISHED", verificationStatus: { not: "REJECTED" } },
      _count: { _all: true },
      orderBy: { _count: { department: "desc" } },
    });
    return rows.map((r) => ({ department: r.department, count: r._count._all }));
  }

  async getCalendar(query: { department?: string; state?: string }) {
    const now = new Date();
    const startWindow = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
    return this.prisma.govtExamEvent.findMany({
      where: {
        eventDate: { gte: startWindow },
        ...(query.department
          ? { department: { equals: query.department, mode: "insensitive" } }
          : {}),
        ...(query.state
          ? { state: { equals: query.state, mode: "insensitive" } }
          : {}),
        notice: { status: "PUBLISHED", verificationStatus: { not: "REJECTED" } },
      },
      include: {
        notice: {
          select: {
            id: true,
            slug: true,
            title: true,
            type: true,
            verificationStatus: true,
            officialUrl: true,
          },
        },
      },
      orderBy: { eventDate: "asc" },
      take: 60,
    });
  }

  async getPublicSources() {
    return this.prisma.govtSource.findMany({
      where: { isActive: true },
      select: {
        id: true,
        key: true,
        name: true,
        sourceType: true,
        extractionMethod: true,
        baseUrl: true,
        defaultDepartment: true,
        defaultState: true,
        isOfficialAuthority: true,
        pollingIntervalMinutes: true,
        consecutiveFailures: true,
        lastSyncAt: true,
        lastSuccessAt: true,
      },
      orderBy: [{ isOfficialAuthority: "desc" }, { name: "asc" }],
    });
  }

  // ==================== READER SUBSCRIPTIONS ====================

  async listUserSubscriptions(userId: string) {
    return this.prisma.govtSubscription.findMany({
      where: { userId },
      orderBy: [{ scopeType: "asc" }, { scopeValue: "asc" }],
    });
  }

  async upsertUserSubscription(userId: string, dto: GovtSubscriptionDto) {
    if (dto.subscribed) {
      return this.prisma.govtSubscription.upsert({
        where: {
          userId_scopeType_scopeValue: {
            userId,
            scopeType: dto.scopeType,
            scopeValue: dto.scopeValue,
          },
        },
        create: {
          userId,
          scopeType: dto.scopeType,
          scopeValue: dto.scopeValue,
        },
        update: {},
      });
    }

    await this.prisma.govtSubscription.deleteMany({
      where: {
        userId,
        scopeType: dto.scopeType,
        scopeValue: dto.scopeValue,
      },
    });
    return { removed: true };
  }

  // ==================== STAFF MANAGEMENT & MODERATION ====================

  async getAdminOverview() {
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [
      totalSources,
      healthySources,
      failedSources,
      fetchedToday,
      pendingVerification,
      verifiedNotices,
      publishedNotices,
      notificationFailures,
    ] = await Promise.all([
      this.prisma.govtSource.count(),
      this.prisma.govtSource.count({
        where: { isActive: true, consecutiveFailures: 0, lastSuccessAt: { not: null } },
      }),
      this.prisma.govtSource.count({
        where: { isActive: true, consecutiveFailures: { gt: 0 } },
      }),
      this.prisma.govtSourceItem.count({
        where: { fetchedAt: { gte: dayAgo } },
      }),
      this.prisma.govtNotice.count({
        where: { verificationStatus: { in: ["UNVERIFIED", "PENDING_VERIFICATION"] } },
      }),
      this.prisma.govtNotice.count({
        where: { verificationStatus: "OFFICIALLY_VERIFIED" },
      }),
      this.prisma.govtNotice.count({
        where: { status: "PUBLISHED" },
      }),
      this.prisma.govtNotificationDelivery.count({
        where: { status: "FAILED" },
      }),
    ]);

    return {
      totalSources,
      healthySources,
      failedSources,
      fetchedToday,
      pendingVerification,
      verifiedNotices,
      publishedNotices,
      notificationFailures,
    };
  }

  async listAllSources() {
    return this.prisma.govtSource.findMany({
      orderBy: [{ isOfficialAuthority: "desc" }, { key: "asc" }],
    });
  }

  async createSource(actorId: string, dto: CreateGovtSourceDto) {
    const created = await this.prisma.govtSource.create({
      data: dto,
    });
    await this.auditService.record({
      actorId,
      action: "GOVT_SOURCE_CREATED",
      entityType: "GovtSource",
      entityId: created.id,
      metadata: { key: created.key, sourceType: created.sourceType },
    });
    return created;
  }

  async updateSource(actorId: string, id: string, dto: UpdateGovtSourceDto) {
    const updated = await this.prisma.govtSource.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.isActive === true ? { circuitOpenUntil: null, consecutiveFailures: 0 } : {}),
      },
    });
    await this.auditService.record({
      actorId,
      action: "GOVT_SOURCE_UPDATED",
      entityType: "GovtSource",
      entityId: updated.id,
      metadata: { key: updated.key },
    });
    return updated;
  }

  async listSyncRuns(limit = 30) {
    return this.prisma.govtSyncRun.findMany({
      take: limit,
      orderBy: { startedAt: "desc" },
      include: {
        source: { select: { key: true, name: true } },
      },
    });
  }

  async listRawItems(limit = 40) {
    return this.prisma.govtSourceItem.findMany({
      take: limit,
      orderBy: { fetchedAt: "desc" },
      include: {
        source: { select: { key: true, name: true, isOfficialAuthority: true } },
        notice: { select: { id: true, slug: true, verificationStatus: true } },
      },
    });
  }

  async createManualNotice(actorId: string, dto: CreateGovtNoticeDto) {
    const advt =
      dto.advertisementNumber ?? extractAdvertisementNumber(dto.title);
    const externalKey = buildCanonicalExternalKey({
      department: dto.department,
      advertisementNumber: advt,
      officialUrl: dto.officialUrl ?? undefined,
      title: dto.title,
    });
    const slug = buildNoticeSlug(dto.title, `${externalKey}:${Date.now()}`);

    const notice = await this.prisma.govtNotice.create({
      data: {
        externalKey: `${externalKey}:${Date.now().toString(36)}`,
        advertisementNumber: advt,
        title: dto.title,
        slug,
        type: dto.type,
        department: dto.department,
        organization: dto.organization,
        state: dto.state ?? null,
        employmentType: dto.employmentType ?? null,
        qualification: dto.qualification ?? null,
        vacanciesCount: dto.vacanciesCount ?? null,
        vacanciesText:
          dto.vacanciesText ??
          (dto.vacanciesCount ? `${dto.vacanciesCount.toLocaleString("en-IN")} Posts` : null),
        ageLimitMin: dto.ageLimitMin ?? null,
        ageLimitMax: dto.ageLimitMax ?? null,
        ageRelaxation: dto.ageRelaxation ?? null,
        applicationFee: dto.applicationFee ?? null,
        selectionProcess: dto.selectionProcess ?? null,
        examPattern: dto.examPattern ?? null,
        applicationStartDate: dto.applicationStartDate
          ? new Date(dto.applicationStartDate)
          : null,
        lastDate: dto.lastDate ? new Date(dto.lastDate) : null,
        examDate: dto.examDate ? new Date(dto.examDate) : null,
        resultDate: dto.resultDate ? new Date(dto.resultDate) : null,
        officialUrl: dto.officialUrl ?? null,
        applyUrl: dto.applyUrl ?? null,
        syllabusUrl: dto.syllabusUrl ?? null,
        admitCardUrl: dto.admitCardUrl ?? null,
        resultUrl: dto.resultUrl ?? null,
        answerKeyUrl: dto.answerKeyUrl ?? null,
        notificationPdfUrl: dto.notificationPdfUrl ?? null,
        sourceName: "TrendingLines Editorial Desk",
        summary: dto.summary ?? null,
        sourceConfidence: 0.95,
        verificationStatus: dto.verificationStatus ?? "OFFICIALLY_VERIFIED",
        status: dto.status ?? "PUBLISHED",
        verifiedById: actorId,
        lastVerifiedAt: new Date(),
        isPinned: Boolean(dto.isPinned),
      },
    });

    await this.auditService.record({
      actorId,
      action: "GOVT_NOTICE_CREATED",
      entityType: "GovtNotice",
      entityId: notice.id,
      metadata: { title: notice.title, department: notice.department },
    });

    if (notice.status === "PUBLISHED") {
      const eventType = this.notifier.mapNoticeTypeToAlertEvent(notice.type);
      void this.notifier.dispatchNoticeAlert({
        noticeId: notice.id,
        slug: notice.slug,
        title: notice.title,
        department: notice.department,
        state: notice.state,
        eventType,
        revisionNumber: 1,
        summaryBody: notice.summary?.slice(0, 140) || notice.title,
      });
    }

    return notice;
  }

  async updateNotice(actorId: string, id: string, dto: UpdateGovtNoticeDto) {
    const existing = await this.prisma.govtNotice.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: "GOVT_NOTICE_NOT_FOUND",
        message: "Government notice not found.",
      });
    }

    const nextRevision = existing.currentRevision + 1;
    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.govtNotice.update({
        where: { id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.type !== undefined ? { type: dto.type } : {}),
          ...(dto.department !== undefined ? { department: dto.department } : {}),
          ...(dto.organization !== undefined ? { organization: dto.organization } : {}),
          ...(dto.state !== undefined ? { state: dto.state } : {}),
          ...(dto.qualification !== undefined ? { qualification: dto.qualification } : {}),
          ...(dto.vacanciesCount !== undefined ? { vacanciesCount: dto.vacanciesCount } : {}),
          ...(dto.vacanciesText !== undefined ? { vacanciesText: dto.vacanciesText } : {}),
          ...(dto.lastDate !== undefined
            ? { lastDate: dto.lastDate ? new Date(dto.lastDate) : null }
            : {}),
          ...(dto.examDate !== undefined
            ? { examDate: dto.examDate ? new Date(dto.examDate) : null }
            : {}),
          ...(dto.resultDate !== undefined
            ? { resultDate: dto.resultDate ? new Date(dto.resultDate) : null }
            : {}),
          ...(dto.officialUrl !== undefined ? { officialUrl: dto.officialUrl } : {}),
          ...(dto.applyUrl !== undefined ? { applyUrl: dto.applyUrl } : {}),
          ...(dto.resultUrl !== undefined ? { resultUrl: dto.resultUrl } : {}),
          ...(dto.admitCardUrl !== undefined ? { admitCardUrl: dto.admitCardUrl } : {}),
          ...(dto.answerKeyUrl !== undefined ? { answerKeyUrl: dto.answerKeyUrl } : {}),
          ...(dto.notificationPdfUrl !== undefined
            ? { notificationPdfUrl: dto.notificationPdfUrl }
            : {}),
          ...(dto.summary !== undefined ? { summary: dto.summary } : {}),
          ...(dto.isPinned !== undefined ? { isPinned: dto.isPinned } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          currentRevision: nextRevision,
        },
      });

      await tx.govtNoticeRevision.create({
        data: {
          noticeId: id,
          revisionNumber: nextRevision,
          previousData: {
            vacanciesCount: existing.vacanciesCount,
            lastDate: existing.lastDate,
            officialUrl: existing.officialUrl,
            verificationStatus: existing.verificationStatus,
          } as Prisma.InputJsonValue,
          updatedData: dto as unknown as Prisma.InputJsonValue,
          changeSummary:
            dto.changeSummary?.trim() || "Manual editorial update by staff",
          changedById: actorId,
          verificationStatus: next.verificationStatus,
        },
      });
      return next;
    });

    await this.auditService.record({
      actorId,
      action: "GOVT_NOTICE_UPDATED",
      entityType: "GovtNotice",
      entityId: id,
      metadata: { revisionNumber: nextRevision },
    });

    return updated;
  }

  async verifyNotice(actorId: string, id: string, dto: VerifyGovtNoticeDto) {
    const existing = await this.prisma.govtNotice.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: "GOVT_NOTICE_NOT_FOUND",
        message: "Government notice not found.",
      });
    }

    const nextRevision = existing.currentRevision + 1;
    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.govtNotice.update({
        where: { id },
        data: {
          verificationStatus: dto.verificationStatus,
          officialUrl: dto.officialUrl ?? existing.officialUrl,
          notificationPdfUrl: dto.notificationPdfUrl ?? existing.notificationPdfUrl,
          vacanciesCount:
            dto.vacanciesCount !== undefined ? dto.vacanciesCount : existing.vacanciesCount,
          lastDate:
            dto.lastDate !== undefined
              ? dto.lastDate
                ? new Date(dto.lastDate)
                : null
              : existing.lastDate,
          verifiedById: actorId,
          lastVerifiedAt: new Date(),
          sourceConfidence: 1,
          currentRevision: nextRevision,
        },
      });

      await tx.govtNoticeRevision.create({
        data: {
          noticeId: id,
          revisionNumber: nextRevision,
          previousData: {
            verificationStatus: existing.verificationStatus,
            officialUrl: existing.officialUrl,
            lastDate: existing.lastDate,
          } as Prisma.InputJsonValue,
          updatedData: {
            verificationStatus: next.verificationStatus,
            officialUrl: next.officialUrl,
            lastDate: next.lastDate,
          } as Prisma.InputJsonValue,
          changeSummary:
            dto.notes?.trim() || `Marked ${dto.verificationStatus} by staff`,
          changedById: actorId,
          verificationStatus: next.verificationStatus,
        },
      });
      return next;
    });

    await this.auditService.record({
      actorId,
      action: "GOVT_NOTICE_VERIFIED",
      entityType: "GovtNotice",
      entityId: id,
      metadata: { verificationStatus: updated.verificationStatus },
    });

    return updated;
  }

  async togglePin(actorId: string, id: string) {
    const existing = await this.prisma.govtNotice.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: "GOVT_NOTICE_NOT_FOUND",
        message: "Government notice not found.",
      });
    }
    const updated = await this.prisma.govtNotice.update({
      where: { id },
      data: { isPinned: !existing.isPinned },
    });
    await this.auditService.record({
      actorId,
      action: updated.isPinned ? "GOVT_NOTICE_PINNED" : "GOVT_NOTICE_UNPINNED",
      entityType: "GovtNotice",
      entityId: id,
    });
    return updated;
  }

  async rejectNotice(actorId: string, id: string, dto: RejectGovtNoticeDto) {
    const existing = await this.prisma.govtNotice.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: "GOVT_NOTICE_NOT_FOUND",
        message: "Government notice not found.",
      });
    }

    const updated = await this.prisma.govtNotice.update({
      where: { id },
      data: {
        verificationStatus: "REJECTED",
        status: "REJECTED",
        verifiedById: actorId,
        lastVerifiedAt: new Date(),
      },
    });

    await this.auditService.record({
      actorId,
      action: "GOVT_NOTICE_REJECTED",
      entityType: "GovtNotice",
      entityId: id,
      metadata: { reason: dto.reason },
    });
    return updated;
  }
}
