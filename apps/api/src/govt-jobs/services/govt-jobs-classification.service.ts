import { Injectable } from "@nestjs/common";
import type { GovtNoticeType } from "@trendinglines/shared-types";
import type { RawFetchedNotice } from "../adapters/base.adapter";
import {
  extractDatesFromNoticeText,
  type ExtractedDates,
} from "../parsers/date.parser";
import { extractAdvertisementNumber } from "../utils/deduplication";

export interface ClassifiedGovtNotice {
  type: GovtNoticeType;
  department: string;
  organization: string;
  state: string | null;
  employmentType: string;
  qualification: string | null;
  vacanciesCount: number | null;
  vacanciesText: string | null;
  advertisementNumber: string | null;
  dates: ExtractedDates;
  tags: string[];
}

const DEPARTMENT_RULES: Array<{ pattern: RegExp; department: string; org?: string }> = [
  { pattern: /\bupsc\b|union public service/i, department: "UPSC", org: "Union Public Service Commission" },
  { pattern: /\bssc\b|staff selection/i, department: "SSC", org: "Staff Selection Commission" },
  { pattern: /\brrb\b|\brailway\b|\bntpc\b|\brpf\b/i, department: "Railway", org: "Railway Recruitment Boards" },
  { pattern: /\bibps\b|\bsbi\b|\brbi\b|\bnabard\b|\bbank\b/i, department: "Banking" },
  { pattern: /\bnta\b|\bugc net\b|\bcuet\b|\bneet\b|\bjee main\b/i, department: "NTA", org: "National Testing Agency" },
  { pattern: /\bkpsc\b|\bkarnataka\b/i, department: "State PSC" },
  { pattern: /\buppsc\b|\bbpsc\b|\bmpsc\b|\btnpsc\b|\brpsc\b|\bmppsc\b|\bopsc\b|\bappsc\b|\btgpsc\b|\bkeralapsc\b|\bpscb?\b/i, department: "State PSC" },
  { pattern: /\bindian army\b|\bindian navy\b|\bair force\b|\bafcat\b|\bnda\b|\bcds\b|\bdrdo\b|\bcoast guard\b|\bdefence\b/i, department: "Defence" },
  { pattern: /\bpolice\b|\bconstable\b|\bsub[-\s]?inspector\b|\bbsf\b|\bcrpf\b|\bcisf\b|\bitbp\b|\bassam rifles\b/i, department: "Police" },
  { pattern: /\bisro\b|\bbarc\b|\bcsir\b|\bicmr\b|\bicar\b|\bresearch\b/i, department: "Research" },
  { pattern: /\bbhel\b|\bongc\b|\biocl\b|\bntpc\b|\bgail\b|\bpsu\b|\bmdl\b|\bmazagon\b|\bhal\b|\bbel\b|\bcoal india\b/i, department: "PSU" },
  { pattern: /\bteacher\b|\btgt\b|\bpgt\b|\bprt\b|\bctet\b|\bkv[s]?\b|\bnvs\b|\bassistant professor\b|\bteaching\b/i, department: "Teaching" },
  { pattern: /\baiims\b|\bmedical\b|\bnursing\b|\bstaff nurse\b|\bdoctor\b|\bmbbs\b|\bpharmacist\b/i, department: "Medical" },
  { pattern: /\bapprentice\b/i, department: "Apprenticeship" },
  { pattern: /\bhigh court\b|\bsupreme court\b|\bjudicial\b|\bjudiciary\b|\bcourt\b/i, department: "Judiciary" },
];

const STATE_NAMES = [
  "Karnataka",
  "Maharashtra",
  "Tamil Nadu",
  "Telangana",
  "Andhra Pradesh",
  "Kerala",
  "Uttar Pradesh",
  "Bihar",
  "Rajasthan",
  "Madhya Pradesh",
  "Odisha",
  "Gujarat",
  "West Bengal",
  "Delhi",
  "Punjab",
  "Haryana",
  "Assam",
  "Jharkhand",
];

@Injectable()
export class GovtJobsClassificationService {
  classifyNotice(
    raw: RawFetchedNotice,
    defaults?: { defaultDepartment?: string | null; defaultState?: string | null },
  ): ClassifiedGovtNotice {
    const cats = (raw.categories ?? []).join(" ");
    const combined = `${raw.title} ${raw.description} ${cats}`;

    const type = this.detectNoticeType(raw.title, combined);
    // Prioritize title + categories when inferring department to avoid roundup false positives in descriptions
    const primaryContext = `${raw.title} ${cats}`;
    const isRoundupSummary =
      /\b(10th\s*12th|all\s*india\s*vacancies|latest\s*govt\s*jobs|various\s*vacancies|list\s*of\s*govt)\b/i.test(
        raw.title,
      );
    const deptInfo = this.detectDepartment(
      isRoundupSummary ? primaryContext : `${primaryContext} ${raw.description.slice(0, 260)}`,
      raw.departmentHint ?? defaults?.defaultDepartment,
      isRoundupSummary ? "All India / Multi-Board" : undefined,
    );
    const state = this.detectState(
      isRoundupSummary ? primaryContext : combined,
      raw.stateHint ?? defaults?.defaultState ?? null,
    );
    const { vacanciesCount, vacanciesText } = this.extractVacancies(combined);
    const qualification = this.extractQualification(combined);
    const advertisementNumber =
      raw.advertisementNumber ??
      extractAdvertisementNumber(`${raw.title} ${raw.description.slice(0, 400)}`);
    const dates = extractDatesFromNoticeText(
      raw.rawDatesText ? `${raw.rawDatesText} ${combined}` : combined,
    );

    const employmentType = /\bapprentice/i.test(combined)
      ? "Apprenticeship"
      : /\bcontract|walk[-\s]?in|consultant\b/i.test(combined)
        ? "Contractual / Walk-in"
        : "Permanent / Regular";

    const tags = new Set<string>([deptInfo.department]);
    if (state) tags.add(state);
    for (const c of raw.categories) {
      if (c.trim() && !/^(new|latest|featured)$/i.test(c.trim())) {
        tags.add(c.trim().slice(0, 60));
      }
    }

    return {
      type,
      department: deptInfo.department,
      organization: deptInfo.organization,
      state,
      employmentType,
      qualification,
      vacanciesCount,
      vacanciesText,
      advertisementNumber,
      dates,
      tags: Array.from(tags).slice(0, 10),
    };
  }

  detectNoticeType(title: string, fullText: string): GovtNoticeType {
    const t = title.toLowerCase();
    const all = fullText.toLowerCase();

    if (/\b(cancel(?:led|lation)?|withdrawn|revoked)\b/i.test(t)) {
      return "CANCELLATION";
    }
    if (/\b(last\s*date\s*extended|date\s*extended|extension\s*of\s*last\s*date|corrigendum.*date)\b/i.test(t)) {
      return "DATE_EXTENSION";
    }
    if (/\b(correction\s*window|application\s*correction|corrigendum|addendum)\b/i.test(t)) {
      return "APPLICATION_CORRECTION";
    }
    if (/\b(final\s*result|final\s*selection|merit\s*list|selected\s*candidates|cut[-\s]?off\s*marks)\b/i.test(t)) {
      return "FINAL_SELECTION";
    }
    if (/\b(result|score\s*card|scorecard)\b/i.test(t)) {
      return "RESULT";
    }
    if (/\b(document\s*verification|\bdv\b\s*schedule)\b/i.test(t)) {
      return "DOCUMENT_VERIFICATION";
    }
    if (/\b(interview\s*schedule|viva[-\s]?voce|personality\s*test)\b/i.test(t)) {
      return "INTERVIEW";
    }
    if (/\b(city\s*intimation|exam\s*city)\b/i.test(t)) {
      return "EXAM_CITY_SLIP";
    }
    if (/\b(admit\s*card|hall\s*ticket|call\s*letter|e-admit)\b/i.test(t)) {
      return "ADMIT_CARD";
    }
    if (/\b(answer\s*key|response\s*sheet|provisional\s*key)\b/i.test(t)) {
      return "ANSWER_KEY";
    }
    if (/\b(exam\s*date|exam\s*schedule|time\s*table|postponed|revised\s*date)\b/i.test(t)) {
      return "EXAM_DATE";
    }
    if (/\b(syllabus|exam\s*pattern|scheme\s*of\s*examination)\b/i.test(t)) {
      return "SYLLABUS";
    }
    if (
      /\b(recruit|vacanc|posts?|apply\s*online|apply\s*offline|apprentice|notification|walkin|walk-in|engagement|advt)\b/i.test(
        all,
      )
    ) {
      return "JOB_NOTIFICATION";
    }
    return "OTHER";
  }

  private detectDepartment(
    text: string,
    hint?: string | null,
    fallbackDept = "Central Government",
  ): { department: string; organization: string } {
    for (const rule of DEPARTMENT_RULES) {
      if (rule.pattern.test(text)) {
        return {
          department: rule.department,
          organization: rule.org ?? hint ?? rule.department,
        };
      }
    }
    const cleanHint = hint?.trim() || fallbackDept;
    return { department: cleanHint, organization: cleanHint };
  }

  private detectState(text: string, fallback: string | null): string | null {
    for (const s of STATE_NAMES) {
      if (new RegExp(`\\b${s}\\b`, "i").test(text)) {
        return s;
      }
    }
    return fallback;
  }

  extractVacancies(text: string): {
    vacanciesCount: number | null;
    vacanciesText: string | null;
  } {
    const match = text.match(
      /\b([0-9][0-9,]{0,6})\s*(?:\+?\s*)?(?:posts?|vacancies|seats|openings)\b/i,
    );
    if (!match?.[1]) {
      return { vacanciesCount: null, vacanciesText: null };
    }
    const num = Number(match[1].replace(/,/g, ""));
    if (!Number.isFinite(num) || num <= 0 || num > 1_000_000) {
      return { vacanciesCount: null, vacanciesText: null };
    }
    return {
      vacanciesCount: num,
      vacanciesText: `${num.toLocaleString("en-IN")} Posts`,
    };
  }

  extractQualification(text: string): string | null {
    const matches: string[] = [];
    if (/\b(b\.?\s*tech|b\.?\s*e\b|engineering)\b/i.test(text)) matches.push("B.E / B.Tech");
    if (/\bdiploma\b/i.test(text)) matches.push("Diploma");
    if (/\biti\b/i.test(text)) matches.push("ITI");
    if (/\b(graduate|degree|bachelor|any\s*degree|b\.?\s*sc|b\.?\s*com|b\.?\s*a\b)\b/i.test(text)) {
      matches.push("Graduate");
    }
    if (/\b(post\s*graduate|master|m\.?\s*sc|m\.?\s*tech|mba)\b/i.test(text)) {
      matches.push("Post Graduate");
    }
    if (/\b(12th|10\+2|intermediate|hsc)\b/i.test(text)) matches.push("12th Pass");
    if (/\b(10th|matriculation|sslc)\b/i.test(text)) matches.push("10th Pass");
    if (/\b(mbbs|md|ms|nursing|bds)\b/i.test(text)) matches.push("Medical / Nursing");

    if (matches.length === 0) return null;
    return Array.from(new Set(matches)).slice(0, 3).join(", ");
  }
}
