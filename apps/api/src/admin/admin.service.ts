import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { AuditService } from "../audit/audit.service";
import { PasswordService } from "../common/crypto/password.service";
import { loadEnv } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import type {
  BanReaderDto,
  CreateAuditorDto,
  UpdateAuditorPermissionsDto,
  UpdateReaderStatusDto,
} from "./admin.dto";

@Injectable()
export class AdminService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PasswordService) private readonly passwordService: PasswordService,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  async createAuditor(
    dto: CreateAuditorDto,
    adminId: string,
    ip?: string | null,
  ) {
    const email = this.passwordService.normalizeEmail(dto.email);
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException({
        code: "EMAIL_CONFLICT",
        message: "An account with this email already exists.",
      });
    }

    const rawInviteToken = this.passwordService.generateSecureToken(32);
    const tokenHash = this.passwordService.sha256Hex(rawInviteToken);
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);

    const created = await this.prisma.$transaction(async (tx) => {
      const auditor = await tx.user.create({
        data: {
          name: dto.name,
          email,
          role: "AUDITOR",
          status: "PENDING_VERIFICATION",
          designation: dto.designation ?? "Editorial Auditor",
          mustChangePassword: true,
        },
      });

      await tx.auditorCategoryAssignment.createMany({
        data: dto.categoryIds.map((categoryId) => ({
          auditorId: auditor.id,
          categoryId,
        })),
      });

      await tx.auditorPermission.createMany({
        data: dto.permissions.map((permission) => ({
          auditorId: auditor.id,
          permission,
        })),
      });

      await tx.passwordResetToken.create({
        data: {
          userId: auditor.id,
          tokenHash,
          purpose: "INVITE",
          expiresAt,
        },
      });

      return auditor;
    });

    await this.auditService.record({
      actorId: adminId,
      action: "AUDITOR_PROVISIONED",
      entityType: "User",
      entityId: created.id,
      metadata: {
        categoryCount: dto.categoryIds.length,
        permissions: dto.permissions,
      },
      ip,
    });

    const env = loadEnv();
    return {
      auditor: {
        id: created.id,
        name: created.name,
        email: created.email,
        role: created.role,
        status: created.status,
      },
      inviteQueued: true,
      ...(env.NODE_ENV === "test" ? { devInviteToken: rawInviteToken } : {}),
    };
  }

  async listAuditors() {
    return this.prisma.user.findMany({
      where: { role: "AUDITOR", deletedAt: null },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        designation: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        auditorPermissions: { select: { permission: true } },
        auditorCategoryAssignments: {
          include: { category: { select: { id: true, name: true, slug: true } } },
        },
      },
    });
  }

  async updateAuditorPermissions(
    auditorId: string,
    dto: UpdateAuditorPermissionsDto,
    adminId: string,
    ip?: string | null,
  ) {
    const auditor = await this.prisma.user.findFirst({
      where: { id: auditorId, role: "AUDITOR", deletedAt: null },
    });
    if (!auditor) {
      throw new NotFoundException({
        code: "AUDITOR_NOT_FOUND",
        message: "Auditor account not found.",
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.auditorPermission.deleteMany({ where: { auditorId } });
      await tx.auditorPermission.createMany({
        data: dto.permissions.map((permission) => ({ auditorId, permission })),
      });

      if (dto.categoryIds) {
        await tx.auditorCategoryAssignment.deleteMany({ where: { auditorId } });
        if (dto.categoryIds.length > 0) {
          await tx.auditorCategoryAssignment.createMany({
            data: dto.categoryIds.map((categoryId) => ({
              auditorId,
              categoryId,
            })),
          });
        }
      }
    });

    await this.auditService.record({
      actorId: adminId,
      action: "AUDITOR_PERMISSIONS_UPDATED",
      entityType: "User",
      entityId: auditorId,
      metadata: {
        permissions: dto.permissions,
        categoryIds: dto.categoryIds,
      },
      ip,
    });

    return { updated: true };
  }

  async suspendAuditor(auditorId: string, adminId: string, ip?: string | null) {
    const auditor = await this.prisma.user.findFirst({
      where: { id: auditorId, role: "AUDITOR", deletedAt: null },
    });
    if (!auditor) {
      throw new NotFoundException({
        code: "AUDITOR_NOT_FOUND",
        message: "Auditor account not found.",
      });
    }

    await this.revokeUserSessionsAndSetStatus(auditorId, "SUSPENDED");
    await this.auditService.record({
      actorId: adminId,
      action: "AUDITOR_SUSPENDED",
      entityType: "User",
      entityId: auditorId,
      ip,
    });

    return { suspended: true };
  }

  async listReaders(search?: string, page = 1, limit = 20) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));
    const where = {
      role: "READER" as const,
      deletedAt: null,
      ...(search?.trim()
        ? {
            OR: [
              { name: { contains: search.trim(), mode: "insensitive" as const } },
              { email: { contains: search.trim(), mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          emailVerifiedAt: true,
          createdAt: true,
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      success: true,
      data: items,
      meta: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  }

  async updateReaderStatus(
    readerId: string,
    dto: UpdateReaderStatusDto,
    adminId: string,
    ip?: string | null,
  ) {
    const reader = await this.prisma.user.findFirst({
      where: { id: readerId, role: "READER", deletedAt: null },
    });
    if (!reader) {
      throw new NotFoundException({
        code: "READER_NOT_FOUND",
        message: "Reader account not found.",
      });
    }

    if (dto.status === "SUSPENDED") {
      await this.prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: readerId },
          data: { status: "SUSPENDED" },
        });
        await tx.userSuspension.create({
          data: {
            userId: readerId,
            issuedById: adminId,
            reason: dto.reason,
            expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
          },
        });
        await tx.session.updateMany({
          where: { userId: readerId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      });
    } else {
      await this.prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: readerId },
          data: { status: "ACTIVE" },
        });
        await tx.userSuspension.updateMany({
          where: { userId: readerId, liftedAt: null },
          data: { liftedAt: new Date() },
        });
      });
    }

    await this.auditService.record({
      actorId: adminId,
      action:
        dto.status === "SUSPENDED" ? "READER_SUSPENDED" : "READER_REACTIVATED",
      entityType: "User",
      entityId: readerId,
      metadata: { reason: dto.reason },
      ip,
    });

    return { status: dto.status };
  }

  async banReader(
    readerId: string,
    dto: BanReaderDto,
    adminId: string,
    ip?: string | null,
  ) {
    const reader = await this.prisma.user.findFirst({
      where: { id: readerId, role: "READER", deletedAt: null },
    });
    if (!reader) {
      throw new NotFoundException({
        code: "READER_NOT_FOUND",
        message: "Reader account not found.",
      });
    }

    const emailHash = this.passwordService.sha256Hex(
      this.passwordService.normalizeEmail(reader.email),
    );

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: readerId },
        data: { status: "BANNED" },
      });
      await tx.userBan.upsert({
        where: { restrictedEmailHash: emailHash },
        update: {
          issuedById: adminId,
          reason: dto.reason,
          bannedAt: new Date(),
          liftedAt: null,
        },
        create: {
          userId: readerId,
          issuedById: adminId,
          restrictedEmailHash: emailHash,
          reason: dto.reason,
        },
      });
      await tx.session.updateMany({
        where: { userId: readerId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    await this.auditService.record({
      actorId: adminId,
      action: "READER_BANNED",
      entityType: "User",
      entityId: readerId,
      metadata: { reason: dto.reason },
      ip,
    });

    return { banned: true };
  }

  async restoreReader(readerId: string, adminId: string, ip?: string | null) {
    const reader = await this.prisma.user.findFirst({
      where: { id: readerId, role: "READER" },
    });
    if (!reader) {
      throw new NotFoundException({
        code: "READER_NOT_FOUND",
        message: "Reader account not found.",
      });
    }
    if (reader.deletedAt !== null) {
      throw new BadRequestException({
        code: "ACCOUNT_DELETED",
        message: "Anonymized/deleted accounts cannot be restored.",
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: readerId },
        data: { status: "ACTIVE" },
      });
      await tx.userSuspension.updateMany({
        where: { userId: readerId, liftedAt: null },
        data: { liftedAt: new Date() },
      });
      await tx.userBan.updateMany({
        where: { userId: readerId, liftedAt: null },
        data: { liftedAt: new Date() },
      });
    });

    await this.auditService.record({
      actorId: adminId,
      action: "READER_RESTORED",
      entityType: "User",
      entityId: readerId,
      ip,
    });

    return { restored: true };
  }

  async listAuditLogs(page = 1, limit = 30) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));

    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
        orderBy: { createdAt: "desc" },
        include: {
          actor: { select: { id: true, name: true, role: true } },
        },
      }),
      this.prisma.auditLog.count(),
    ]);

    return {
      success: true,
      data: items,
      meta: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  }

  private async revokeUserSessionsAndSetStatus(
    userId: string,
    status: "SUSPENDED" | "BANNED",
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { status },
      });
      await tx.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }
}
