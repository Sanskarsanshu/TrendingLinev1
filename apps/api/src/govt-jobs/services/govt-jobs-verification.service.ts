import { Inject, Injectable } from "@nestjs/common";
import type { GovtVerificationStatus } from "@trendinglines/shared-types";
import { PrismaService } from "../../prisma/prisma.service";
import type { ConfiguredGovtSource, RawFetchedNotice } from "../adapters/base.adapter";
import { isOfficialGovernmentDomain } from "../utils/official-domain-validator";
import type { ClassifiedGovtNotice } from "./govt-jobs-classification.service";

export interface VerificationDecision {
  verificationStatus: GovtVerificationStatus;
  sourceConfidence: number;
  resolvedOfficialUrl: string | null;
  fieldEvidence: Record<
    string,
    { source: string; verified: boolean; checkedAt: string; value?: unknown }
  >;
}

@Injectable()
export class GovtJobsVerificationService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async evaluateVerification(
    source: ConfiguredGovtSource,
    raw: RawFetchedNotice,
    classified: ClassifiedGovtNotice,
  ): Promise<VerificationDecision> {
    const nowIso = new Date().toISOString();
    const candidateOfficialUrl =
      raw.officialUrl && isOfficialGovernmentDomain(raw.officialUrl)
        ? raw.officialUrl
        : isOfficialGovernmentDomain(raw.rawUrl)
          ? raw.rawUrl
          : null;

    if (source.isOfficialAuthority && candidateOfficialUrl) {
      let verificationStatus: GovtVerificationStatus = "OFFICIALLY_VERIFIED";
      if (classified.type === "CANCELLATION") {
        verificationStatus = "WITHDRAWN";
      } else if (
        classified.type === "APPLICATION_CORRECTION" ||
        classified.type === "DATE_EXTENSION"
      ) {
        verificationStatus = "CORRECTED";
      }

      return {
        verificationStatus,
        sourceConfidence: 0.95,
        resolvedOfficialUrl: candidateOfficialUrl,
        fieldEvidence: {
          title: { source: source.name, verified: true, checkedAt: nowIso },
          officialUrl: {
            source: source.name,
            verified: true,
            checkedAt: nowIso,
            value: candidateOfficialUrl,
          },
          vacanciesCount: {
            source: source.name,
            verified: classified.vacanciesCount !== null,
            checkedAt: nowIso,
            value: classified.vacanciesCount,
          },
          lastDate: {
            source: source.name,
            verified: classified.dates.lastDate !== null,
            checkedAt: nowIso,
            value: classified.dates.lastDate?.toISOString() ?? null,
          },
        },
      };
    }

    // Third-party discovery source: check if an official notice with matching Advt No exists
    if (classified.advertisementNumber) {
      const existingOfficial = await this.prisma.govtNotice?.findFirst?.({
        where: {
          department: classified.department,
          advertisementNumber: classified.advertisementNumber,
          verificationStatus: {
            in: ["OFFICIALLY_VERIFIED", "CORRECTED"],
          },
        },
        select: { id: true, officialUrl: true },
      });

      if (existingOfficial) {
        return {
          verificationStatus: "OFFICIALLY_VERIFIED",
          sourceConfidence: 0.85,
          resolvedOfficialUrl: existingOfficial.officialUrl ?? candidateOfficialUrl,
          fieldEvidence: {
            title: { source: source.name, verified: true, checkedAt: nowIso },
            matchedOfficialNoticeId: {
              source: "Official Cross-Match",
              verified: true,
              checkedAt: nowIso,
              value: existingOfficial.id,
            },
            vacanciesCount: {
              source: source.name,
              verified: false,
              checkedAt: nowIso,
              value: classified.vacanciesCount,
            },
          },
        };
      }
    }

    // Discovery-only notice without matching official notice record
    return {
      verificationStatus: candidateOfficialUrl
        ? "PENDING_VERIFICATION"
        : "UNVERIFIED",
      sourceConfidence: candidateOfficialUrl ? 0.65 : 0.45,
      resolvedOfficialUrl: candidateOfficialUrl,
      fieldEvidence: {
        title: { source: source.name, verified: false, checkedAt: nowIso },
        officialLinkFoundInFeed: {
          source: source.name,
          verified: false,
          checkedAt: nowIso,
          value: candidateOfficialUrl,
        },
        vacanciesCount: {
          source: source.name,
          verified: false,
          checkedAt: nowIso,
          value: classified.vacanciesCount,
        },
        lastDate: {
          source: source.name,
          verified: false,
          checkedAt: nowIso,
          value: classified.dates.lastDate?.toISOString() ?? null,
        },
      },
    };
  }

  detectMaterialRevision(
    existing: {
      vacanciesCount: number | null;
      lastDate: Date | null;
      examDate: Date | null;
      resultDate: Date | null;
      resultUrl: string | null;
      admitCardUrl: string | null;
      answerKeyUrl: string | null;
      officialUrl: string | null;
      type: string;
    },
    incoming: {
      vacanciesCount?: number | null;
      lastDate?: Date | null;
      examDate?: Date | null;
      resultDate?: Date | null;
      resultUrl?: string | null;
      admitCardUrl?: string | null;
      answerKeyUrl?: string | null;
      officialUrl?: string | null;
      type?: string;
    },
  ): {
    changed: boolean;
    changes: string[];
    previousData: Record<string, unknown>;
    updatedData: Record<string, unknown>;
  } {
    const changes: string[] = [];
    const previousData: Record<string, unknown> = {};
    const updatedData: Record<string, unknown> = {};

    const recordDiff = (field: string, prev: unknown, next: unknown) => {
      changes.push(field);
      previousData[field] = prev;
      updatedData[field] = next;
    };

    if (
      incoming.vacanciesCount !== undefined &&
      incoming.vacanciesCount !== null &&
      incoming.vacanciesCount !== existing.vacanciesCount
    ) {
      recordDiff("vacanciesCount", existing.vacanciesCount, incoming.vacanciesCount);
    }

    const prevLast = existing.lastDate?.toISOString().slice(0, 10) ?? null;
    const nextLast = incoming.lastDate?.toISOString().slice(0, 10) ?? null;
    if (nextLast && nextLast !== prevLast) {
      recordDiff("lastDate", prevLast, nextLast);
    }

    const prevExam = existing.examDate?.toISOString().slice(0, 10) ?? null;
    const nextExam = incoming.examDate?.toISOString().slice(0, 10) ?? null;
    if (nextExam && nextExam !== prevExam) {
      recordDiff("examDate", prevExam, nextExam);
    }

    if (incoming.resultUrl && incoming.resultUrl !== existing.resultUrl) {
      recordDiff("resultUrl", existing.resultUrl, incoming.resultUrl);
    }
    if (incoming.admitCardUrl && incoming.admitCardUrl !== existing.admitCardUrl) {
      recordDiff("admitCardUrl", existing.admitCardUrl, incoming.admitCardUrl);
    }
    if (incoming.answerKeyUrl && incoming.answerKeyUrl !== existing.answerKeyUrl) {
      recordDiff("answerKeyUrl", existing.answerKeyUrl, incoming.answerKeyUrl);
    }
    if (incoming.officialUrl && !existing.officialUrl) {
      recordDiff("officialUrl", existing.officialUrl, incoming.officialUrl);
    }
    if (incoming.type && incoming.type !== existing.type && incoming.type !== "OTHER") {
      recordDiff("type", existing.type, incoming.type);
    }

    return {
      changed: changes.length > 0,
      changes,
      previousData,
      updatedData,
    };
  }
}
