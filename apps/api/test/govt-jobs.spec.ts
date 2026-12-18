import { beforeEach, describe, expect, it, vi } from "vitest";
import { inspectPdfBufferText } from "../src/govt-jobs/parsers/pdf.parser";
import { extractNoticeLinksFromHtml } from "../src/govt-jobs/parsers/html.parser";
import { extractDatesFromNoticeText } from "../src/govt-jobs/parsers/date.parser";
import { parseRssOrAtomFeed } from "../src/govt-jobs/parsers/rss.parser";
import { GovtJobsClassificationService } from "../src/govt-jobs/services/govt-jobs-classification.service";
import { GovtJobsNotificationService } from "../src/govt-jobs/services/govt-jobs-notification.service";
import { GovtJobsSyncService } from "../src/govt-jobs/services/govt-jobs-sync.service";
import { GovtJobsVerificationService } from "../src/govt-jobs/services/govt-jobs-verification.service";
import {
  buildCanonicalExternalKey,
  extractAdvertisementNumber,
} from "../src/govt-jobs/utils/deduplication";
import { isOfficialGovernmentDomain } from "../src/govt-jobs/utils/official-domain-validator";
import {
  isPrivateOrReservedIp,
  validateSafePublicUrl,
} from "../src/govt-jobs/utils/url-validator";
import type { NotificationsService } from "../src/notifications/notifications.service";
import type { PrismaService } from "../src/prisma/prisma.service";

describe("Government Jobs Intelligence Platform", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
  });

  it("enforces SSRF protection and official government domain allowlisting", async () => {
    expect(isPrivateOrReservedIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("10.0.0.5")).toBe(true);
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("192.168.1.10")).toBe(true);
    expect(isPrivateOrReservedIp("8.8.8.8")).toBe(false);

    await expect(validateSafePublicUrl("http://localhost:4000/api")).rejects.toThrow();
    await expect(validateSafePublicUrl("http://127.0.0.1/secret")).rejects.toThrow();
    await expect(validateSafePublicUrl("https://user:pass@upsc.gov.in/")).rejects.toThrow();
    await expect(
      validateSafePublicUrl("https://evil.com/feed", ["upsc.gov.in"]),
    ).rejects.toThrow();

    const safe = await validateSafePublicUrl("https://www.upsc.gov.in/active-examinations", [
      "upsc.gov.in",
    ]);
    expect(safe.hostname).toBe("www.upsc.gov.in");

    expect(isOfficialGovernmentDomain("https://www.upsc.gov.in/advt")).toBe(true);
    expect(isOfficialGovernmentDomain("https://ssc.gov.in/home")).toBe(true);
    expect(isOfficialGovernmentDomain("https://www.ibps.in/crp")).toBe(true);
    expect(isOfficialGovernmentDomain("https://www.freejobalert.com/feed")).toBe(false);
  });

  it("parses RSS feeds, HTML portals, PDF buffers, Indian dates, vacancies, and notice types", () => {
    const rssXml = `<?xml version="1.0"?>
      <rss><channel>
        <item>
          <title>Eastern Railway Apprentice Recruitment 2027 - Apply Online for 3304 Posts | Last Date 21-01-2027</title>
          <link>https://www.indgovtjobs.in/2026/12/eastern-railway.html</link>
          <description><![CDATA[Advt No. RRC/ER/01/2026. <a href="https://rrcer.org.in/notice.pdf">Notice</a> <a href="https://indianrailways.gov.in/notice.pdf">Official</a>]]></description>
          <pubDate>Fri, 18 Dec 2026 09:11:20 +0000</pubDate>
          <category>Railway Jobs</category>
          <category>ITI Jobs</category>
        </item>
      </channel></rss>`;

    const rssEntries = parseRssOrAtomFeed(rssXml);
    expect(rssEntries).toHaveLength(1);
    expect(rssEntries[0]!.extractedOfficialLinks).toContain(
      "https://indianrailways.gov.in/notice.pdf",
    );

    const classifier = new GovtJobsClassificationService();
    const classified = classifier.classifyNotice({
      externalId: rssEntries[0]!.externalId,
      title: rssEntries[0]!.title,
      rawUrl: rssEntries[0]!.link,
      officialUrl: rssEntries[0]!.extractedOfficialLinks[0],
      description: rssEntries[0]!.description,
      publishedAt: rssEntries[0]!.publishedAt,
      categories: rssEntries[0]!.categories,
      rawDatesText: rssEntries[0]!.title,
    });

    expect(classified.type).toBe("JOB_NOTIFICATION");
    expect(classified.department).toBe("Railway");
    expect(classified.vacanciesCount).toBe(3304);
    expect(classified.dates.lastDate?.toISOString().slice(0, 10)).toBe("2027-01-21");
    expect(classified.advertisementNumber).toContain("RRC/ER/01/2026");

    expect(
      classifier.detectNoticeType("SSC CGL Tier 2 Final Result 2026 Declared", ""),
    ).toBe("FINAL_SELECTION");
    expect(
      classifier.detectNoticeType("IBPS PO Admit Card 2026 Out", ""),
    ).toBe("ADMIT_CARD");
    expect(
      classifier.detectNoticeType("UPSC CSE Last Date Extended till 30-01-2027", ""),
    ).toBe("DATE_EXTENSION");

    const htmlLinks = extractNoticeLinksFromHtml(
      `<table><tr><td><a href="/sites/default/files/civil-services.pdf">Civil Services Examination 2026 Official Notification</a> Last Date: 15-02-2026</td></tr></table>`,
      "https://www.upsc.gov.in",
    );
    expect(htmlLinks).toHaveLength(1);
    expect(htmlLinks[0]!.isPdf).toBe(true);
    expect(htmlLinks[0]!.url).toBe(
      "https://www.upsc.gov.in/sites/default/files/civil-services.pdf",
    );

    const scannedPdf = inspectPdfBufferText(Buffer.from("%PDF-1.4\n<< /Type /Page >>"));
    expect(scannedPdf.needsOcrReview).toBe(true);

    const dates = extractDatesFromNoticeText(
      "Opening Date: 01/12/2026 | Last Date: 31 Dec 2026 | Exam Date: 14-02-2027",
    );
    expect(dates.applicationStartDate?.toISOString().slice(0, 10)).toBe("2026-12-01");
    expect(dates.lastDate?.toISOString().slice(0, 10)).toBe("2026-12-31");
    expect(dates.examDate?.toISOString().slice(0, 10)).toBe("2027-02-14");
  });

  it("distinguishes third-party discovery from official verification and detects material revisions", async () => {
    const prismaMock = {
      govtNotice: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaService;

    const classifier = new GovtJobsClassificationService();
    const verifier = new GovtJobsVerificationService(prismaMock);

    const thirdPartySource = {
      id: "src-fja",
      key: "freejobalert-rss",
      name: "FreeJobAlert RSS",
      sourceType: "THIRD_PARTY_RSS",
      extractionMethod: "RSS",
      baseUrl: "https://www.freejobalert.com",
      feedUrl: "https://www.freejobalert.com/feed/",
      allowedDomains: ["freejobalert.com"],
      defaultDepartment: null,
      defaultState: null,
      isOfficialAuthority: false,
    };

    const rawThirdParty = {
      externalId: "fja-1",
      title: "SSC CGL Recruitment 2026 - 5000 Vacancies",
      rawUrl: "https://www.freejobalert.com/ssc-cgl-2026",
      officialUrl: null,
      description: "Unofficial RSS discovery post",
      publishedAt: new Date("2026-12-01"),
      categories: ["SSC"],
    };

    const c1 = classifier.classifyNotice(rawThirdParty);
    const v1 = await verifier.evaluateVerification(thirdPartySource, rawThirdParty, c1);
    expect(v1.verificationStatus).toBe("UNVERIFIED");

    const officialSource = {
      ...thirdPartySource,
      id: "src-ssc",
      key: "ssc",
      name: "SSC Official Portal",
      sourceType: "OFFICIAL_EXAM_AUTHORITY",
      baseUrl: "https://ssc.gov.in",
      isOfficialAuthority: true,
    };

    const rawOfficial = {
      ...rawThirdParty,
      officialUrl: "https://ssc.gov.in/notices/cgl-2026.pdf",
    };

    const v2 = await verifier.evaluateVerification(officialSource, rawOfficial, c1);
    expect(v2.verificationStatus).toBe("OFFICIALLY_VERIFIED");

    const diff = verifier.detectMaterialRevision(
      {
        vacanciesCount: 5000,
        lastDate: new Date("2026-12-20T12:00:00Z"),
        examDate: null,
        resultDate: null,
        resultUrl: null,
        admitCardUrl: null,
        answerKeyUrl: null,
        officialUrl: "https://ssc.gov.in/notices/cgl-2026.pdf",
        type: "JOB_NOTIFICATION",
      },
      {
        vacanciesCount: 5500,
        lastDate: new Date("2026-12-30T12:00:00Z"),
        type: "DATE_EXTENSION",
      },
    );

    expect(diff.changed).toBe(true);
    expect(diff.changes).toEqual(
      expect.arrayContaining(["vacanciesCount", "lastDate", "type"]),
    );
    expect(diff.previousData.vacanciesCount).toBe(5000);
    expect(diff.updatedData.vacanciesCount).toBe(5500);
  });

  it("prevents duplicate notifications using idempotency keys and handles source failures without crashing sync", async () => {
    const deliveredKeys = new Set<string>();
    const createNotif = vi.fn().mockResolvedValue({ id: "notif-1" });

    const prismaNotifMock = {
      categorySubscription: {
        findMany: vi.fn().mockResolvedValue([{ userId: "usr-1" }]),
      },
      govtSubscription: {
        findMany: vi.fn().mockResolvedValue([{ userId: "usr-1" }, { userId: "usr-2" }]),
      },
      govtNotificationDelivery: {
        findUnique: vi.fn().mockImplementation(async ({ where }) =>
          deliveredKeys.has(where.idempotencyKey) ? { id: "dup" } : null,
        ),
        create: vi.fn().mockImplementation(async ({ data }) => {
          deliveredKeys.add(data.idempotencyKey);
          return data;
        }),
      },
    } as unknown as PrismaService;

    const notifier = new GovtJobsNotificationService(
      prismaNotifMock,
      { createNotification: createNotif } as unknown as NotificationsService,
    );

    const first = await notifier.dispatchNoticeAlert({
      noticeId: "notice-1",
      slug: "ssc-cgl-2026",
      title: "SSC CGL Result Out",
      department: "SSC",
      eventType: "GOVT_RESULT_ALERT",
      revisionNumber: 1,
      summaryBody: "Tier-1 result declared",
    });
    expect(first).toEqual({ deliveredCount: 2, skippedDuplicates: 0 });

    const second = await notifier.dispatchNoticeAlert({
      noticeId: "notice-1",
      slug: "ssc-cgl-2026",
      title: "SSC CGL Result Out",
      department: "SSC",
      eventType: "GOVT_RESULT_ALERT",
      revisionNumber: 1,
      summaryBody: "Tier-1 result declared",
    });
    expect(second).toEqual({ deliveredCount: 0, skippedDuplicates: 2 });
    expect(createNotif).toHaveBeenCalledTimes(2);

    // Sync failure isolation test
    const syncRunUpdate = vi.fn().mockResolvedValue({});
    const sourceUpdate = vi.fn().mockResolvedValue({});
    const prismaSyncMock = {
      govtSource: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "s-fail",
            key: "kpsc",
            name: "KPSC",
            sourceType: "OFFICIAL_GOVERNMENT",
            extractionMethod: "HTML",
            baseUrl: "https://kpsc.kar.nic.in",
            feedUrl: "https://kpsc.kar.nic.in/",
            allowedDomains: ["kpsc.kar.nic.in"],
            defaultDepartment: "State PSC",
            defaultState: "Karnataka",
            pollingIntervalMinutes: 30,
            rateLimitPerMinute: 6,
            isActive: true,
            isOfficialAuthority: true,
            consecutiveFailures: 3,
            circuitOpenUntil: null,
            lastSyncAt: null,
            lastSuccessAt: null,
          },
        ]),
        findUnique: vi.fn().mockResolvedValue({
          id: "s-fail",
          key: "kpsc",
          name: "KPSC",
          sourceType: "OFFICIAL_GOVERNMENT",
          extractionMethod: "HTML",
          baseUrl: "https://kpsc.kar.nic.in",
          feedUrl: "https://kpsc.kar.nic.in/",
          allowedDomains: ["kpsc.kar.nic.in"],
          defaultDepartment: "State PSC",
          defaultState: "Karnataka",
          pollingIntervalMinutes: 30,
          rateLimitPerMinute: 6,
          isActive: true,
          isOfficialAuthority: true,
          consecutiveFailures: 3,
          circuitOpenUntil: null,
          lastSyncAt: null,
          lastSuccessAt: null,
        }),
        update: sourceUpdate,
      },
      govtSyncRun: {
        create: vi.fn().mockResolvedValue({ id: "run-1" }),
        update: syncRunUpdate,
      },
    } as unknown as PrismaService;

    const classifier = new GovtJobsClassificationService();
    const verifier = new GovtJobsVerificationService(prismaSyncMock);
    const syncService = new GovtJobsSyncService(
      prismaSyncMock,
      classifier,
      verifier,
      notifier,
    );

    const outcome = await syncService.syncSourceById("s-fail", {
      triggeredBy: "TEST",
      fetchFn: vi.fn().mockRejectedValue(new Error("HTTP 503 Upstream Error")),
    });

    expect(outcome.status).toBe("FAILED");
    // 4th consecutive failure opens circuit breaker cleanly
    expect(sourceUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          consecutiveFailures: 4,
          circuitOpenUntil: expect.any(Date),
        }),
      }),
    );

    // Deduplication key consistency check
    expect(extractAdvertisementNumber("Notification No. Advt 04/2026 released")).toBe(
      "04/2026",
    );
    const k1 = buildCanonicalExternalKey({
      department: "UPSC",
      advertisementNumber: "04/2026",
      title: "UPSC Recruitment A",
    });
    const k2 = buildCanonicalExternalKey({
      department: "upsc",
      advertisementNumber: "04/2026",
      title: "UPSC Recruitment A (Apply Online)",
    });
    expect(k1).toBe(k2);
  });
});
