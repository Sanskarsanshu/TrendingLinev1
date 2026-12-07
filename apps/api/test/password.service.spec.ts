import { describe, expect, it } from "vitest";
import { PasswordService } from "../src/common/crypto/password.service";

describe("PasswordService (Argon2id + SHA-256)", () => {
  const service = new PasswordService();

  it("hashes with Argon2id and verifies matching password", async () => {
    const hash = await service.hashPassword("CorrectHorseBatteryStaple!99");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await service.verifyPassword(hash, "CorrectHorseBatteryStaple!99")).toBe(
      true,
    );
    expect(await service.verifyPassword(hash, "WrongPassword!99")).toBe(false);
  });

  it("normalizes emails and computes deterministic sha256 digests", () => {
    const n1 = service.normalizeEmail("  Sanskriti81029@Gmail.COM ");
    const n2 = service.normalizeEmail("sanskriti81029@gmail.com");
    expect(n1).toBe("sanskriti81029@gmail.com");
    expect(service.sha256Hex(n1)).toBe(service.sha256Hex(n2));
  });
});
