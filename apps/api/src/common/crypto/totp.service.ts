import { Injectable } from "@nestjs/common";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

@Injectable()
export class TotpService {
  generateBase32Secret(bytes = 20): string {
    const raw = randomBytes(bytes);
    let bits = 0;
    let value = 0;
    let output = "";
    for (const byte of raw) {
      value = (value << 8) | byte;
      bits += 8;
      while (bits >= 5) {
        output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) {
      output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
    }
    return output;
  }

  private decodeBase32(secret: string): Buffer {
    const clean = secret.toUpperCase().replace(/=+$/g, "").replace(/\s+/g, "");
    let bits = 0;
    let value = 0;
    const out: number[] = [];
    for (const ch of clean) {
      const idx = BASE32_ALPHABET.indexOf(ch);
      if (idx === -1) {
        throw new Error("Invalid Base32 TOTP secret");
      }
      value = (value << 5) | idx;
      bits += 5;
      if (bits >= 8) {
        out.push((value >>> (bits - 8)) & 0xff);
        bits -= 8;
      }
    }
    return Buffer.from(out);
  }

  generateCode(secret: string, timestampMs = Date.now(), stepSeconds = 30): string {
    const key = this.decodeBase32(secret);
    const counter = Math.floor(timestampMs / 1000 / stepSeconds);
    const counterBuf = Buffer.alloc(8);
    counterBuf.writeBigUInt64BE(BigInt(counter));

    const hmac = createHmac("sha1", key).update(counterBuf).digest();
    const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
    const binary =
      (((hmac[offset] ?? 0) & 0x7f) << 24) |
      (((hmac[offset + 1] ?? 0) & 0xff) << 16) |
      (((hmac[offset + 2] ?? 0) & 0xff) << 8) |
      ((hmac[offset + 3] ?? 0) & 0xff);

    return String(binary % 1_000_000).padStart(6, "0");
  }

  verifyCode(
    secret: string,
    code: string,
    timestampMs = Date.now(),
    windowSteps = 1,
  ): boolean {
    const cleanCode = code.trim();
    if (!/^\d{6}$/.test(cleanCode)) return false;

    const codeBuf = Buffer.from(cleanCode, "utf8");
    for (let offset = -windowSteps; offset <= windowSteps; offset++) {
      const candidate = this.generateCode(
        secret,
        timestampMs + offset * 30_000,
      );
      const candidateBuf = Buffer.from(candidate, "utf8");
      if (
        candidateBuf.length === codeBuf.length &&
        timingSafeEqual(candidateBuf, codeBuf)
      ) {
        return true;
      }
    }
    return false;
  }

  buildOtpAuthUri(
    email: string,
    secret: string,
    issuer = "TrendingLines",
  ): string {
    const label = encodeURIComponent(`${issuer}:${email}`);
    const issuerParam = encodeURIComponent(issuer);
    return `otpauth://totp/${label}?secret=${secret}&issuer=${issuerParam}&algorithm=SHA1&digits=6&period=30`;
  }

  encryptSecret(plainSecret: string, keyMaterial: Buffer): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", keyMaterial, iv);
    const encrypted = Buffer.concat([
      cipher.update(plainSecret, "utf8"),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
  }

  decryptSecret(payload: string, keyMaterial: Buffer): string {
    const parts = payload.split(".");
    if (parts.length !== 3) {
      throw new Error("Malformed encrypted MFA payload");
    }
    const [ivB64, tagB64, dataB64] = parts as [string, string, string];
    const decipher = createDecipheriv(
      "aes-256-gcm",
      keyMaterial,
      Buffer.from(ivB64, "base64url"),
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64url")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  }

  generateRecoveryCodes(count = 10): {
    plainCodes: string[];
    hashedCodes: string[];
  } {
    const plainCodes: string[] = [];
    const hashedCodes: string[] = [];
    for (let i = 0; i < count; i++) {
      const code = `${randomBytes(2).toString("hex").toUpperCase()}-${randomBytes(2).toString("hex").toUpperCase()}`;
      plainCodes.push(code);
      hashedCodes.push(createHash("sha256").update(code).digest("hex"));
    }
    return { plainCodes, hashedCodes };
  }
}
