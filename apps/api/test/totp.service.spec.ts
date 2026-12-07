import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { TotpService } from "../src/common/crypto/totp.service";

describe("TotpService (RFC 6238 + AES-256-GCM)", () => {
  const service = new TotpService();

  it("generates and verifies valid 6-digit TOTP codes and rejects invalid ones", () => {
    const secret = service.generateBase32Secret(20);
    const now = 1_796_660_000_000;
    const code = service.generateCode(secret, now);

    expect(code).toMatch(/^\d{6}$/);
    expect(service.verifyCode(secret, code, now)).toBe(true);
    expect(service.verifyCode(secret, "000000", now)).toBe(
      code === "000000",
    );
    expect(service.verifyCode(secret, "abcdef", now)).toBe(false);
  });

  it("encrypts and decrypts MFA secrets cleanly", () => {
    const key = createHash("sha256").update("unit-test-mfa-master-key").digest();
    const secret = service.generateBase32Secret();
    const encrypted = service.encryptSecret(secret, key);

    expect(encrypted).not.toContain(secret);
    expect(service.decryptSecret(encrypted, key)).toBe(secret);
  });

  it("builds valid otpauth URI and recovery codes", () => {
    const uri = service.buildOtpAuthUri("Sanskriti81029@gmail.com", "JBSWY3DPEHPK3PXP");
    expect(uri).toContain("otpauth://totp/");
    expect(uri).toContain("issuer=TrendingLines");

    const { plainCodes, hashedCodes } = service.generateRecoveryCodes(10);
    expect(plainCodes).toHaveLength(10);
    expect(hashedCodes).toHaveLength(10);
    expect(new Set(plainCodes).size).toBe(10);
  });
});
