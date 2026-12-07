import { Injectable } from "@nestjs/common";
import { Algorithm, hash as argon2Hash, verify as argon2Verify } from "@node-rs/argon2";
import { createHash, randomBytes } from "node:crypto";

@Injectable()
export class PasswordService {
  async hashPassword(plain: string): Promise<string> {
    return argon2Hash(plain, {
      algorithm: Algorithm.Argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  }

  async verifyPassword(digest: string, plain: string): Promise<boolean> {
    if (!digest || !plain) return false;
    try {
      return await argon2Verify(digest, plain);
    } catch {
      return false;
    }
  }

  sha256Hex(value: string): string {
    return createHash("sha256").update(value).digest("hex");
  }

  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  generateSecureToken(bytes = 32): string {
    return randomBytes(bytes).toString("base64url");
  }
}
