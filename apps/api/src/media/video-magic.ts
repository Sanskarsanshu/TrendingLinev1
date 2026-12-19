import { BadRequestException } from "@nestjs/common";

export const MAX_VIDEO_UPLOAD_BYTES = 50 * 1024 * 1024;

export const ALLOWED_VIDEO_MIMES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export type AllowedVideoMime = (typeof ALLOWED_VIDEO_MIMES)[number];

const MIME_TO_EXT: Record<AllowedVideoMime, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

const QUICKTIME_BRANDS = new Set(["qt  "]);
const MP4_BRANDS = new Set([
  "isom",
  "iso2",
  "iso3",
  "iso4",
  "iso5",
  "iso6",
  "mp41",
  "mp42",
  "avc1",
  "M4V ",
  "m4v ",
  "M4A ",
  "dash",
  "msnv",
  "ndsc",
]);

export function detectVideoMimeType(buffer: Buffer): AllowedVideoMime | null {
  if (buffer.length < 12) return null;

  // WebM / Matroska EBML header: 1A 45 DF A3
  if (
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    return "video/webm";
  }

  // ISO Base Media File Format: box type at bytes 4..7
  const boxType = buffer.toString("ascii", 4, 8);
  if (boxType === "ftyp") {
    const majorBrand = buffer.toString("ascii", 8, 12);
    if (QUICKTIME_BRANDS.has(majorBrand)) {
      return "video/quicktime";
    }
    if (MP4_BRANDS.has(majorBrand)) {
      return "video/mp4";
    }
    // Generic ISO BMFF ftyp brand still indicates MP4/MOV container
    return "video/mp4";
  }

  // Older QuickTime MOV files may start with 'wide', 'free', 'moov', or 'mdat' atoms
  if (
    boxType === "wide" ||
    boxType === "moov" ||
    boxType === "mdat" ||
    boxType === "free"
  ) {
    return "video/quicktime";
  }

  return null;
}

export function validateVideoBuffer(input: {
  buffer: Buffer;
  declaredMimeType: string;
}): { buffer: Buffer; mimeType: AllowedVideoMime; ext: string } {
  if (!input.buffer || input.buffer.length === 0) {
    throw new BadRequestException({
      code: "EMPTY_VIDEO_FILE",
      message: "Uploaded video file is empty.",
    });
  }

  if (input.buffer.length > MAX_VIDEO_UPLOAD_BYTES) {
    throw new BadRequestException({
      code: "VIDEO_TOO_LARGE",
      message: "Uploaded video exceeds maximum 50 MB size.",
    });
  }

  const declared = input.declaredMimeType.trim().toLowerCase() as AllowedVideoMime;
  if (!ALLOWED_VIDEO_MIMES.includes(declared)) {
    throw new BadRequestException({
      code: "UNSUPPORTED_VIDEO_TYPE",
      message: "Only MP4, WebM, and QuickTime (MOV) videos are supported.",
    });
  }

  const detected = detectVideoMimeType(input.buffer);
  if (!detected) {
    throw new BadRequestException({
      code: "INVALID_VIDEO_SIGNATURE",
      message: "File content did not match a valid MP4, WebM, or MOV video header.",
    });
  }

  // Allow MP4 <-> QuickTime ISO container interoperability since browsers sometimes label .mov/.mp4 identically
  const compatibleIso =
    (detected === "video/mp4" && declared === "video/quicktime") ||
    (detected === "video/quicktime" && declared === "video/mp4");

  if (detected !== declared && !compatibleIso) {
    throw new BadRequestException({
      code: "VIDEO_SIGNATURE_MISMATCH",
      message: "Video binary signature does not match declared file type.",
    });
  }

  const finalMime = detected === "video/quicktime" ? "video/quicktime" : detected;
  return {
    buffer: input.buffer,
    mimeType: finalMime,
    ext: MIME_TO_EXT[finalMime],
  };
}
