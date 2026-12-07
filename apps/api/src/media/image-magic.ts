import { BadRequestException } from "@nestjs/common";

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024;

export const ALLOWED_IMAGE_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIMES)[number];

const MIME_TO_EXT: Record<AllowedImageMime, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export function detectImageMimeType(buffer: Buffer): AllowedImageMime | null {
  if (buffer.length < 4) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // GIF87a / GIF89a
  if (
    buffer.length >= 6 &&
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return "image/gif";
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

export function decodeValidatedImageBase64(input: {
  dataBase64: string;
  declaredMimeType: string;
}): { buffer: Buffer; mimeType: AllowedImageMime; ext: string } {
  const cleaned = input.dataBase64
    .trim()
    .replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "")
    .replace(/\s+/g, "");

  if (!cleaned || !/^[A-Za-z0-9+/=]+$/.test(cleaned)) {
    throw new BadRequestException({
      code: "INVALID_BASE64_IMAGE",
      message: "Malformed base64 image payload.",
    });
  }

  const buffer = Buffer.from(cleaned, "base64");
  if (buffer.length === 0) {
    throw new BadRequestException({
      code: "EMPTY_FILE",
      message: "Uploaded image payload is empty.",
    });
  }

  if (buffer.length > MAX_IMAGE_UPLOAD_BYTES) {
    throw new BadRequestException({
      code: "FILE_TOO_LARGE",
      message: `Image size exceeds ${MAX_IMAGE_UPLOAD_BYTES / (1024 * 1024)} MB limit.`,
    });
  }

  const detectedMime = detectImageMimeType(buffer);
  if (!detectedMime) {
    throw new BadRequestException({
      code: "INVALID_IMAGE_SIGNATURE",
      message:
        "Unsupported or invalid image binary signature. Allowed: JPEG, PNG, WEBP, GIF.",
    });
  }

  if (detectedMime !== input.declaredMimeType) {
    throw new BadRequestException({
      code: "MIME_MISMATCH",
      message: `Declared MIME type (${input.declaredMimeType}) does not match binary signature (${detectedMime}).`,
    });
  }

  return {
    buffer,
    mimeType: detectedMime,
    ext: MIME_TO_EXT[detectedMime],
  };
}
