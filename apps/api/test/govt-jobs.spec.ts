import { beforeEach, describe, expect, it, vi } from "vitest";
import { inspectPdfBufferText } from "../src/govt-jobs/parsers/pdf.parser";
import {
  cleanEditorialSummary,
  extractStructuredNoticeDetails,
} from "../src/govt-jobs/parsers/detail-page.parser";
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

  it("prevents roundup UPSC/URL misclassification and extracts structured salary, dates, eligibility, and tables", () => {
    // 1. Roundup posts mentioning UPSC in body + /2026/12/ in URL must not become UPSC ADVT 12/2026
    expect(
      extractAdvertisementNumber(
        "https://www.indgovtjobs.in/2026/12/10th-12th-pass-govt-jobs.html latest jobs list",
      ),
    ).toBeNull();

    const classifier = new GovtJobsClassificationService();
    const roundupClassified = classifier.classifyNotice({
      externalId: "roundup-1",
      title: "10th 12th Pass Govt Jobs 2027 (5539+ All India Vacancies)",
      rawUrl: "https://www.indgovtjobs.in/2026/12/10th-12th-pass-govt-jobs.html",
      description:
        "Latest Government Jobs span across Indian Army, Navy, Railways, UPSC, Banking. ✅ Latest 10th Pass Govt Jobs — December 2026 List",
      categories: ["10th 12th Pass Govt Jobs"],
    });
    expect(roundupClassified.department).toBe("All India / Multi-Board");
    expect(roundupClassified.advertisementNumber).toBeNull();

    // 2. Clean summary strips raw checklist blobs
    const cleaned = cleanEditorialSummary(
      "Latest Government Jobs for 10th pass candidates across India. ✅ Latest 10th Pass Govt Jobs List: Field Collection - 2000+",
    );
    expect(cleaned).toBe(
      "Latest Government Jobs for 10th pass candidates across India.",
    );

    // 3. Structured HTML table detail extraction (Salary, Dates, Eligibility, Breakdown Table)
    const sampleHtml = `
      <article>
        <p>Eastern Railway has invited online applications for 3304 Act Apprentice posts across multiple workshops.</p>
        <table>
          <tr><td>Organization Name</td><td>Eastern Railway (RRC ER)</td></tr>
          <tr><td>Post Name</td><td>Act Apprentice (ITI Trades)</td></tr>
          <tr><td>Total Vacancies</td><td>3304 Posts</td></tr>
          <tr><td>Stipend / Pay Scale</td><td>Rs. 7,000 - Rs. 9,500 per month as per Railway Board rules</td></tr>
          <tr><td>Age Limit</td><td>15 to 24 Years as on 01-01-2027 (SC/ST +5 yrs, OBC +3 yrs)</td></tr>
          <tr><td>Educational Qualification</td><td>10th Class pass with 50% marks and ITI Certificate in relevant trade</td></tr>
          <tr><td>Application Fee</td><td>General / OBC: Rs. 100 | SC / ST / PwBD / Women: Nil</td></tr>
          <tr><td>Selection Process</td><td>Merit list based on 10th and ITI marks</td></tr>
          <tr><td>Job Location</td><td>Kolkata & Eastern Region, India</td></tr>
        </table>
        <table>
          <tr><th>Division / Workshop</th><th>Total Posts</th></tr>
          <tr><td>Howrah Division</td><td>659</td></tr>
          <tr><td>Sealdah Division</td><td>440</td></tr>
          <tr><td>Liluah Workshop</td><td>612</td></tr>
        </table>
        <table>
          <tr><td>Starting Date for Online Application</td><td>22 December 2026</td></tr>
          <tr><td>Last Date for Registration</td><td>21 January 2027</td></tr>
          <tr><td>Merit List Date</td><td>10 February 2027</td></tr>
        </table>
        <table>
          <tr><td>Official Notification PDF</td><td><a href="https://rrcer.indianrailways.gov.in/uploads/advt-01-2026.pdf">Download PDF</a></td></tr>
          <tr><td>Apply Online</td><td><a href="https://rrcer.indianrailways.gov.in/apply">Apply Here</a></td></tr>
        </table>
        <h2>How to Apply</h2>
        <ol>
          <li>Visit the official RRC Eastern Railway portal and click New Registration.</li>
          <li>Upload scanned 10th marksheet and ITI certificate, pay fee, and submit before 21 January 2027.</li>
        </ol>
      </article>
    `;

    const details = extractStructuredNoticeDetails(
      sampleHtml,
      "https://www.indgovtjobs.in/2026/12/eastern-railway-apprentice.html",
    );
    expect(details.organization).toContain("Eastern Railway");
    expect(details.postName).toContain("Act Apprentice");
    expect(details.vacanciesCount).toBe(3304);
    expect(details.salaryText).toContain("7,000");
    expect(details.ageLimitMin).toBe(15);
    expect(details.ageLimitMax).toBe(24);
    expect(details.qualification).toContain("10th Class");
    expect(details.applicationFee).toContain("Rs. 100");
    expect(details.applicationStartDate?.slice(0, 10)).toBe("2026-12-22");
    expect(details.lastDate?.slice(0, 10)).toBe("2027-01-21");
    expect(details.tables.length).toBeGreaterThanOrEqual(1);
    expect(details.tables[0]!.rows.length).toBeGreaterThanOrEqual(2);
    expect(details.howToApplySteps).toHaveLength(2);
    expect(details.importantLinks.some((l) => l.isOfficial)).toBe(true);

    // 4. Mixed overview+dates 2-column table keeps Pay/Fee/Qualification out of importantDates
    const mixedHtml = `
      <article>
        <table>
          <tr><td>Organization Name</td><td>NLC India Limited (NLCIL)</td></tr>
          <tr><td>Post Name</td><td>DGM, Executive Engineer, Deputy Manager</td></tr>
          <tr><td>Total Vacancies</td><td>145</td></tr>
          <tr><td>Age Limit</td><td>Post-wise (as on 01.11.2026)</td></tr>
          <tr><td>Pay Scale / CTC</td><td>Rs. 14.50 Lakh - Rs. 29.02 Lakh (Approx. CTC)</td></tr>
          <tr><td>Educational Qualification</td><td>B.E./B.Tech / M.Sc. / Degree + Relevant Experience</td></tr>
          <tr><td>Application Fee</td><td>Rs. 854 (Gen/OBC/EWS) | Rs. 354 (SC/ST/ESM/PH)</td></tr>
          <tr><td>Selection Process</td><td>CBT + Personal Interview</td></tr>
          <tr><td>Opening Date</td><td>20 Nov 2026</td></tr>
          <tr><td>Last Date</td><td>19 Dec 2026</td></tr>
        </table>
      </article>
    `;
    const mixedDetails = extractStructuredNoticeDetails(
      mixedHtml,
      "https://www.indgovtjobs.in/nlcil.html",
    );
    expect(mixedDetails.salaryText).toContain("14.50 Lakh");
    expect(mixedDetails.applicationFee).toContain("854");
    expect(mixedDetails.qualification).toContain("B.E./B.Tech");
    expect(mixedDetails.selectionProcess).toContain("CBT");
    expect(mixedDetails.importantDates.map((d) => d.label)).toEqual([
      "Opening Date",
      "Last Date",
    ]);
  });
});
