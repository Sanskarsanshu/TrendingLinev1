export interface PdfInspectionResult {
  extractedText: string;
  isScannedLikely: boolean;
  needsOcrReview: boolean;
}

/**
 * Lightweight, safe PDF text-stream inspector.
 * Extracts literal PDF text operators without executing external binaries.
 * Flags image-only / compressed scanned PDFs so staff review or OCR pipeline can inspect them.
 */
export function inspectPdfBufferText(buffer: Buffer): PdfInspectionResult {
  if (!buffer || buffer.length < 8 || buffer.subarray(0, 4).toString("latin1") !== "%PDF") {
    return {
      extractedText: "",
      isScannedLikely: false,
      needsOcrReview: false,
    };
  }

  const raw = buffer.toString("latin1");
  const fragments: string[] = [];
  for (const match of raw.matchAll(/\(([^()\\]{3,200})\)\s*Tj/g)) {
    const clean = (match[1] ?? "").replace(/[^\x20-\x7E]/g, " ").trim();
    if (clean.length >= 3) fragments.push(clean);
    if (fragments.length >= 250) break;
  }

  const extractedText = fragments.join(" ").replace(/\s+/g, " ").trim();
  const isScannedLikely = extractedText.length < 40;

  return {
    extractedText,
    isScannedLikely,
    needsOcrReview: isScannedLikely,
  };
}
