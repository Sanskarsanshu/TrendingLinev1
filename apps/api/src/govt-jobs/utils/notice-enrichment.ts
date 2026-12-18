import { Logger } from "@nestjs/common";
import type { Prisma } from "@trendinglines/database";
import type { PrismaService } from "../../prisma/prisma.service";
import {
  cleanEditorialSummary,
  extractStructuredNoticeDetails,
} from "../parsers/detail-page.parser";
import { extractAdvertisementNumber } from "./deduplication";
import { safeFetchText } from "./url-validator";

function toValidDate(iso?: string | null): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

function isOfficialGovDomain(url?: string | null): boolean {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return (
      host.endsWith(".gov.in") ||
      host.endsWith(".nic.in") ||
      host.endsWith(".ac.in") ||
      host.endsWith("ibps.in") ||
      host.endsWith("sbi.co.in") ||
      host.endsWith("rbi.org.in")
    );
  } catch {
    return false;
  }
}

export async function enrichGovtNoticeRecord(
  prisma: PrismaService,
  noticeId: string,
  options?: { force?: boolean; logger?: Logger; timeoutMs?: number },
): Promise<boolean> {
  const logger = options?.logger;
  const notice = await prisma.govtNotice.findUnique({
    where: { id: noticeId },
    include: {
      source: {
        select: {
          allowedDomains: true,
          isOfficialAuthority: true,
          name: true,
        },
      },
      sourceItems: {
        orderBy: { fetchedAt: "desc" },
        take: 5,
      },
    },
  });

  if (!notice) return false;

  const existingMeta =
    (notice.extraMetadataJson as Record<string, unknown> | null) ?? {};

  if (!options?.force && typeof existingMeta.enrichedAt === "string") {
    return false;
  }

  // Respect cooldown on previous failed attempt (30 min) unless forced
  if (
    !options?.force &&
    typeof existingMeta.enrichedAttemptedAt === "string"
  ) {
    const lastTry = new Date(existingMeta.enrichedAttemptedAt).getTime();
    if (!Number.isNaN(lastTry) && Date.now() - lastTry < 30 * 60_000) {
      return false;
    }
  }

  // Pick best candidate HTML page URL to inspect
  const candidateUrls: string[] = [];
  for (const si of notice.sourceItems) {
    if (si.rawUrl) candidateUrls.push(si.rawUrl);
    if (si.resolvedOfficialUrl) candidateUrls.push(si.resolvedOfficialUrl);
  }
  if (notice.officialUrl) candidateUrls.push(notice.officialUrl);

  const uniqueCandidates = Array.from(new Set(candidateUrls)).filter((u) => {
    const base = (u.toLowerCase().split("?")[0] ?? "").trim();
    return Boolean(base) && !base.endsWith(".pdf");
  });

  const allowedDomains = Array.from(
    new Set([
      ...(notice.source?.allowedDomains ?? []),
      ...uniqueCandidates
        .map((u) => {
          try {
            return new URL(u).hostname.toLowerCase();
          } catch {
            return "";
          }
        })
        .filter(Boolean),
    ]),
  );

  let html = "";
  let fetchedUrl = "";
  for (const url of uniqueCandidates) {
    try {
      const res = await safeFetchText(url, {
        allowedDomains,
        timeoutMs: options?.timeoutMs ?? 6500,
        maxBytes: 2_500_000,
      });
      const text = res.body;
      if (
        text &&
        (text.includes("<table") || text.includes("<body") || text.includes("<div"))
      ) {
        html = text;
        fetchedUrl = res.finalUrl || url;
        break;
      }
    } catch (err) {
      logger?.debug(
        `Enrichment fetch skipped for ${url}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  const cleanedExistingSummary = cleanEditorialSummary(notice.summary);

  if (!html) {
    await prisma.govtNotice.update({
      where: { id: notice.id },
      data: {
        summary: cleanedExistingSummary,
        extraMetadataJson: {
          ...existingMeta,
          enrichedAttemptedAt: new Date().toISOString(),
        } as Prisma.InputJsonValue,
      },
    });
    return false;
  }

  const details = extractStructuredNoticeDetails(html, fetchedUrl);
  const startDate =
    notice.applicationStartDate ?? toValidDate(details.applicationStartDate);
  const lastDate = notice.lastDate ?? toValidDate(details.lastDate);
  const examDate = notice.examDate ?? toValidDate(details.examDate);
  const resultDate = notice.resultDate ?? toValidDate(details.resultDate);

  const applyLink = details.importantLinks.find((l) =>
    /apply|online registration|registration link/i.test(l.label),
  );
  const pdfLink = details.importantLinks.find(
    (l) =>
      /notification|advertisement|official pdf|detailed advt/i.test(l.label) ||
      l.url.toLowerCase().includes(".pdf"),
  );
  const officialLink = details.importantLinks.find(
    (l) => l.isOfficial && !l.url.toLowerCase().includes(".pdf"),
  );

  // Clean bogus advertisement numbers like "12/2026" coming from blog URLs
  const sanitizedExistingAdvt = notice.advertisementNumber
    ? extractAdvertisementNumber(notice.advertisementNumber)
    : null;

  const nextAdvt = details.advertisementNumber ?? sanitizedExistingAdvt ?? null;
  const nextOrg =
    details.organization &&
    (notice.department === "All India / Multi-Board" ||
      notice.organization === "Government Recruitment Authority")
      ? details.organization
      : notice.organization;
  const nextQual =
    details.qualification &&
    (!notice.qualification ||
      details.qualification.length > notice.qualification.length)
      ? details.qualification
      : notice.qualification;
  const nextVacText =
    details.vacanciesText &&
    (!notice.vacanciesText ||
      details.vacanciesText.length > notice.vacanciesText.length)
      ? details.vacanciesText
      : notice.vacanciesText;

  const updated = await prisma.govtNotice.update({
    where: { id: notice.id },
    data: {
      summary: details.cleanSummary ?? cleanedExistingSummary,
      advertisementNumber: nextAdvt ? nextAdvt.slice(0, 115) : null,
      organization: nextOrg.slice(0, 195),
      qualification: nextQual ? nextQual.slice(0, 195) : null,
      vacanciesCount: notice.vacanciesCount ?? details.vacanciesCount,
      vacanciesText: nextVacText ? nextVacText.slice(0, 195) : null,
      ageLimitMin: notice.ageLimitMin ?? details.ageLimitMin,
      ageLimitMax: notice.ageLimitMax ?? details.ageLimitMax,
      ageRelaxation: details.ageRelaxation ?? notice.ageRelaxation,
      applicationFee: details.applicationFee ?? notice.applicationFee,
      selectionProcess: details.selectionProcess ?? notice.selectionProcess,
      applicationStartDate: startDate,
      lastDate,
      examDate,
      resultDate,
      applyUrl: applyLink?.url ?? notice.applyUrl,
      notificationPdfUrl: pdfLink?.url ?? notice.notificationPdfUrl,
      officialUrl:
        isOfficialGovDomain(notice.officialUrl)
          ? notice.officialUrl
          : officialLink?.url ?? notice.officialUrl,
      extraMetadataJson: details as unknown as Prisma.InputJsonValue,
    },
  });

  // Sync any newly discovered date milestones into GovtExamEvent for the calendar
  const eventEntries: Array<{ eventType: string; date: Date | null }> = [
    { eventType: "APPLICATION_DEADLINE", date: updated.lastDate },
    { eventType: "EXAMINATION", date: updated.examDate },
    { eventType: "RESULT", date: updated.resultDate },
  ];
  for (const e of eventEntries) {
    if (!e.date) continue;
    const existingEvent = await prisma.govtExamEvent.findFirst({
      where: { noticeId: updated.id, eventType: e.eventType },
    });
    if (!existingEvent) {
      await prisma.govtExamEvent.create({
        data: {
          noticeId: updated.id,
          eventType: e.eventType,
          title: updated.title.slice(0, 240),
          department: updated.department,
          state: updated.state,
          eventDate: e.date,
          dateLabel: e.date.toISOString().slice(0, 10),
          supportingUrl: updated.officialUrl,
        },
      });
    }
  }

  return true;
}
