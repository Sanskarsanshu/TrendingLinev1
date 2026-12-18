import { load } from "cheerio";
import { parseFlexibleDate } from "./date.parser";
import { isOfficialGovernmentDomain } from "../utils/official-domain-validator";
import { stripUnsafeHtml } from "../utils/url-validator";

export interface ExtractedDetailTable {
  title: string;
  headers: string[];
  rows: string[][];
}

export interface ExtractedImportantDateRow {
  label: string;
  value: string;
  parsedIso?: string | null;
}

export interface StructuredNoticeDetails {
  enrichedAt: string;
  cleanSummary: string | null;
  organization: string | null;
  postName: string | null;
  advertisementNumber: string | null;
  salaryText: string | null;
  vacanciesCount: number | null;
  vacanciesText: string | null;
  qualification: string | null;
  ageLimitText: string | null;
  ageLimitMin: number | null;
  ageLimitMax: number | null;
  ageRelaxation: string | null;
  applicationFee: string | null;
  selectionProcess: string | null;
  jobLocation: string | null;
  applicationStartDate: string | null;
  lastDate: string | null;
  examDate: string | null;
  resultDate: string | null;
  importantDates: ExtractedImportantDateRow[];
  importantLinks: Array<{ label: string; url: string; isOfficial: boolean }>;
  howToApplySteps: string[];
  tables: ExtractedDetailTable[];
}

export function cleanEditorialSummary(raw?: string | null): string | null {
  if (!raw) return null;
  let cleaned = stripUnsafeHtml(raw)
    .replace(/✅[\s\S]*/g, "")
    .replace(/\bwww\.(?:indgovtjobs|freejobalert)\.[^\s]+/gi, "")
    .replace(/\bIndGovtJobs\s+updates[\s\S]*?(?=\.)\.?/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length > 420) {
    const firstTwo = cleaned.match(/^([^.!?]+[.!?]\s+[^.!?]+[.!?])/);
    cleaned = firstTwo?.[1] ? firstTwo[1].trim() : `${cleaned.slice(0, 380).trim()}...`;
  }
  return cleaned || null;
}

export function extractStructuredNoticeDetails(
  html: string,
  pageUrl: string,
): StructuredNoticeDetails {
  const $ = load(html);
  const enrichedAt = new Date().toISOString();

  // Remove script, style, comments, footer/sidebar clutter before parsing main body
  $("script, style, nav, footer, aside, .sidebar, #comments").remove();

  const mainContainer = $(
    "article, .post-body, .entry-content, .single-post, main",
  ).first();
  const root = mainContainer.length > 0 ? mainContainer : $("body");

  const specs = new Map<string, string>();
  const importantDates: ExtractedImportantDateRow[] = [];
  const importantLinks: Array<{ label: string; url: string; isOfficial: boolean }> = [];
  const tables: ExtractedDetailTable[] = [];

  for (const tblEl of root.find("table").toArray().slice(0, 8)) {
    const trList = $(tblEl).find("tr").toArray();
    if (trList.length < 2) continue;

    const matrix: string[][] = [];
    for (const tr of trList.slice(0, 25)) {
      const cells = $(tr)
        .find("th, td")
        .toArray()
        .map((c) => stripUnsafeHtml($(c).text()))
        .filter(Boolean);
      if (cells.length >= 2) {
        matrix.push(cells);
      }
    }
    if (matrix.length === 0) continue;

    const headerRow = matrix[0]!.map((h) => h.toLowerCase());
    const isTwoCol = matrix.every((r) => r.length === 2);

    const SPEC_ROW_RE =
      /organi[sz]ation|board|authority|post\s*(?:name|\(s\)|title)?|total\s*vacanc|vacancies|no\.\s*of\s*posts|salary|pay\s*(?:scale|level|matrix)?|ctc|stipend|emolument|qualification|eligibilit|age\s*limit|application\s*fee|exam\s*fee|\bfee\b|selection\s*process|mode\s*of\s*selection|location|place\s*of\s*posting|advt|advertisement/i;
    const DATE_ROW_RE =
      /opening\s*date|closing\s*date|last\s*date|start\s*date|end\s*date|exam\s*date|result\s*date|admit\s*card|interview\s*date|merit\s*list|date\s*of\s*(?:publication|advt|exam|interview|notification)|commencement|apply\s*(?:from|by|before)|important\s*dates/i;

    const isDatesTable =
      !isTwoCol &&
      (headerRow[0]?.includes("event") ||
        matrix.some((r) => DATE_ROW_RE.test(r[0] ?? "")));

    const isLinksTable =
      headerRow[0]?.includes("link") ||
      matrix.some((r) =>
        /official\s*(?:notification|website|pdf)|apply\s*online|application\s*form/i.test(
          r[0] ?? "",
        ),
      );

    // Extract anchor links inside this table
    for (const a of $(tblEl).find("a[href]").toArray()) {
      const href = $(a).attr("href")?.trim();
      if (!href || href.startsWith("#") || href.startsWith("javascript:")) continue;
      let resolved = href;
      try {
        resolved = new URL(href, pageUrl).toString();
      } catch {
        continue;
      }
      if (/whatsapp|telegram|facebook|twitter|t\.me|instagram|youtube/i.test(resolved)) {
        continue;
      }
      const rowLabel = stripUnsafeHtml($(a).closest("tr").find("th,td").first().text());
      const anchorText = stripUnsafeHtml($(a).text());
      const label = rowLabel || anchorText || "Official Resource";
      if (
        importantLinks.length < 8 &&
        !importantLinks.some((x) => x.url === resolved)
      ) {
        importantLinks.push({
          label: label.slice(0, 80),
          url: resolved,
          isOfficial: isOfficialGovernmentDomain(resolved),
        });
      }
    }

    if (isLinksTable) {
      continue;
    }

    // For 2-column summary/dates tables, classify each row individually so Pay/Fee/Qualification
    // never leak into Important Dates even when both sit inside the same table.
    if (isTwoCol && (headerRow[0]?.includes("event") || matrix.some((r) => SPEC_ROW_RE.test(r[0] ?? "") || DATE_ROW_RE.test(r[0] ?? "")))) {
      let absorbedAny = false;
      for (const row of matrix) {
        const rawKey = (row[0] ?? "").trim();
        const rawVal = (row[1] ?? "").trim();
        if (!rawKey || !rawVal) continue;
        if (/^(particulars?|details?|overview|summary|event|important\s*dates?)$/i.test(rawKey)) {
          absorbedAny = true;
          continue;
        }
        if (SPEC_ROW_RE.test(rawKey)) {
          if (!/^(?:not\s*mentioned|not\s*specified|n\/?a|tba|soon|to\s*be\s*announced|check\s*notification|-+)[.\s]*$/i.test(rawVal)) {
            specs.set(rawKey.toLowerCase(), rawVal);
          }
          absorbedAny = true;
          continue;
        }
        const parsed = parseFlexibleDate(rawVal);
        if (DATE_ROW_RE.test(rawKey) || parsed !== null) {
          const label = rawKey.slice(0, 90);
          const value = rawVal.slice(0, 140);
          if (!importantDates.some((d) => d.label.toLowerCase() === label.toLowerCase())) {
            importantDates.push({
              label,
              value,
              parsedIso: parsed ? parsed.toISOString() : null,
            });
          }
          absorbedAny = true;
        }
      }
      if (absorbedAny) {
        continue;
      }
    }

    if (isDatesTable) {
      for (const row of matrix) {
        if (/^(event|particulars|important dates?)$/i.test(row[0] ?? "")) continue;
        const label = row[0]!.slice(0, 90);
        const value = row[1]!.slice(0, 140);
        if (SPEC_ROW_RE.test(label)) {
          specs.set(label.toLowerCase(), value);
          continue;
        }
        const parsed = parseFlexibleDate(value);
        if (!importantDates.some((d) => d.label.toLowerCase() === label.toLowerCase())) {
          importantDates.push({
            label,
            value,
            parsedIso: parsed ? parsed.toISOString() : null,
          });
        }
      }
      continue;
    }

    // Otherwise preserve as clean Post / Unit / Vacancy breakdown table!
    const headers = matrix[0]!;
    const rows = matrix.slice(1, 16);
    if (rows.length > 0 && tables.length < 3) {
      tables.push({
        title:
          headers.some((h) => /division|unit|post|trade|category|dept|vacancy/i.test(h))
            ? "Post & Vacancy Breakdown"
            : "Recruitment Details Table",
        headers,
        rows,
      });
    }
  }

  // Also extract inline <strong>Label:</strong> Value, <b>Label:</b> Value, and heading+sibling blocks
  const SPEC_LABEL_RE =
    /^(?:organi[sz]ation(?:\s*name)?|post\s*(?:name|\(s\))?|total\s*vacanc(?:y|ies)|vacancies|no\.\s*of\s*posts|salary|pay\s*scale|pay\s*level|pay|stipend|emoluments|educational?\s*qualification|qualification|eligibility(?:\s*criteria)?|age\s*limit|application\s*fee|exam\s*fee|fee|selection\s*process|mode\s*of\s*selection|job\s*location|place(?:\s*of\s*posting)?|start\s*date|last\s*date)$/i;

  const isPlaceholderValue = (val: string) =>
    /^(?:not\s*mentioned|not\s*specified|n\/?a|tba|soon|to\s*be\s*announced|check\s*notification|-+)[.\s]*$/i.test(
      val.trim(),
    );

  const setSpecIfBetter = (rawKey: string, rawVal: string) => {
    const k = rawKey.replace(/[:✅📌]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
    const v = stripUnsafeHtml(rawVal).replace(/^[:\-\s]+/, "").trim();
    if (!k || !v || v.length < 2 || v.length > 420) return;
    if (isPlaceholderValue(v)) return;
    if (!specs.has(k)) {
      specs.set(k, v);
    }
  };

  for (const el of root.find("strong, b").toArray()) {
    const rawLabel = stripUnsafeHtml($(el).text()).replace(/:$/, "").trim();
    if (!SPEC_LABEL_RE.test(rawLabel)) continue;

    const parent = $(el).parent();
    const parentText = stripUnsafeHtml(parent.text());
    const labelEscaped = rawLabel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const afterLabel = parentText
      .replace(new RegExp(`^${labelEscaped}\\s*:?\\s*`, "i"), "")
      .trim();

    if (afterLabel && afterLabel.length >= 2 && afterLabel !== parentText) {
      // Stop if another strong label was concatenated inside parentText
      const truncated = afterLabel.split(/\s+(?:Vacancies|How to apply|Fee|Pay|Age limit|Place):/i)[0] ?? afterLabel;
      setSpecIfBetter(rawLabel, truncated);
    } else if (parentText.toLowerCase() === rawLabel.toLowerCase() || parentText.toLowerCase() === `${rawLabel.toLowerCase()}:`) {
      const nextText = stripUnsafeHtml(parent.next().text());
      if (nextText) {
        setSpecIfBetter(rawLabel, nextText);
      }
    }
  }

  for (const hEl of root.find("h2, h3, h4").toArray()) {
    const heading = stripUnsafeHtml($(hEl).text()).replace(/[✅📌🔔:]+/g, " ").trim();
    if (!/eligibility|age\s*limit|pay\s*(?:scale|details)|salary|selection\s*process|application\s*fee/i.test(heading)) {
      continue;
    }
    const nextPara = stripUnsafeHtml($(hEl).next("p, div, ul").first().text());
    if (nextPara && nextPara.length > 10 && nextPara.length <= 400) {
      if (/pay|salary|stipend/i.test(heading)) setSpecIfBetter("salary", nextPara);
      else if (/selection/i.test(heading)) setSpecIfBetter("selection process", nextPara);
      else if (/fee/i.test(heading)) setSpecIfBetter("application fee", nextPara);
      else if (/age/i.test(heading)) setSpecIfBetter("age limit", nextPara);
    }
  }

  const getSpec = (...keys: RegExp[]): string | null => {
    for (const [k, v] of specs.entries()) {
      if (
        keys.some((re) => re.test(k)) &&
        v &&
        !/^\[email protected\]$/i.test(v) &&
        !isPlaceholderValue(v)
      ) {
        return v;
      }
    }
    return null;
  };

  // Paragraphs for clean summary + how-to-apply
  const paras = root
    .find("p")
    .toArray()
    .map((p) => stripUnsafeHtml($(p).text()))
    .filter((t) => t.length > 40 && !/whatsapp|telegram|join our|indgovtjobs/i.test(t));

  const cleanSummary = cleanEditorialSummary(paras[0] ?? root.text().slice(0, 500));

  const howToApplySteps = root
    .find("ol li, ul li")
    .toArray()
    .map((li) => stripUnsafeHtml($(li).text()))
    .filter(
      (t) =>
        t.length >= 20 &&
        t.length <= 240 &&
        /visit|apply|portal|register|upload|submit|fee|download|print|email|form/i.test(
          t,
        ) &&
        !/whatsapp|telegram/i.test(t),
    )
    .slice(0, 6);

  const organization = getSpec(/organi[sz]ation|board|authority|department/i);
  const postName = getSpec(/post\s*name|post\(s\)|position/i);
  const advertisementNumber = getSpec(/advt|advertisement\s*no/i);
  const salaryText = getSpec(/salary|pay\s*(?:scale|level|matrix)?|ctc|\bpay\b|stipend|emoluments/i);
  const rawVacancies = getSpec(/total\s*vacanc|vacancies|no\.\s*of\s*posts/i);
  const vacNumMatch = rawVacancies?.match(/\d[\d,]*/);
  const vacanciesCount = vacNumMatch ? Number(vacNumMatch[0].replace(/,/g, "")) : null;
  const vacanciesText = rawVacancies
    ? vacanciesCount
      ? `${vacanciesCount.toLocaleString("en-IN")} Posts`
      : rawVacancies.slice(0, 120)
    : null;

  const qualification = getSpec(/educational?\s*qualification|qualification|eligibilit/i);
  const ageLimitText = getSpec(/age\s*limit/i);
  const cleanedAgeForNumbers = (ageLimitText ?? "")
    .replace(/as\s*on\s*[^).,;]+/gi, "")
    .replace(/\b\d{1,2}[-\/\s]+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[-\/\s]+\d{2,4}\b/gi, "");
  const rangeMatch = cleanedAgeForNumbers.match(/\b(1[4-9]|[2-6]\d)\s*(?:to|-|–)\s*(1[4-9]|[2-6]\d)\s*(?:yrs?|years?)?/i);
  let ageLimitMin: number | null = rangeMatch ? Number(rangeMatch[1]) : null;
  let ageLimitMax: number | null = rangeMatch ? Number(rangeMatch[2]) : null;
  if (!rangeMatch && cleanedAgeForNumbers) {
    const minM = cleanedAgeForNumbers.match(/min(?:imum)?\s*[:\-]?\s*(1[4-9]|[2-6]\d)\b/i);
    const maxM = cleanedAgeForNumbers.match(/(?:max(?:imum)?|up\s*to)\s*[:\-]?\s*(1[4-9]|[2-6]\d)\b/i);
    ageLimitMin = minM ? Number(minM[1]) : null;
    ageLimitMax = maxM ? Number(maxM[1]) : null;
  }

  const applicationFee = getSpec(/application\s*fee|exam\s*fee|fee/i);
  const selectionProcess = getSpec(/selection\s*process|mode\s*of\s*selection/i);
  const jobLocation = getSpec(/location|place\s*of\s*posting/i);

  // Extract start, last, exam, result dates from Important Dates table
  let applicationStartDate: string | null = null;
  let lastDate: string | null = null;
  let examDate: string | null = null;
  let resultDate: string | null = null;

  for (const row of importantDates) {
    if (!row.parsedIso) continue;
    const lbl = row.label.toLowerCase();
    if (/opening|start|commencement/i.test(lbl) && !applicationStartDate) {
      applicationStartDate = row.parsedIso;
    } else if (/closing|last\s*date|apply\s*before|end\s*date/i.test(lbl)) {
      lastDate = row.parsedIso;
    } else if (/exam\s*date|written|cbt|interview/i.test(lbl) && !examDate) {
      examDate = row.parsedIso;
    } else if (/result/i.test(lbl) && !resultDate) {
      resultDate = row.parsedIso;
    }
  }

  return {
    enrichedAt,
    cleanSummary,
    organization,
    postName,
    advertisementNumber,
    salaryText,
    vacanciesCount: Number.isFinite(vacanciesCount) ? vacanciesCount : null,
    vacanciesText,
    qualification,
    ageLimitText,
    ageLimitMin,
    ageLimitMax,
    ageRelaxation:
      ageLimitText && /relaxation|sc\/st|obc/i.test(ageLimitText)
        ? ageLimitText
        : null,
    applicationFee,
    selectionProcess,
    jobLocation,
    applicationStartDate,
    lastDate,
    examDate,
    resultDate,
    importantDates,
    importantLinks,
    howToApplySteps,
    tables,
  };
}
