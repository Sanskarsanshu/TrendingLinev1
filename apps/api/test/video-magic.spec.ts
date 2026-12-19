import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import {
  detectVideoMimeType,
  MAX_VIDEO_UPLOAD_BYTES,
  validateVideoBuffer,
} from "../src/media/video-magic";

describe("Video Magic-Byte Validation", () => {
  it("detects MP4 (ftypisom), QuickTime (ftypqt), and WebM (EBML) headers accurately", () => {
    const mp4 = Buffer.concat([
      Buffer.from([0x00, 0x00, 0x00, 0x18]),
      Buffer.from("ftypisom", "ascii"),
    ]);
    const mov = Buffer.concat([
      Buffer.from([0x00, 0x00, 0x00, 0x14]),
      Buffer.from("ftypqt  ", "ascii"),
    ]);
    const webm = Buffer.from([
      0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81,
    ]);

    expect(detectVideoMimeType(mp4)).toBe("video/mp4");
    expect(detectVideoMimeType(mov)).toBe("video/quicktime");
    expect(detectVideoMimeType(webm)).toBe("video/webm");
  });

  it("rejects disguised HTML/PNG, mismatched WebM-as-MP4, empty files, and >50MB videos", () => {
    const htmlPayload = Buffer.from("<html><script>alert(1)</script></html>");
    expect(detectVideoMimeType(htmlPayload)).toBeNull();
    expect(() =>
      validateVideoBuffer({
        buffer: htmlPayload,
        declaredMimeType: "video/mp4",
      }),
    ).toThrow(BadRequestException);

    const webm = Buffer.from([
      0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81,
    ]);
    expect(() =>
      validateVideoBuffer({
        buffer: webm,
        declaredMimeType: "video/mp4",
      }),
    ).toThrow(BadRequestException);

    expect(() =>
      validateVideoBuffer({
        buffer: Buffer.alloc(0),
        declaredMimeType: "video/mp4",
      }),
    ).toThrow(BadRequestException);

    const oversized = Buffer.alloc(MAX_VIDEO_UPLOAD_BYTES + 16, 0);
    Buffer.from("ftypisom", "ascii").copy(oversized, 4);
    expect(() =>
      validateVideoBuffer({
        buffer: oversized,
        declaredMimeType: "video/mp4",
      }),
    ).toThrow(BadRequestException);

    const validMp4 = Buffer.concat([
      Buffer.from([0x00, 0x00, 0x00, 0x18]),
      Buffer.from("ftypmp42", "ascii"),
    ]);
    const validated = validateVideoBuffer({
      buffer: validMp4,
      declaredMimeType: "video/mp4",
    });
    expect(validated.mimeType).toBe("video/mp4");
    expect(validated.ext).toBe("mp4");
  });
});
