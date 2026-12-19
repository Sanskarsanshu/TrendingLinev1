import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import type { UserRole } from "@trendinglines/shared-types";
import { createHash, randomInt, randomUUID } from "node:crypto";
import jwt, { type SignOptions } from "jsonwebtoken";
import { AuditService } from "../audit/audit.service";
import { PasswordService } from "../common/crypto/password.service";
import { TotpService } from "../common/crypto/totp.service";
import { loadEnv } from "../config/env";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import {
  buildAccountNotificationEmail,
  buildEmailOtpEmail,
  buildEmailVerificationEmail,
  buildPasswordResetEmail,
  buildWelcomeEmail,
  EmailTransportService,
} from "../workers/email-transport.service";
import type {
  AcceptEditorInviteDto,
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  MfaVerifyDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from "./auth.dto";

export const REFRESH_COOKIE_NAME = "tl_refresh";

export interface RequestMetadata {
  ip?: string | null;
  userAgent?: string | null;
}

export interface SessionTokensResult {
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
  refreshExpiresAt: Date;
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    mustChangePassword: boolean;
    mfaEnabled: boolean;
  };
}

export interface MfaChallengeResult {
  requiresMfa: true;
  mfaChannel: "EMAIL_OTP";
  maskedEmail: string;
  message: string;
  devOtp?: string;
}

export type LoginOutcome = SessionTokensResult | MfaChallengeResult;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PasswordService) private readonly passwordService: PasswordService,
    @Inject(TotpService) private readonly totpService: TotpService,
    @Inject(AuditService) private readonly auditService: AuditService,
    @Optional()
    @Inject(EmailTransportService)
    private readonly emailTransport?: EmailTransportService,
    @Optional()
    @Inject(NotificationsService)
    private readonly notificationsService?: NotificationsService,
  ) {}

  private async dispatchTransactionalEmail(input: {
    userId: string;
    to: string;
    templateKey: string;
    idempotencyKey: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<void> {
    if (!this.emailTransport) return;
    const env = loadEnv();
    if (env.NODE_ENV === "test") return;

    const job = await this.prisma.emailJob.create({
      data: {
        recipientUserId: input.userId,
        recipientEmailSnapshot: input.to,
        templateKey: input.templateKey,
        idempotencyKey: input.idempotencyKey,
        status: "QUEUED",
      },
    });

    try {
      const res = await this.emailTransport.sendEmail({
        to: input.to,
        subject: input.subject,
        html: input.html,
        text: input.text,
        idempotencyKey: input.idempotencyKey,
      });
      await this.prisma.emailJob.update({
        where: { id: job.id },
        data: {
          status: "SENT",
          sentAt: new Date(),
          providerMessageId: res.providerMessageId,
          attemptCount: 1,
        },
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      await this.prisma.emailJob.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          attemptCount: 1,
          lastErrorCode: errMsg.slice(0, 120),
        },
      });
      this.logger.warn(
        `Transactional email (${input.templateKey}) failed for ${input.to}: ${errMsg}`,
      );
    }
  }

  async registerReader(dto: RegisterDto, meta: RequestMetadata) {
    const email = this.passwordService.normalizeEmail(dto.email);
    const emailHash = this.passwordService.sha256Hex(email);

    const activeBan = await this.prisma.userBan.findUnique({
      where: { restrictedEmailHash: emailHash },
    });
    if (activeBan && activeBan.liftedAt === null) {
      throw new ForbiddenException({
        code: "EMAIL_RESTRICTED",
        message: "This email address cannot be used to register an account.",
      });
    }

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException({
        code: "EMAIL_ALREADY_REGISTERED",
        message: "An account with this email already exists.",
      });
    }

    const passwordHash = await this.passwordService.hashPassword(dto.password);
    const rawVerifyToken = this.passwordService.generateSecureToken(32);
    const tokenHash = this.passwordService.sha256Hex(rawVerifyToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: dto.name,
          email,
          passwordHash,
          role: "READER",
          status: "PENDING_VERIFICATION",
        },
      });
      await tx.emailVerificationToken.create({
        data: {
          userId: created.id,
          tokenHash,
          expiresAt,
        },
      });
      return created;
    });

    await this.auditService.record({
      actorId: user.id,
      action: "READER_REGISTERED",
      entityType: "User",
      entityId: user.id,
      ip: meta.ip,
    });

    const env = loadEnv();
    const verifyUrl = `${env.WEB_URL}/verify-email?token=${encodeURIComponent(rawVerifyToken)}`;
    const verifyEmail = buildEmailVerificationEmail({
      recipientName: user.name,
      verifyUrl,
    });
    await this.dispatchTransactionalEmail({
      userId: user.id,
      to: user.email,
      templateKey: "EMAIL_VERIFICATION",
      idempotencyKey: `email_verify:${user.id}:${tokenHash.slice(0, 16)}`,
      ...verifyEmail,
    });

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
      },
      verificationQueued: true,
      ...(env.NODE_ENV === "test" ? { devVerificationToken: rawVerifyToken } : {}),
    };
  }

  async verifyEmail(dto: VerifyEmailDto, meta: RequestMetadata) {
    const tokenHash = this.passwordService.sha256Hex(dto.token);
    const record = await this.prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !record ||
      record.usedAt !== null ||
      record.expiresAt <= new Date()
    ) {
      throw new BadRequestException({
        code: "INVALID_VERIFICATION_TOKEN",
        message: "Verification token is invalid or expired.",
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.emailVerificationToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });
      await tx.user.update({
        where: { id: record.userId },
        data: {
          status: "ACTIVE",
          emailVerifiedAt: new Date(),
        },
      });
    });

    await this.auditService.record({
      actorId: record.userId,
      action: "EMAIL_VERIFIED",
      entityType: "User",
      entityId: record.userId,
      ip: meta.ip,
    });

    const env = loadEnv();
    if (this.notificationsService) {
      void this.notificationsService.createNotification({
        recipientUserId: record.userId,
        type: "ACCOUNT_WELCOME",
        title: "Welcome to TrendingLines!",
        body: "Your email address is verified. Personalize your topics and email alerts anytime.",
      });
    }
    const welcomeEmail = buildWelcomeEmail({
      recipientName: record.user.name,
      dashboardUrl: `${env.WEB_URL}/account`,
    });
    await this.dispatchTransactionalEmail({
      userId: record.userId,
      to: record.user.email,
      templateKey: "WELCOME",
      idempotencyKey: `welcome:${record.userId}:${record.id}`,
      ...welcomeEmail,
    });

    return { verified: true };
  }

  async login(dto: LoginDto, meta: RequestMetadata): Promise<LoginOutcome> {
    const email = this.passwordService.normalizeEmail(dto.email);
    const ipHash = meta.ip ? this.passwordService.sha256Hex(meta.ip) : null;
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { mfaMethods: true },
    });

    if (!user || !user.passwordHash) {
      await this.prisma.loginAttempt.create({
        data: {
          userId: user?.id ?? null,
          email,
          ipHash,
          success: false,
          reason: "INVALID_CREDENTIALS",
        },
      });
      throw new UnauthorizedException({
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
      });
    }

    const validPassword = await this.passwordService.verifyPassword(
      user.passwordHash,
      dto.password,
    );
    if (!validPassword) {
      await this.prisma.loginAttempt.create({
        data: {
          userId: user.id,
          email,
          ipHash,
          success: false,
          reason: "INVALID_PASSWORD",
        },
      });
      throw new UnauthorizedException({
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
      });
    }

    if (user.status !== "ACTIVE" || user.deletedAt !== null) {
      await this.prisma.loginAttempt.create({
        data: {
          userId: user.id,
          email,
          ipHash,
          success: false,
          reason: `ACCOUNT_${user.status}`,
        },
      });
      throw new ForbiddenException({
        code: "ACCOUNT_NOT_ACTIVE",
        message: "Your account is not active. Verify your email or contact support.",
      });
    }

    let mfaVerified = !user.mfaEnabled;
    if (user.mfaEnabled) {
      const mfaCode = dto.mfaCode?.trim();
      if (!mfaCode) {
        const otp = String(randomInt(100000, 1000000));
        const otpHash = this.passwordService.sha256Hex(`${user.id}:${otp}`);
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
        const otpId = randomUUID();

        const otpIdempotencyKey = `email_otp:${user.id}:${otpId}`;
        await this.prisma.$transaction(async (tx) => {
          await tx.passwordResetToken.updateMany({
            where: { userId: user.id, purpose: "EMAIL_MFA_OTP", usedAt: null },
            data: { usedAt: new Date() },
          });
          await tx.passwordResetToken.create({
            data: {
              id: otpId,
              userId: user.id,
              tokenHash: otpHash,
              purpose: "EMAIL_MFA_OTP",
              expiresAt,
            },
          });
          await tx.emailJob.create({
            data: {
              recipientUserId: user.id,
              recipientEmailSnapshot: user.email,
              templateKey: "ADMIN_LOGIN_EMAIL_OTP",
              idempotencyKey: otpIdempotencyKey,
              status: "QUEUED",
            },
          });
        });

        const env = loadEnv();
        if (this.emailTransport && env.NODE_ENV !== "test") {
          const otpEmail = buildEmailOtpEmail({
            recipientName: user.name,
            otpCode: otp,
            expiresMinutes: 10,
          });
          try {
            const sendRes = await this.emailTransport.sendEmail({
              to: user.email,
              subject: otpEmail.subject,
              html: otpEmail.html,
              text: otpEmail.text,
              idempotencyKey: otpIdempotencyKey,
            });
            await this.prisma.emailJob.updateMany({
              where: { idempotencyKey: otpIdempotencyKey },
              data: {
                status: "SENT",
                sentAt: new Date(),
                providerMessageId: sendRes.providerMessageId,
                attemptCount: 1,
              },
            });
          } catch (err) {
            const errMsg = err instanceof Error ? err.message : String(err);
            await this.prisma.emailJob.updateMany({
              where: { idempotencyKey: otpIdempotencyKey },
              data: {
                status: "FAILED",
                attemptCount: 1,
                lastErrorCode: errMsg.slice(0, 120),
              },
            });
            this.logger.warn(
              `Admin OTP email delivery failed for ${this.maskEmail(user.email)}: ${errMsg}`,
            );
            if (env.NODE_ENV === "development") {
              this.logger.warn(
                `[DEV FALLBACK] Admin login OTP for ${this.maskEmail(user.email)}: ${otp} (valid 10m)`,
              );
            }
          }
        }

        await this.auditService.record({
          actorId: user.id,
          action: "LOGIN_EMAIL_OTP_SENT",
          entityType: "User",
          entityId: user.id,
          ip: meta.ip,
        });

        return {
          requiresMfa: true,
          mfaChannel: "EMAIL_OTP",
          maskedEmail: this.maskEmail(user.email),
          message: `A 6-digit verification OTP has been sent to ${this.maskEmail(user.email)}.`,
          ...(env.NODE_ENV === "test" ? { devOtp: otp } : {}),
        };
      }
      mfaVerified = await this.verifyUserMfaCode(user.id, mfaCode);
      if (!mfaVerified) {
        await this.prisma.loginAttempt.create({
          data: {
            userId: user.id,
            email,
            ipHash,
            success: false,
            reason: "INVALID_MFA_CODE",
          },
        });
        throw new UnauthorizedException({
          code: "INVALID_MFA_CODE",
          message: "Invalid MFA verification code.",
        });
      }
    }

    await this.prisma.loginAttempt.create({
      data: {
        userId: user.id,
        email,
        ipHash,
        success: true,
      },
    });

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return this.createSessionWithTokens(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role as UserRole,
        mustChangePassword: user.mustChangePassword,
        mfaEnabled: user.mfaEnabled,
      },
      mfaVerified,
      meta,
    );
  }

  async refreshSession(
    rawRefreshToken: string | undefined,
    meta: RequestMetadata,
  ): Promise<SessionTokensResult> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException({
        code: "MISSING_REFRESH_TOKEN",
        message: "Refresh token cookie is missing.",
      });
    }

    const tokenHash = this.passwordService.sha256Hex(rawRefreshToken);
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        session: {
          include: { user: true },
        },
      },
    });

    if (!existing) {
      throw new UnauthorizedException({
        code: "INVALID_REFRESH_TOKEN",
        message: "Refresh token is invalid.",
      });
    }

    // Reuse detection: if already consumed or revoked, revoke the entire family & session
    if (existing.usedAt !== null || existing.revokedAt !== null) {
      await this.prisma.$transaction(async (tx) => {
        await tx.refreshToken.updateMany({
          where: { familyId: existing.familyId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        await tx.session.update({
          where: { id: existing.sessionId },
          data: { revokedAt: new Date() },
        });
      });

      await this.auditService.record({
        actorId: existing.session.userId,
        action: "REFRESH_TOKEN_REUSE_DETECTED",
        entityType: "Session",
        entityId: existing.sessionId,
        metadata: { familyId: existing.familyId },
        ip: meta.ip,
      });

      if (this.notificationsService) {
        void this.notificationsService.createNotification({
          recipientUserId: existing.session.userId,
          type: "SECURITY_ALERT",
          title: "Security alert: suspicious session activity blocked",
          body: "Refresh token reuse was detected and your active sessions were revoked automatically.",
        });
        void this.notificationsService.notifyActiveAdmins({
          excludeUserId: existing.session.userId,
          type: "SECURITY_ALERT",
          title: "Security alert: refresh token reuse detected",
          body: `Session family ${existing.familyId.slice(0, 8)} was revoked automatically. Inspect Audit Logs.`,
        });
      }

      throw new UnauthorizedException({
        code: "REFRESH_TOKEN_REUSE_DETECTED",
        message: "Refresh token reuse detected. Session family has been revoked.",
      });
    }

    if (
      existing.expiresAt <= new Date() ||
      existing.session.revokedAt !== null ||
      existing.session.expiresAt <= new Date()
    ) {
      throw new UnauthorizedException({
        code: "REFRESH_TOKEN_EXPIRED",
        message: "Refresh session has expired.",
      });
    }

    const user = existing.session.user;
    if (user.status !== "ACTIVE" || user.deletedAt !== null) {
      throw new UnauthorizedException({
        code: "ACCOUNT_INACTIVE",
        message: "Account is no longer active.",
      });
    }

    const env = loadEnv();
    const newRawRefresh = this.passwordService.generateSecureToken(48);
    const newRefreshHash = this.passwordService.sha256Hex(newRawRefresh);
    const refreshExpiresAt = new Date(
      Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    );

    const newRecord = await this.prisma.$transaction(async (tx) => {
      const nextToken = await tx.refreshToken.create({
        data: {
          sessionId: existing.sessionId,
          tokenHash: newRefreshHash,
          familyId: existing.familyId,
          expiresAt: refreshExpiresAt,
        },
      });
      await tx.refreshToken.update({
        where: { id: existing.id },
        data: {
          usedAt: new Date(),
          replacedByTokenId: nextToken.id,
        },
      });
      await tx.session.update({
        where: { id: existing.sessionId },
        data: { lastUsedAt: new Date() },
      });
      return nextToken;
    });

    const accessToken = this.signAccessToken({
      userId: user.id,
      role: user.role as UserRole,
      sessionId: existing.sessionId,
      mfaVerified: user.mfaEnabled,
      jti: newRecord.id,
    });

    return {
      accessToken,
      refreshToken: newRawRefresh,
      csrfToken: this.passwordService.generateSecureToken(24),
      refreshExpiresAt,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role as UserRole,
        mustChangePassword: user.mustChangePassword,
        mfaEnabled: user.mfaEnabled,
      },
    };
  }

  async logoutSession(
    sessionId: string,
    actorId: string,
    meta: RequestMetadata,
    pushEndpoint?: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await tx.session.update({
        where: { id: sessionId },
        data: { revokedAt: new Date() },
      });
      await tx.refreshToken.updateMany({
        where: { sessionId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (pushEndpoint) {
        await tx.pushSubscription?.updateMany?.({
          where: { readerId: actorId, endpoint: pushEndpoint, isActive: true },
          data: { isActive: false },
        });
      }
    });

    await this.auditService.record({
      actorId,
      action: "SESSION_LOGOUT",
      entityType: "Session",
      entityId: sessionId,
      ip: meta.ip,
    });

    return { loggedOut: true };
  }

  async logoutAllSessions(userId: string, meta: RequestMetadata) {
    const activeSessions = await this.prisma.session.findMany({
      where: { userId, revokedAt: null },
      select: { id: true },
    });
    const sessionIds = activeSessions.map((s: { id: string }) => s.id);

    await this.prisma.$transaction(async (tx) => {
      await tx.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (sessionIds.length > 0) {
        await tx.refreshToken.updateMany({
          where: { sessionId: { in: sessionIds }, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      await tx.pushSubscription?.updateMany?.({
        where: { readerId: userId, isActive: true },
        data: { isActive: false },
      });
    });

    await this.auditService.record({
      actorId: userId,
      action: "ALL_SESSIONS_REVOKED",
      entityType: "User",
      entityId: userId,
      ip: meta.ip,
    });

    if (this.notificationsService && sessionIds.length > 0) {
      void this.notificationsService.createNotification({
        recipientUserId: userId,
        type: "SECURITY_ALERT",
        title: "All active sessions signed out",
        body: `Revoked ${sessionIds.length} active session(s) across your devices.`,
      });
    }

    return { revokedCount: sessionIds.length };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        editorPermissions: true,
        editorCategoryAssignments: { include: { category: true } },
        oauthAccounts: { select: { provider: true, providerEmail: true } },
      },
    });
    if (!user) {
      throw new UnauthorizedException({
        code: "USER_NOT_FOUND",
        message: "Authenticated user not found.",
      });
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      designation: user.designation,
      bio: user.bio,
      profileImageUrl: user.profileImageUrl,
      mfaEnabled: user.mfaEnabled,
      mustChangePassword: user.mustChangePassword,
      permissions: user.editorPermissions.map(
        (p: { permission: string }) => p.permission,
      ),
      assignedCategories: user.editorCategoryAssignments.map((a) => ({
        id: a.category.id,
        name: a.category.name,
        slug: a.category.slug,
      })),
      oauthAccounts: user.oauthAccounts,
    };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const email = this.passwordService.normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (user && user.status === "ACTIVE" && user.deletedAt === null) {
      const rawToken = this.passwordService.generateSecureToken(32);
      const tokenHash = this.passwordService.sha256Hex(rawToken);
      await this.prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          purpose: "RESET",
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });

      const env = loadEnv();
      const resetUrl = `${env.WEB_URL}/reset-password?token=${encodeURIComponent(rawToken)}`;
      const resetEmail = buildPasswordResetEmail({
        recipientName: user.name,
        resetUrl,
      });
      await this.dispatchTransactionalEmail({
        userId: user.id,
        to: user.email,
        templateKey: "PASSWORD_RESET",
        idempotencyKey: `password_reset:${user.id}:${tokenHash.slice(0, 16)}`,
        ...resetEmail,
      });
    }

    return {
      message: "If an eligible account exists, a password reset link has been queued.",
    };
  }

  async resetPassword(dto: ResetPasswordDto, meta: RequestMetadata) {
    const tokenHash = this.passwordService.sha256Hex(dto.token);
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (
      !record ||
      record.purpose !== "RESET" ||
      record.usedAt !== null ||
      record.expiresAt <= new Date()
    ) {
      throw new BadRequestException({
        code: "INVALID_RESET_TOKEN",
        message: "Password reset token is invalid or expired.",
      });
    }

    const passwordHash = await this.passwordService.hashPassword(dto.newPassword);
    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });
      await tx.user.update({
        where: { id: record.userId },
        data: { passwordHash, mustChangePassword: false },
      });
    });

    await this.logoutAllSessions(record.userId, meta);
    await this.auditService.record({
      actorId: record.userId,
      action: "PASSWORD_RESET_COMPLETED",
      entityType: "User",
      entityId: record.userId,
      ip: meta.ip,
    });

    if (this.notificationsService) {
      void this.notificationsService.createNotification({
        recipientUserId: record.userId,
        type: "SECURITY_ALERT",
        title: "Your password was reset",
        body: "Your password was reset and all prior sessions were signed out.",
      });
    }

    return { reset: true };
  }

  async changePassword(
    userId: string,
    currentSessionId: string,
    dto: ChangePasswordDto,
    meta: RequestMetadata,
  ) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt !== null) {
      throw new UnauthorizedException({
        code: "USER_NOT_FOUND",
        message: "Authenticated user not found.",
      });
    }
    if (!user.passwordHash) {
      throw new BadRequestException({
        code: "PASSWORD_NOT_SET",
        message: "This account signs in via external SSO and has no password.",
      });
    }

    const matches = await this.passwordService.verifyPassword(
      user.passwordHash,
      dto.currentPassword,
    );
    if (!matches) {
      throw new BadRequestException({
        code: "INVALID_CURRENT_PASSWORD",
        message: "Current password is incorrect.",
      });
    }
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException({
        code: "PASSWORD_REUSE_NOT_ALLOWED",
        message: "New password must differ from your current password.",
      });
    }

    const newHash = await this.passwordService.hashPassword(dto.newPassword);
    const otherSessions = await this.prisma.session.findMany({
      where: { userId, revokedAt: null, id: { not: currentSessionId } },
      select: { id: true },
    });
    const otherSessionIds = otherSessions.map((s: { id: string }) => s.id);

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash: newHash, mustChangePassword: false },
      });
      if (otherSessionIds.length > 0) {
        await tx.session.updateMany({
          where: { id: { in: otherSessionIds }, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        await tx.refreshToken.updateMany({
          where: { sessionId: { in: otherSessionIds }, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    });

    await this.auditService.record({
      actorId: userId,
      action: "PASSWORD_CHANGED",
      entityType: "User",
      entityId: userId,
      ip: meta.ip,
      metadata: { revokedOtherSessions: otherSessionIds.length },
    });

    const env = loadEnv();
    const securityEmail = buildAccountNotificationEmail({
      recipientName: user.name,
      headline: "Your password was changed",
      message:
        "Your TrendingLines account password was updated. If you did not authorize this change, use password recovery immediately and contact your administrator.",
      actionLabel: "Review Account Security",
      actionUrl: `${env.WEB_URL}/portal`,
    });
    await this.dispatchTransactionalEmail({
      userId: user.id,
      to: user.email,
      templateKey: "ACCOUNT_NOTIFICATION",
      idempotencyKey: `pw_changed:${user.id}:${Date.now()}`,
      ...securityEmail,
    });

    if (this.notificationsService) {
      void this.notificationsService.createNotification({
        recipientUserId: user.id,
        type: "SECURITY_ALERT",
        title: "Your password was changed",
        body:
          otherSessionIds.length > 0
            ? `Password updated and ${otherSessionIds.length} other session(s) signed out.`
            : "Your account password was updated cleanly.",
      });
    }

    return {
      changed: true,
      revokedOtherSessions: otherSessionIds.length,
    };
  }

  async toggleEmailOtpMfa(
    userId: string,
    enabled: boolean,
    meta: RequestMetadata,
  ) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { mfaEnabled: enabled },
      select: { id: true, mfaEnabled: true },
    });

    await this.auditService.record({
      actorId: userId,
      action: enabled ? "EMAIL_OTP_MFA_ENABLED" : "EMAIL_OTP_MFA_DISABLED",
      entityType: "User",
      entityId: userId,
      ip: meta.ip,
    });

    if (this.notificationsService) {
      void this.notificationsService.createNotification({
        recipientUserId: userId,
        type: "SECURITY_ALERT",
        title: enabled ? "Email OTP MFA enabled" : "Email OTP MFA disabled",
        body: enabled
          ? "Two-step Email OTP verification is now active for your sign-ins."
          : "Email OTP verification was turned off on your account.",
      });
    }

    return {
      mfaEnabled: user.mfaEnabled,
      channel: "EMAIL_OTP" as const,
    };
  }

  async acceptEditorInvite(dto: AcceptEditorInviteDto, meta: RequestMetadata) {
    const tokenHash = this.passwordService.sha256Hex(dto.token);
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !record ||
      record.purpose !== "INVITE" ||
      record.usedAt !== null ||
      record.expiresAt <= new Date() ||
      record.user.role !== "EDITOR"
    ) {
      throw new BadRequestException({
        code: "INVALID_EDITOR_INVITE",
        message: "Editor invitation token is invalid or expired.",
      });
    }

    const passwordHash = await this.passwordService.hashPassword(dto.password);
    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });
      await tx.user.update({
        where: { id: record.userId },
        data: {
          passwordHash,
          ...(dto.name ? { name: dto.name } : {}),
          status: "ACTIVE",
          emailVerifiedAt: new Date(),
          mustChangePassword: false,
        },
      });
    });

    await this.auditService.record({
      actorId: record.userId,
      action: "EDITOR_INVITE_ACCEPTED",
      entityType: "User",
      entityId: record.userId,
      ip: meta.ip,
    });

    if (this.notificationsService) {
      void this.notificationsService.createNotification({
        recipientUserId: record.userId,
        type: "ACCOUNT_WELCOME",
        title: "Welcome to TrendingLines Editor Studio",
        body: "Your editorial account is active. You can now draft and manage stories in your assigned categories.",
      });
      void this.notificationsService.notifyActiveAdmins({
        excludeUserId: record.userId,
        type: "EDITOR_INVITE_ACCEPTED",
        title: `Editor accepted invite: ${dto.name ?? record.user.name}`,
        body: "A newly provisioned Editor activated their account and is ready in Editor Studio.",
      });
    }

    return { activated: true };
  }

  async setupMfa(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException("User not found");
    }

    const env = loadEnv();
    const secret = this.totpService.generateBase32Secret(20);
    const encrypted = this.totpService.encryptSecret(secret, env.mfaKeyBuffer);
    const { plainCodes, hashedCodes } = this.totpService.generateRecoveryCodes(10);

    await this.prisma.$transaction(async (tx) => {
      await tx.mfaMethod.deleteMany({ where: { userId } });
      await tx.mfaRecoveryCode.deleteMany({ where: { userId } });

      await tx.mfaMethod.create({
        data: {
          userId,
          type: "TOTP",
          secretEncrypted: encrypted,
        },
      });
      await tx.mfaRecoveryCode.createMany({
        data: hashedCodes.map((codeHash) => ({ userId, codeHash })),
      });
    });

    return {
      otpauthUri: this.totpService.buildOtpAuthUri(user.email, secret),
      manualKey: secret,
      recoveryCodes: plainCodes,
    };
  }

  async verifyAndEnableMfa(
    userId: string,
    sessionId: string,
    dto: MfaVerifyDto,
    meta: RequestMetadata,
  ) {
    const env = loadEnv();
    const method = await this.prisma.mfaMethod.findFirst({
      where: { userId, type: "TOTP" },
    });
    if (!method) {
      throw new BadRequestException({
        code: "MFA_NOT_INITIALIZED",
        message: "Run MFA setup before verification.",
      });
    }

    const secret = this.totpService.decryptSecret(
      method.secretEncrypted,
      env.mfaKeyBuffer,
    );
    if (!this.totpService.verifyCode(secret, dto.code)) {
      throw new BadRequestException({
        code: "INVALID_MFA_CODE",
        message: "The provided 6-digit authenticator code is invalid.",
      });
    }

    const user = await this.prisma.$transaction(async (tx) => {
      await tx.mfaMethod.update({
        where: { id: method.id },
        data: { verifiedAt: new Date() },
      });
      return tx.user.update({
        where: { id: userId },
        data: { mfaEnabled: true },
      });
    });

    await this.auditService.record({
      actorId: userId,
      action: "MFA_ENABLED",
      entityType: "User",
      entityId: userId,
      ip: meta.ip,
    });

    const accessToken = this.signAccessToken({
      userId: user.id,
      role: user.role as UserRole,
      sessionId,
      mfaVerified: true,
    });

    return { mfaEnabled: true, accessToken };
  }

  getAuthProvidersStatus(): { googleEnabled: boolean } {
    const env = loadEnv();
    const googleEnabled = Boolean(
      env.GOOGLE_CLIENT_ID?.trim() &&
        env.GOOGLE_CLIENT_SECRET?.trim() &&
        env.GOOGLE_CALLBACK_URL?.trim(),
    );
    return { googleEnabled };
  }

  startGoogleOAuth(): {
    authorizationUrl: string;
    state: string;
    nonce: string;
    codeVerifier: string;
  } {
    const env = loadEnv();
    if (!env.GOOGLE_CLIENT_ID.trim() || !env.GOOGLE_CLIENT_SECRET.trim()) {
      throw new ServiceUnavailableException({
        code: "OAUTH_NOT_CONFIGURED",
        message: "Google OAuth credentials are not configured on this server.",
      });
    }

    const state = this.passwordService.generateSecureToken(24);
    const nonce = this.passwordService.generateSecureToken(24);
    const codeVerifier = this.passwordService.generateSecureToken(48);
    const codeChallenge = createHash("sha256")
      .update(codeVerifier)
      .digest("base64url");

    const params = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: env.GOOGLE_CALLBACK_URL,
      response_type: "code",
      scope: "openid email profile",
      state,
      nonce,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      access_type: "online",
      prompt: "select_account",
    });

    return {
      authorizationUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      state,
      nonce,
      codeVerifier,
    };
  }

  async completeGoogleOAuth(
    params: {
      code: string;
      state: string;
      expectedState: string | undefined;
      codeVerifier: string | undefined;
    },
    meta: RequestMetadata,
  ): Promise<SessionTokensResult> {
    const env = loadEnv();
    if (!env.GOOGLE_CLIENT_ID.trim() || !env.GOOGLE_CLIENT_SECRET.trim()) {
      throw new ServiceUnavailableException({
        code: "OAUTH_NOT_CONFIGURED",
        message: "Google OAuth credentials are not configured.",
      });
    }

    if (
      !params.code?.trim() ||
      !params.state?.trim() ||
      !params.expectedState ||
      params.state !== params.expectedState ||
      !params.codeVerifier
    ) {
      throw new UnauthorizedException({
        code: "OAUTH_STATE_INVALID",
        message: "Invalid OAuth state or PKCE verifier.",
      });
    }

    let tokenRes: globalThis.Response;
    try {
      tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: env.GOOGLE_CLIENT_ID.trim(),
          client_secret: env.GOOGLE_CLIENT_SECRET.trim(),
          code: params.code,
          code_verifier: params.codeVerifier,
          grant_type: "authorization_code",
          redirect_uri: env.GOOGLE_CALLBACK_URL,
        }),
      });
    } catch {
      throw new UnauthorizedException({
        code: "OAUTH_EXCHANGE_FAILED",
        message: "Could not reach Google OAuth token endpoint.",
      });
    }

    if (!tokenRes.ok) {
      throw new UnauthorizedException({
        code: "OAUTH_EXCHANGE_FAILED",
        message: "Failed to exchange Google authorization code.",
      });
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      throw new UnauthorizedException({
        code: "OAUTH_TOKEN_MISSING",
        message: "Google access token missing.",
      });
    }

    let userinfoRes: globalThis.Response;
    try {
      userinfoRes = await fetch(
        "https://openidconnect.googleapis.com/v1/userinfo",
        {
          headers: { Authorization: `Bearer ${tokenJson.access_token}` },
        },
      );
    } catch {
      throw new UnauthorizedException({
        code: "OAUTH_USERINFO_FAILED",
        message: "Could not reach Google userinfo endpoint.",
      });
    }

    if (!userinfoRes.ok) {
      throw new UnauthorizedException({
        code: "OAUTH_USERINFO_FAILED",
        message: "Failed to fetch verified Google profile.",
      });
    }

    const profile = (await userinfoRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!profile.sub || !profile.email || !profile.email_verified) {
      throw new UnauthorizedException({
        code: "OAUTH_EMAIL_UNVERIFIED",
        message: "Google account must have a verified email address.",
      });
    }

    const email = this.passwordService.normalizeEmail(profile.email);
    const emailHash = this.passwordService.sha256Hex(email);
    const activeBan = await this.prisma.userBan.findUnique({
      where: { restrictedEmailHash: emailHash },
    });
    if (activeBan && activeBan.liftedAt === null) {
      throw new ForbiddenException({
        code: "EMAIL_RESTRICTED",
        message: "This email is restricted from accessing the platform.",
      });
    }

    const linked = await this.prisma.oAuthAccount.findUnique({
      where: {
        provider_providerSubject: {
          provider: "google",
          providerSubject: profile.sub,
        },
      },
      include: { user: true },
    });

    let user = linked?.user ?? null;
    let isNewRegistration = false;
    let newlyLinked = false;

    if (user) {
      if (user.role !== "READER") {
        throw new ForbiddenException({
          code: "OAUTH_STAFF_PORTAL_REQUIRED",
          message:
            "Staff accounts cannot sign in via Reader Google OAuth. Use the Staff Portal.",
        });
      }
    } else {
      const existingByEmail = await this.prisma.user.findUnique({
        where: { email },
      });

      if (existingByEmail) {
        if (existingByEmail.role !== "READER") {
          throw new ForbiddenException({
            code: "OAUTH_STAFF_PORTAL_REQUIRED",
            message:
              "Staff accounts cannot sign in via Reader Google OAuth. Use the Staff Portal.",
          });
        }
        if (
          existingByEmail.deletedAt !== null ||
          (existingByEmail.status !== "ACTIVE" &&
            existingByEmail.status !== "PENDING_VERIFICATION")
        ) {
          throw new ForbiddenException({
            code: "ACCOUNT_NOT_ACTIVE",
            message: "Account is suspended, banned, or inactive.",
          });
        }

        user = await this.prisma.$transaction(async (tx) => {
          await tx.oAuthAccount.create({
            data: {
              userId: existingByEmail.id,
              provider: "google",
              providerSubject: profile.sub!,
              providerEmail: email,
            },
          });
          return tx.user.update({
            where: { id: existingByEmail.id },
            data: {
              status: "ACTIVE",
              emailVerifiedAt: existingByEmail.emailVerifiedAt ?? new Date(),
              profileImageUrl:
                existingByEmail.profileImageUrl ?? profile.picture ?? null,
            },
          });
        });
        newlyLinked = true;
      } else {
        user = await this.prisma.$transaction(async (tx) => {
          const created = await tx.user.create({
            data: {
              name: profile.name?.trim() || email.split("@")[0] || "Reader",
              email,
              role: "READER",
              status: "ACTIVE",
              emailVerifiedAt: new Date(),
              profileImageUrl: profile.picture ?? null,
            },
          });
          await tx.oAuthAccount.create({
            data: {
              userId: created.id,
              provider: "google",
              providerSubject: profile.sub!,
              providerEmail: email,
            },
          });
          return created;
        });
        isNewRegistration = true;
      }
    }

    if (user.status !== "ACTIVE" || user.deletedAt !== null) {
      throw new ForbiddenException({
        code: "ACCOUNT_NOT_ACTIVE",
        message: "Account is suspended, banned, or inactive.",
      });
    }

    await this.auditService.record({
      actorId: user.id,
      action: isNewRegistration
        ? "READER_GOOGLE_REGISTERED"
        : newlyLinked
          ? "GOOGLE_OAUTH_LINKED"
          : "GOOGLE_OAUTH_LOGIN",
      entityType: "User",
      entityId: user.id,
      ip: meta.ip,
    });

    if (isNewRegistration) {
      if (this.notificationsService) {
        void this.notificationsService.createNotification({
          recipientUserId: user.id,
          type: "ACCOUNT_WELCOME",
          title: "Welcome to TrendingLines!",
          body: "Your Google account is connected. Personalize your topics and email alerts anytime.",
        });
      }
      const welcomeEmail = buildWelcomeEmail({
        recipientName: user.name,
        dashboardUrl: `${env.WEB_URL}/account`,
      });
      await this.dispatchTransactionalEmail({
        userId: user.id,
        to: user.email,
        templateKey: "WELCOME",
        idempotencyKey: `welcome_google:${user.id}`,
        ...welcomeEmail,
      });
    }

    return this.createSessionWithTokens(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role as UserRole,
        mustChangePassword: user.mustChangePassword,
        mfaEnabled: user.mfaEnabled,
      },
      false,
      meta,
    );
  }

  private maskEmail(email: string): string {
    const [local = "", domain = ""] = email.split("@");
    const visible = local.slice(0, 2);
    return `${visible}***@${domain}`;
  }

  private async verifyUserMfaCode(userId: string, code: string): Promise<boolean> {
    const otpHash = this.passwordService.sha256Hex(`${userId}:${code}`);
    const emailOtp = await this.prisma.passwordResetToken.findFirst({
      where: {
        userId,
        purpose: "EMAIL_MFA_OTP",
        tokenHash: otpHash,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
    if (emailOtp) {
      await this.prisma.passwordResetToken.update({
        where: { id: emailOtp.id },
        data: { usedAt: new Date() },
      });
      return true;
    }

    const env = loadEnv();
    const method = await this.prisma.mfaMethod.findFirst({
      where: { userId, type: "TOTP", verifiedAt: { not: null } },
    });
    if (method) {
      const secret = this.totpService.decryptSecret(
        method.secretEncrypted,
        env.mfaKeyBuffer,
      );
      if (this.totpService.verifyCode(secret, code)) {
        return true;
      }
    }

    const codeHash = this.passwordService.sha256Hex(code.toUpperCase());
    const recovery = await this.prisma.mfaRecoveryCode.findFirst({
      where: { userId, codeHash, usedAt: null },
    });
    if (recovery) {
      await this.prisma.mfaRecoveryCode.update({
        where: { id: recovery.id },
        data: { usedAt: new Date() },
      });
      return true;
    }

    return false;
  }

  private async createSessionWithTokens(
    user: SessionTokensResult["user"],
    mfaVerified: boolean,
    meta: RequestMetadata,
  ): Promise<SessionTokensResult> {
    const env = loadEnv();
    const refreshExpiresAt = new Date(
      Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    );
    const rawRefresh = this.passwordService.generateSecureToken(48);
    const refreshHash = this.passwordService.sha256Hex(rawRefresh);
    const familyId = randomUUID();
    const ipHash = meta.ip ? this.passwordService.sha256Hex(meta.ip) : null;

    const session = await this.prisma.$transaction(async (tx) => {
      const createdSession = await tx.session.create({
        data: {
          userId: user.id,
          expiresAt: refreshExpiresAt,
          ipHash,
          userAgentSummary: meta.userAgent?.slice(0, 250) ?? null,
        },
      });
      await tx.refreshToken.create({
        data: {
          sessionId: createdSession.id,
          tokenHash: refreshHash,
          familyId,
          expiresAt: refreshExpiresAt,
        },
      });
      return createdSession;
    });

    const accessToken = this.signAccessToken({
      userId: user.id,
      role: user.role,
      sessionId: session.id,
      mfaVerified,
    });

    return {
      accessToken,
      refreshToken: rawRefresh,
      csrfToken: this.passwordService.generateSecureToken(24),
      refreshExpiresAt,
      user,
    };
  }

  private signAccessToken(input: {
    userId: string;
    role: UserRole;
    sessionId: string;
    mfaVerified: boolean;
    jti?: string;
  }): string {
    const env = loadEnv();
    const options: SignOptions = {
      algorithm: "HS256",
      expiresIn: env.JWT_ACCESS_TTL as SignOptions["expiresIn"],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      jwtid: input.jti ?? randomUUID(),
    };

    return jwt.sign(
      {
        sub: input.userId,
        role: input.role,
        sessionId: input.sessionId,
        mfaVerified: input.mfaVerified,
      },
      env.JWT_ACCESS_SECRET,
      options,
    );
  }
}
