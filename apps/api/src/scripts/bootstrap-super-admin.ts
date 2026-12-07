import "dotenv/config";
import { PrismaClient } from "@trendinglines/database";
import { PasswordService } from "../common/crypto/password.service";

export interface BootstrapAdminConfig {
  name: string;
  email: string;
  password: string;
}

export interface BootstrapResult {
  created: boolean;
  reason?: string;
  adminId?: string;
  email?: string;
}

export async function bootstrapSuperAdmin(
  prisma: PrismaClient,
  passwordService: PasswordService,
  config: BootstrapAdminConfig,
): Promise<BootstrapResult> {
  if (!config.password || config.password.length < 12) {
    throw new Error(
      "INITIAL_ADMIN_PASSWORD must be provided via environment and be at least 12 characters.",
    );
  }

  const normalizedEmail = passwordService.normalizeEmail(config.email);
  if (!normalizedEmail) {
    throw new Error("INITIAL_ADMIN_EMAIL is required.");
  }

  const passwordHash = await passwordService.hashPassword(config.password);

  return prisma.$transaction(async (tx) => {
    const existingSuperAdmin = await tx.user.findFirst({
      where: { role: "SUPER_ADMIN", deletedAt: null },
    });

    if (existingSuperAdmin) {
      return {
        created: false,
        reason: "ACTIVE_SUPER_ADMIN_ALREADY_EXISTS",
        adminId: existingSuperAdmin.id,
        email: existingSuperAdmin.email,
      };
    }

    const emailConflict = await tx.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (emailConflict) {
      throw new Error(
        `Cannot bootstrap SUPER_ADMIN: email ${normalizedEmail} is already in use.`,
      );
    }

    const created = await tx.user.create({
      data: {
        name: config.name.trim() || "Sanskriti",
        email: normalizedEmail,
        passwordHash,
        role: "SUPER_ADMIN",
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
        mustChangePassword: true,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: created.id,
        action: "SUPER_ADMIN_BOOTSTRAPPED",
        entityType: "User",
        entityId: created.id,
      },
    });

    return {
      created: true,
      adminId: created.id,
      email: created.email,
    };
  });
}

async function runCli(): Promise<void> {
  const prisma = new PrismaClient();
  const passwordService = new PasswordService();

  try {
    const result = await bootstrapSuperAdmin(prisma, passwordService, {
      name: process.env.INITIAL_ADMIN_NAME || "Sanskriti",
      email: process.env.INITIAL_ADMIN_EMAIL || "Sanskriti81029@gmail.com",
      password: process.env.INITIAL_ADMIN_PASSWORD || "",
    });
    if (!result.created) {
      console.log(`Super Admin already initialized (${result.email}).`);
    } else {
      console.log(`Super Admin bootstrapped cleanly (${result.email}).`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  runCli().catch((err) => {
    console.error("Super Admin bootstrap failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
