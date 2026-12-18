import { Inject, Injectable, Logger } from "@nestjs/common";
import { Prisma } from "@trendinglines/database";
import { PrismaService } from "../../prisma/prisma.service";
import type {
  ConfiguredGovtSource,
  GovtSourceAdapter,
  RawFetchedNotice,
  SafeFetchTextFn,
} from "../adapters/base.adapter";
import { FreeJobAlertAdapter } from "../adapters/freejobalert.adapter";
import { IbpsAdapter } from "../adapters/ibps.adapter";
import { IndGovtJobsAdapter } from "../adapters/indgovtjobs.adapter";
import { KpscAdapter } from "../adapters/kpsc.adapter";
import { NcsAdapter } from "../adapters/ncs.adapter";
import { NtaAdapter } from "../adapters/nta.adapter";
import { PibAdapter } from "../adapters/pib.adapter";
import { RrbAdapter } from "../adapters/rrb.adapter";
import { SscAdapter } from "../adapters/ssc.adapter";
import { UpscAdapter } from "../adapters/upsc.adapter";
import { cleanEditorialSummary } from "../parsers/detail-page.parser";
import { extractNoticeLinksFromHtml } from "../parsers/html.parser";
import { parseRssOrAtomFeed } from "../parsers/rss.parser";
import {
  buildCanonicalExternalKey,
  buildContentHash,
  buildNoticeSlug,
} from "../utils/deduplication";
import { enrichGovtNoticeRecord } from "../utils/notice-enrichment";
import { safeFetchText } from "../utils/url-validator";
import { GovtJobsClassificationService } from "./govt-jobs-classification.service";
import { GovtJobsNotificationService } from "./govt-jobs-notification.service";
import { GovtJobsVerificationService } from "./govt-jobs-verification.service";

export interface SourceSyncOutcome {
  sourceKey: string;
  sourceName: string;
  status: "SUCCESS" | "PARTIAL_SUCCESS" | "FAILED" | "SKIPPED";
  fetched: number;
  inserted: number;
  updated: number;
  skipped: number;
  failed: number;
  durationMs: number;
  error?: string;
}

@Injectable()
export class GovtJobsSyncService {
  private readonly logger = new Logger(GovtJobsSyncService.name);
  private readonly adapters: Map<string, GovtSourceAdapter>;
  private readonly lastSourceFetchAt = new Map<string, number>();

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(GovtJobsClassificationService)
    private readonly classifier: GovtJobsClassificationService,
    @Inject(GovtJobsVerificationService)
    private readonly verifier: GovtJobsVerificationService,
    @Inject(GovtJobsNotificationService)
    private readonly notifier: GovtJobsNotificationService,
  ) {
    const adapterList: GovtSourceAdapter[] = [
      new UpscAdapter(),
      new SscAdapter(),
      new RrbAdapter(),
      new IbpsAdapter(),
      new NtaAdapter(),
      new KpscAdapter(),
      new PibAdapter(),
      new NcsAdapter(),
      new FreeJobAlertAdapter(),
      new IndGovtJobsAdapter(),
    ];
    this.adapters = new Map(adapterList.map((a) => [a.sourceKey, a]));
  }

  private async fetchWithRetry(
    fetchFn: SafeFetchTextFn,
    url: string,
    allowedDomains: string[],
  ) {
    try {
      return await fetchFn(url, { allowedDomains });
    } catch (firstErr) {
      await new Promise((r) => setTimeout(r, 450));
      try {
        return await fetchFn(url, { allowedDomains });
      } catch {
        throw firstErr;
      }
    }
  }

  private async runAdapterOrGeneric(
    source: ConfiguredGovtSource,
    fetchFn: SafeFetchTextFn,
  ): Promise<RawFetchedNotice[]> {
    const adapter = this.adapters.get(source.key);
    const wrappedFetch: SafeFetchTextFn = (url, opts) =>
      this.fetchWithRetry(
        fetchFn,
        url,
        opts?.allowedDomains ?? source.allowedDomains,
      );

    if (adapter) {
      return adapter.fetchItems(source, wrappedFetch);
    }

    const res = await wrappedFetch(source.feedUrl, {
      allowedDomains: source.allowedDomains,
    });
    if (source.extractionMethod === "RSS" || /<rss|<feed/i.test(res.body)) {
      return parseRssOrAtomFeed(res.body).map((e) => ({
        externalId: e.externalId,
        title: e.title,
        rawUrl: e.link,
        officialUrl: e.extractedOfficialLinks[0] ?? null,
        notificationPdfUrl: e.extractedPdfLinks[0] ?? null,
        description: e.description,
        publishedAt: e.publishedAt,
        categories: e.categories,
        departmentHint: source.defaultDepartment,
        stateHint: source.defaultState,
        rawDatesText: `${e.title} ${e.description}`,
      }));
    }

    return extractNoticeLinksFromHtml(res.body, source.baseUrl).map((l) => ({
      externalId: l.url,
      title: l.title,
      rawUrl: l.url,
      officialUrl: source.isOfficialAuthority ? l.url : null,
      notificationPdfUrl: l.isPdf ? l.url : null,
      description: l.contextText,
      publishedAt: null,
      categories: source.defaultDepartment ? [source.defaultDepartment] : [],
      departmentHint: source.defaultDepartment,
      stateHint: source.defaultState,
      rawDatesText: l.contextText,
    }));
  }

  async syncAllSources(options: {
    triggeredBy?: string;
    onlyDue?: boolean;
    force?: boolean;
  } = {}): Promise<{
    totalSources: number;
    results: SourceSyncOutcome[];
  }> {
    const sources = await this.prisma.govtSource.findMany({
      where: { isActive: true },
      orderBy: [{ isOfficialAuthority: "desc" }, { key: "asc" }],
    });

    const results: SourceSyncOutcome[] = [];
    const now = new Date();

    for (const src of sources) {
      if (
        !options.force &&
        src.circuitOpenUntil &&
        src.circuitOpenUntil > now
      ) {
        results.push({
          sourceKey: src.key,
          sourceName: src.name,
          status: "SKIPPED",
          fetched: 0,
          inserted: 0,
          updated: 0,
          skipped: 0,
          failed: 0,
          durationMs: 0,
          error: `Circuit breaker open until ${src.circuitOpenUntil.toISOString()}`,
        });
        continue;
      }

      if (options.onlyDue && !options.force && src.lastSyncAt) {
        const elapsedMs = now.getTime() - src.lastSyncAt.getTime();
        if (elapsedMs < src.pollingIntervalMinutes * 60_000) {
          results.push({
            sourceKey: src.key,
            sourceName: src.name,
            status: "SKIPPED",
            fetched: 0,
            inserted: 0,
            updated: 0,
            skipped: 0,
            failed: 0,
            durationMs: 0,
          });
          continue;
        }
      }

      const outcome = await this.syncSourceById(src.id, {
        triggeredBy: options.triggeredBy ?? "SCHEDULED",
      });
      results.push(outcome);
    }

    return { totalSources: sources.length, results };
  }

  async syncSourceById(
    sourceId: string,
    options: { triggeredBy?: string; fetchFn?: SafeFetchTextFn } = {},
  ): Promise<SourceSyncOutcome> {
    const src = await this.prisma.govtSource.findUnique({
      where: { id: sourceId },
    });
    if (!src) {
      throw new Error(`GovtSource ${sourceId} not found`);
    }

    const startMs = Date.now();
    const minRateGapMs = Math.max(
      1000,
      Math.floor(60_000 / Math.max(1, src.rateLimitPerMinute)),
    );
    const prevFetch = this.lastSourceFetchAt.get(src.key);
    if (prevFetch && startMs - prevFetch < minRateGapMs) {
      await new Promise((r) =>
        setTimeout(r, Math.min(2000, minRateGapMs - (startMs - prevFetch))),
      );
    }
    this.lastSourceFetchAt.set(src.key, Date.now());

    const run = await this.prisma.govtSyncRun.create({
      data: {
        sourceId: src.id,
        status: "RUNNING",
        triggeredBy: options.triggeredBy ?? "MANUAL",
      },
    });

    let fetched = 0;
    let inserted = 0;
    let updated = 0;
    let skipped = 0;
    let failed = 0;

    try {
      const fetchFn = options.fetchFn ?? safeFetchText;
      const rawItems = await this.runAdapterOrGeneric(src, fetchFn);
      fetched = rawItems.length;

      for (const raw of rawItems) {
        try {
          const outcome = await this.ingestRawItem(src, raw);
          if (outcome === "INSERTED") inserted += 1;
          else if (outcome === "UPDATED") updated += 1;
          else skipped += 1;
        } catch (itemErr) {
          failed += 1;
          this.logger.warn(
            `Failed ingesting item from ${src.key}: ${itemErr instanceof Error ? itemErr.message : String(itemErr)}`,
          );
        }
      }

      if (!options.fetchFn && (inserted > 0 || updated > 0)) {
        const unenriched = await this.prisma.govtNotice.findMany({
          where: {
            sourceId: src.id,
            extraMetadataJson: { equals: Prisma.DbNull },
          },
          orderBy: { publishedAt: "desc" },
          take: 8,
          select: { id: true },
        });
        for (const item of unenriched) {
          await enrichGovtNoticeRecord(this.prisma, item.id, {
            logger: this.logger,
            timeoutMs: 5500,
          }).catch(() => false);
        }
      }

      const durationMs = Date.now() - startMs;
      const finalStatus =
        failed > 0 && inserted + updated === 0 && fetched > 0
          ? "FAILED"
          : failed > 0
            ? "PARTIAL_SUCCESS"
            : "SUCCESS";

      await this.prisma.govtSyncRun.update({
        where: { id: run.id },
        data: {
          status: finalStatus,
          fetchedCount: fetched,
          insertedCount: inserted,
          updatedCount: updated,
          skippedCount: skipped,
          failedCount: failed,
          durationMs,
          finishedAt: new Date(),
        },
      });

      await this.prisma.govtSource.update({
        where: { id: src.id },
        data: {
          lastSyncAt: new Date(),
          lastSuccessAt: finalStatus !== "FAILED" ? new Date() : src.lastSuccessAt,
          consecutiveFailures: finalStatus === "FAILED" ? { increment: 1 } : 0,
          circuitOpenUntil: finalStatus === "FAILED" ? src.circuitOpenUntil : null,
          lastError: finalStatus === "FAILED" ? "All fetched items failed ingestion." : null,
        },
      });

      return {
        sourceKey: src.key,
        sourceName: src.name,
        status: finalStatus,
        fetched,
        inserted,
        updated,
        skipped,
        failed,
        durationMs,
      };
    } catch (err) {
      const durationMs = Date.now() - startMs;
      const errMsg = err instanceof Error ? err.message : String(err);
      const nextFailures = src.consecutiveFailures + 1;
      const openCircuitUntil =
        nextFailures >= 4 ? new Date(Date.now() + 45 * 60_000) : null;

      await this.prisma.govtSyncRun.update({
        where: { id: run.id },
        data: {
          status: "FAILED",
          fetchedCount: fetched,
          insertedCount: inserted,
          updatedCount: updated,
          skippedCount: skipped,
          failedCount: failed,
          errorMessage: errMsg.slice(0, 1000),
          durationMs,
          finishedAt: new Date(),
        },
      });

      await this.prisma.govtSource.update({
        where: { id: src.id },
        data: {
          lastSyncAt: new Date(),
          consecutiveFailures: nextFailures,
          circuitOpenUntil: openCircuitUntil,
          lastError: errMsg.slice(0, 500),
        },
      });

      return {
        sourceKey: src.key,
        sourceName: src.name,
        status: "FAILED",
        fetched,
        inserted,
        updated,
        skipped,
        failed,
        durationMs,
        error: errMsg,
      };
    }
  }

  async ingestRawItem(
    source: ConfiguredGovtSource,
    raw: RawFetchedNotice,
  ): Promise<"INSERTED" | "UPDATED" | "SKIPPED"> {
    const classified = this.classifier.classifyNotice(raw, {
      defaultDepartment: source.defaultDepartment,
      defaultState: source.defaultState,
    });

    const verification = await this.verifier.evaluateVerification(
      source,
      raw,
      classified,
    );

    const canonicalKey = buildCanonicalExternalKey({
      department: classified.department,
      advertisementNumber: classified.advertisementNumber,
      officialUrl: verification.resolvedOfficialUrl,
      title: raw.title,
      publishedAt: raw.publishedAt,
    });

    const contentHash = buildContentHash({
      title: raw.title,
      rawUrl: raw.rawUrl,
      officialUrl: verification.resolvedOfficialUrl,
      vacanciesCount: classified.vacanciesCount,
      lastDate: classified.dates.lastDate?.toISOString() ?? null,
    });

    const existingSourceItem = await this.prisma.govtSourceItem.findUnique({
      where: {
        sourceId_externalId: {
          sourceId: source.id,
          externalId: raw.externalId.slice(0, 250),
        },
      },
      select: { id: true, contentHash: true, noticeId: true },
    });

    if (
      existingSourceItem &&
      existingSourceItem.contentHash === contentHash &&
      existingSourceItem.noticeId
    ) {
      return "SKIPPED";
    }

    // Multi-signal match for existing canonical notice
    let existingNotice = await this.prisma.govtNotice.findFirst({
      where: {
        OR: [
          { externalKey: canonicalKey },
          ...(classified.advertisementNumber
            ? [
                {
                  department: classified.department,
                  advertisementNumber: classified.advertisementNumber,
                },
              ]
            : []),
          ...(verification.resolvedOfficialUrl
            ? [{ officialUrl: verification.resolvedOfficialUrl }]
            : []),
        ],
      },
    });

    const resultUrl =
      classified.type === "RESULT" || classified.type === "FINAL_SELECTION"
        ? verification.resolvedOfficialUrl ?? raw.rawUrl
        : null;
    const admitCardUrl =
      classified.type === "ADMIT_CARD" || classified.type === "EXAM_CITY_SLIP"
        ? verification.resolvedOfficialUrl ?? raw.rawUrl
        : null;
    const answerKeyUrl =
      classified.type === "ANSWER_KEY"
        ? verification.resolvedOfficialUrl ?? raw.rawUrl
        : null;

    if (!existingNotice) {
      const slug = buildNoticeSlug(raw.title, canonicalKey);
      const created = await this.prisma.$transaction(async (tx) => {
        const notice = await tx.govtNotice.create({
          data: {
            externalKey: canonicalKey,
            advertisementNumber: classified.advertisementNumber,
            title: raw.title.slice(0, 340),
            slug,
            type: classified.type,
            department: classified.department,
            organization: classified.organization,
            state: classified.state,
            employmentType: classified.employmentType,
            qualification: classified.qualification,
            vacanciesCount: classified.vacanciesCount,
            vacanciesText: classified.vacanciesText,
            applicationStartDate: classified.dates.applicationStartDate,
            lastDate: classified.dates.lastDate,
            examDate: classified.dates.examDate,
            resultDate: classified.dates.resultDate,
            officialUrl: verification.resolvedOfficialUrl,
            applyUrl: raw.applyUrl ?? verification.resolvedOfficialUrl ?? raw.rawUrl,
            admitCardUrl,
            resultUrl,
            answerKeyUrl,
            notificationPdfUrl: raw.notificationPdfUrl ?? null,
            sourceName: source.name,
            sourceId: source.id,
            summary:
              cleanEditorialSummary(raw.description) ??
              (raw.description.slice(0, 600) || null),
            fieldEvidenceJson: verification.fieldEvidence as Prisma.InputJsonValue,
            sourceConfidence: verification.sourceConfidence,
            verificationStatus: verification.verificationStatus,
            status: "PUBLISHED",
            publishedAt: raw.publishedAt ?? new Date(),
            fetchedAt: new Date(),
            lastVerifiedAt:
              verification.verificationStatus === "OFFICIALLY_VERIFIED"
                ? new Date()
                : null,
          },
        });

        await tx.govtSourceItem.upsert({
          where: {
            sourceId_externalId: {
              sourceId: source.id,
              externalId: raw.externalId.slice(0, 250),
            },
          },
          create: {
            sourceId: source.id,
            noticeId: notice.id,
            externalId: raw.externalId.slice(0, 250),
            title: raw.title.slice(0, 390),
            rawUrl: raw.rawUrl,
            resolvedOfficialUrl: verification.resolvedOfficialUrl,
            advertisementNumber: classified.advertisementNumber,
            contentHash,
            extractedJson: classified as unknown as Prisma.InputJsonValue,
            publishedAt: raw.publishedAt,
          },
          update: {
            noticeId: notice.id,
            resolvedOfficialUrl: verification.resolvedOfficialUrl,
            contentHash,
            extractedJson: classified as unknown as Prisma.InputJsonValue,
            fetchedAt: new Date(),
          },
        });

        for (const tag of classified.tags) {
          await tx.govtNoticeCategory.upsert({
            where: { noticeId_tag: { noticeId: notice.id, tag } },
            create: { noticeId: notice.id, tag },
            update: {},
          });
        }

        await this.syncExamEventsTx(tx, notice);
        return notice;
      });

      if (
        created.verificationStatus === "OFFICIALLY_VERIFIED" ||
        created.type === "RESULT" ||
        created.type === "JOB_NOTIFICATION"
      ) {
        const eventType = this.notifier.mapNoticeTypeToAlertEvent(created.type);
        void this.notifier.dispatchNoticeAlert({
          noticeId: created.id,
          slug: created.slug,
          title: created.title,
          department: created.department,
          state: created.state,
          eventType,
          revisionNumber: 1,
          summaryBody:
            created.vacanciesText ||
            created.summary?.slice(0, 120) ||
            `Source: ${created.sourceName}`,
        });
      }

      return "INSERTED";
    }

    // Existing notice matched -> attach source item & detect material revision
    const diff = this.verifier.detectMaterialRevision(existingNotice, {
      vacanciesCount: classified.vacanciesCount,
      lastDate: classified.dates.lastDate,
      examDate: classified.dates.examDate,
      resultDate: classified.dates.resultDate,
      resultUrl,
      admitCardUrl,
      answerKeyUrl,
      officialUrl: verification.resolvedOfficialUrl,
      type: classified.type,
    });

    const sourceItem = await this.prisma.govtSourceItem.upsert({
      where: {
        sourceId_externalId: {
          sourceId: source.id,
          externalId: raw.externalId.slice(0, 250),
        },
      },
      create: {
        sourceId: source.id,
        noticeId: existingNotice.id,
        externalId: raw.externalId.slice(0, 250),
        title: raw.title.slice(0, 390),
        rawUrl: raw.rawUrl,
        resolvedOfficialUrl: verification.resolvedOfficialUrl,
        advertisementNumber: classified.advertisementNumber,
        contentHash,
        extractedJson: classified as unknown as Prisma.InputJsonValue,
        publishedAt: raw.publishedAt,
      },
      update: {
        noticeId: existingNotice.id,
        resolvedOfficialUrl: verification.resolvedOfficialUrl,
        contentHash,
        extractedJson: classified as unknown as Prisma.InputJsonValue,
        fetchedAt: new Date(),
      },
    });

    // Upgrade verification only if coming from official authority
    const shouldUpgradeOfficial =
      source.isOfficialAuthority &&
      verification.verificationStatus === "OFFICIALLY_VERIFIED" &&
      existingNotice.verificationStatus !== "OFFICIALLY_VERIFIED";

    if (!diff.changed && !shouldUpgradeOfficial) {
      return "SKIPPED";
    }

    const nextRev = existingNotice.currentRevision + 1;
    const nextVerification = shouldUpgradeOfficial
      ? "OFFICIALLY_VERIFIED"
      : diff.changes.includes("lastDate") || diff.changes.includes("vacanciesCount")
        ? "CORRECTED"
        : existingNotice.verificationStatus;

    const updatedNotice = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.govtNotice.update({
        where: { id: existingNotice.id },
        data: {
          vacanciesCount:
            source.isOfficialAuthority && classified.vacanciesCount !== null
              ? classified.vacanciesCount
              : existingNotice.vacanciesCount ?? classified.vacanciesCount,
          vacanciesText:
            source.isOfficialAuthority && classified.vacanciesText
              ? classified.vacanciesText
              : existingNotice.vacanciesText ?? classified.vacanciesText,
          lastDate: classified.dates.lastDate ?? existingNotice.lastDate,
          examDate: classified.dates.examDate ?? existingNotice.examDate,
          resultDate: classified.dates.resultDate ?? existingNotice.resultDate,
          officialUrl:
            verification.resolvedOfficialUrl ?? existingNotice.officialUrl,
          resultUrl: resultUrl ?? existingNotice.resultUrl,
          admitCardUrl: admitCardUrl ?? existingNotice.admitCardUrl,
          answerKeyUrl: answerKeyUrl ?? existingNotice.answerKeyUrl,
          verificationStatus: nextVerification,
          sourceConfidence: Math.max(
            existingNotice.sourceConfidence,
            verification.sourceConfidence,
          ),
          lastVerifiedAt: shouldUpgradeOfficial
            ? new Date()
            : existingNotice.lastVerifiedAt,
          currentRevision: nextRev,
          fetchedAt: new Date(),
        },
      });

      await tx.govtNoticeRevision.create({
        data: {
          noticeId: existingNotice.id,
          revisionNumber: nextRev,
          previousData: diff.previousData as Prisma.InputJsonValue,
          updatedData: diff.updatedData as Prisma.InputJsonValue,
          changeSummary:
            diff.changes.length > 0
              ? `Updated fields (${diff.changes.join(", ")}) from ${source.name}`
              : `Confirmed against ${source.name}`,
          sourceItemId: sourceItem.id,
          verificationStatus: nextVerification,
        },
      });

      await this.syncExamEventsTx(tx, saved);
      return saved;
    });

    if (diff.changes.includes("lastDate") || diff.changes.includes("resultUrl")) {
      const eventType = diff.changes.includes("resultUrl")
        ? "GOVT_RESULT_ALERT"
        : "GOVT_DATE_CHANGE_ALERT";
      void this.notifier.dispatchNoticeAlert({
        noticeId: updatedNotice.id,
        slug: updatedNotice.slug,
        title: updatedNotice.title,
        department: updatedNotice.department,
        state: updatedNotice.state,
        eventType,
        revisionNumber: nextRev,
        summaryBody: `Official update detected (${diff.changes.join(", ")}).`,
      });
    }

    return "UPDATED";
  }

  private async syncExamEventsTx(
    tx: Prisma.TransactionClient,
    notice: {
      id: string;
      title: string;
      department: string;
      state: string | null;
      lastDate: Date | null;
      examDate: Date | null;
      resultDate: Date | null;
      officialUrl: string | null;
      currentRevision: number;
    },
  ) {
    const entries: Array<{ eventType: string; date: Date | null }> = [
      { eventType: "APPLICATION_DEADLINE", date: notice.lastDate },
      { eventType: "EXAMINATION", date: notice.examDate },
      { eventType: "RESULT", date: notice.resultDate },
    ];

    for (const e of entries) {
      if (!e.date) continue;
      const existing = await tx.govtExamEvent.findFirst({
        where: { noticeId: notice.id, eventType: e.eventType },
      });
      if (existing) {
        const changed =
          existing.eventDate?.toISOString().slice(0, 10) !==
          e.date.toISOString().slice(0, 10);
        await tx.govtExamEvent.update({
          where: { id: existing.id },
          data: {
            eventDate: e.date,
            dateLabel: e.date.toISOString().slice(0, 10),
            isRevised: changed || existing.isRevised,
            supportingUrl: notice.officialUrl,
          },
        });
      } else {
        await tx.govtExamEvent.create({
          data: {
            noticeId: notice.id,
            eventType: e.eventType,
            title: notice.title.slice(0, 240),
            department: notice.department,
            state: notice.state,
            eventDate: e.date,
            dateLabel: e.date.toISOString().slice(0, 10),
            isRevised: notice.currentRevision > 1,
            supportingUrl: notice.officialUrl,
          },
        });
      }
    }
  }
}
