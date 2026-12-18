const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

export function parseFlexibleDate(raw?: string | null): Date | null {
  if (!raw) return null;
  const text = raw.trim();
  if (!text) return null;

  // DD-MM-YYYY or DD/MM/YYYY or DD.MM.YYYY
  const dmy = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\b/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]) - 1;
    const year = Number(dmy[3]);
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31 && year >= 2000 && year <= 2100) {
      const d = new Date(Date.UTC(year, month, day, 12, 0, 0));
      if (!Number.isNaN(d.getTime())) return d;
    }
  }

  // DD Month YYYY (e.g. 22 December 2026 or 22 Dec 2026)
  const dMonY = text.match(/\b(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})\b/);
  if (dMonY) {
    const day = Number(dMonY[1]);
    const monthIdx = MONTHS[(dMonY[2] ?? "").toLowerCase()];
    const year = Number(dMonY[3]);
    if (monthIdx !== undefined && day >= 1 && day <= 31) {
      const d = new Date(Date.UTC(year, monthIdx, day, 12, 0, 0));
      if (!Number.isNaN(d.getTime())) return d;
    }
  }

  // YYYY-MM-DD
  const ymd = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (ymd) {
    const d = new Date(Date.UTC(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 12, 0, 0));
    if (!Number.isNaN(d.getTime())) return d;
  }

  const fallback = new Date(text);
  if (!Number.isNaN(fallback.getTime())) {
    return fallback;
  }
  return null;
}

export interface ExtractedDates {
  applicationStartDate: Date | null;
  lastDate: Date | null;
  examDate: Date | null;
  resultDate: Date | null;
}

export function extractDatesFromNoticeText(text: string): ExtractedDates {
  const result: ExtractedDates = {
    applicationStartDate: null,
    lastDate: null,
    examDate: null,
    resultDate: null,
  };

  const lastDateMatch = text.match(
    /(?:last\s*date(?:\s*to\s*apply)?|closing\s*date|extended\s*(?:up\s*to|till|to)|apply\s*before)\s*[:\-]?\s*([0-9]{1,2}[-/.][0-9]{1,2}[-/.][0-9]{4}|[0-9]{1,2}\s+[A-Za-z]{3,9},?\s+[0-9]{4})/i,
  );
  if (lastDateMatch?.[1]) {
    result.lastDate = parseFlexibleDate(lastDateMatch[1]);
  }

  const startDateMatch = text.match(
    /(?:starting\s*date|opening\s*date|apply\s*from|commencement\s*of\s*online\s*application)\s*[:\-]?\s*([0-9]{1,2}[-/.][0-9]{1,2}[-/.][0-9]{4}|[0-9]{1,2}\s+[A-Za-z]{3,9},?\s+[0-9]{4})/i,
  );
  if (startDateMatch?.[1]) {
    result.applicationStartDate = parseFlexibleDate(startDateMatch[1]);
  }

  const examDateMatch = text.match(
    /(?:exam(?:ination)?\s*date|tier[-\s]?[12i]+\s*exam|date\s*of\s*exam(?:ination)?)\s*[:\-]?\s*([0-9]{1,2}[-/.][0-9]{1,2}[-/.][0-9]{4}|[0-9]{1,2}\s+[A-Za-z]{3,9},?\s+[0-9]{4})/i,
  );
  if (examDateMatch?.[1]) {
    result.examDate = parseFlexibleDate(examDateMatch[1]);
  }

  const resultDateMatch = text.match(
    /(?:result\s*(?:date|declared\s*on|published\s*on))\s*[:\-]?\s*([0-9]{1,2}[-/.][0-9]{1,2}[-/.][0-9]{4}|[0-9]{1,2}\s+[A-Za-z]{3,9},?\s+[0-9]{4})/i,
  );
  if (resultDateMatch?.[1]) {
    result.resultDate = parseFlexibleDate(resultDateMatch[1]);
  }

  return result;
}
