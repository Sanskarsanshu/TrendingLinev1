import { Inject, Injectable } from "@nestjs/common";
import type { Prisma } from "@trendinglines/database";
import { PasswordService } from "../common/crypto/password.service";
import { PrismaService } from "../prisma/prisma.service";

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "accesstoken",
  "refreshtoken",
  "secret",
  "authorization",
  "cookie",
]);

export function redactSensitiveMetadata(
  input: unknown,
): Prisma.InputJsonValue | undefined {
  if (input === null || input === undefined) return undefined;
  if (Array.isArray(input)) {
    return input.map((item) => redactSensitiveMetadata(item) ?? null);
  }
  if (typeof input === "object") {
    const out: Record<string, Prisma.InputJsonValue | null> = {};
    for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = redactSensitiveMetadata(val) ?? null;
      }
    }
    return out;
  }
  if (
    typeof input === "string" ||
    typeof input === "number" ||
    typeof input === "boolean"
  ) {
    return input;
  }
  return String(input);
}

export interface RecordAuditInput {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: unknown;
  ip?: string | null;
}

@Injectable()
export class AuditService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PasswordService) private readonly passwordService: PasswordService,
  ) {}

  async record(entry: RecordAuditInput): Promise<void> {
    const metadata = redactSensitiveMetadata(entry.metadata);
    const ipHash = entry.ip ? this.passwordService.sha256Hex(entry.ip) : null;

    await this.prisma.auditLog.create({
      data: {
        actorId: entry.actorId ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        ...(metadata !== undefined ? { metadata } : {}),
        ipHash,
      },
    });
  }
}
