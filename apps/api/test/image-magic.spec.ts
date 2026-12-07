import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import {
  decodeValidatedImageBase64,
  detectImageMimeType,
  MAX_IMAGE_UPLOAD_BYTES,
} from "../src/media/image-magic";

describe("Image Magic-Byte Validation", () => {
  it("detects JPEG, PNG, GIF, and WEBP magic headers accurately", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const gif = Buffer.from("GIF89a\x01\x00", "binary");
    const webp = Buffer.concat([
      Buffer.from("RIFF", "ascii"),
      Buffer.from([0x10, 0x00, 0x00, 0x00]),
      Buffer.from("WEBP", "ascii"),
    ]);

    expect(detectImageMimeType(jpeg)).toBe("image/jpeg");
    expect(detectImageMimeType(png)).toBe("image/png");
    expect(detectImageMimeType(gif)).toBe("image/gif");
    expect(detectImageMimeType(webp)).toBe("image/webp");
  });

  it("rejects SVG, HTML, MIME spoofing, and >5MB images", () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect(detectImageMimeType(svg)).toBeNull();

    expect(() =>
      decodeValidatedImageBase64({
        dataBase64: svg.toString("base64"),
        declaredMimeType: "image/png",
      }),
    ).toThrow(BadRequestException);

    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(() =>
      decodeValidatedImageBase64({
        dataBase64: `data:image/jpeg;base64,${png.toString("base64")}`,
        declaredMimeType: "image/jpeg",
      }),
    ).toThrow(BadRequestException);

    const oversized = Buffer.alloc(MAX_IMAGE_UPLOAD_BYTES + 16, 0);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;
    expect(() =>
      decodeValidatedImageBase64({
        dataBase64: oversized.toString("base64"),
        declaredMimeType: "image/jpeg",
      }),
    ).toThrow(BadRequestException);

    const validResult = decodeValidatedImageBase64({
      dataBase64: `data:image/png;base64,${png.toString("base64")}`,
      declaredMimeType: "image/png",
    });
    expect(validResult.mimeType).toBe("image/png");
    expect(validResult.ext).toBe("png");
  });
});
