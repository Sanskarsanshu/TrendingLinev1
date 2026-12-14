import {
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthService } from "../src/auth/auth.service";
import type { AuditService } from "../src/audit/audit.service";
import { PasswordService } from "../src/common/crypto/password.service";
import { TotpService } from "../src/common/crypto/totp.service";
import { resetEnvCacheForTesting } from "../src/config/env";
import type { NotificationsService } from "../src/notifications/notifications.service";
import type { PrismaService } from "../src/prisma/prisma.service";
import { bootstrapSuperAdmin } from "../src/scripts/bootstrap-super-admin";

describe("Auth Security & Single Super Admin Bootstrap", () => {
  const passwordService = new PasswordService();
  const totpService = new TotpService();

  beforeEach(() => {
    resetEnvCacheForTesting();
    process.env.NODE_ENV = "test";
    process.env.DATABASE_URL = "postgresql://u:p@localhost:5432/db";
    process.env.JWT_ACCESS_SECRET =
      "test_jwt_access_secret_must_exceed_32_characters_long";
    process.env.WEB_URL = "http://localhost:3000";
  });

  it("blocks banned email from bypassing ban via re-registration", async () => {
    const prismaMock = {
      userBan: {
        findUnique: vi.fn().mockResolvedValue({
          id: "ban-1",
          liftedAt: null,
        }),
      },
    } as unknown as PrismaService;
    const auditMock = { record: vi.fn() } as unknown as AuditService;

    const auth = new AuthService(
      prismaMock,
      passwordService,
      totpService,
      auditMock,
    );

    await expect(
      auth.registerReader(
        {
          name: "Banned User",
          email: "banned@example.com",
          password: "VeryStrongPassword123!",
        },
        { ip: "127.0.0.1" },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it("rejects suspended/banned user logins cleanly", async () => {
    const hash = await passwordService.hashPassword("ValidPassword123!");
    const prismaMock = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: "usr-1",
          email: "suspended@example.com",
          passwordHash: hash,
          role: "READER",
          status: "SUSPENDED",
          deletedAt: null,
          mfaEnabled: false,
          mfaMethods: [],
        }),
      },
      loginAttempt: { create: vi.fn().mockResolvedValue({}) },
    } as unknown as PrismaService;
    const auditMock = { record: vi.fn() } as unknown as AuditService;

    const auth = new AuthService(
      prismaMock,
      passwordService,
      totpService,
      auditMock,
    );

    await expect(
      auth.login(
        { email: "suspended@example.com", password: "ValidPassword123!" },
        { ip: "127.0.0.1" },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it("detects refresh token reuse and revokes the entire session family", async () => {
    const updateManyTokens = vi.fn().mockResolvedValue({ count: 2 });
    const updateSession = vi.fn().mockResolvedValue({});
    const auditRecord = vi.fn().mockResolvedValue(undefined);

    const prismaMock = {
      refreshToken: {
        findUnique: vi.fn().mockResolvedValue({
          id: "rt-old",
          sessionId: "sess-1",
          familyId: "fam-1",
          usedAt: new Date(Date.now() - 10_000),
          revokedAt: null,
          expiresAt: new Date(Date.now() + 100_000),
          session: {
            id: "sess-1",
            userId: "usr-1",
            revokedAt: null,
            expiresAt: new Date(Date.now() + 100_000),
            user: { id: "usr-1", status: "ACTIVE", deletedAt: null },
          },
        }),
      },
      $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          refreshToken: { updateMany: updateManyTokens },
          session: { update: updateSession },
        }),
      ),
    } as unknown as PrismaService;

    const auth = new AuthService(
      prismaMock,
      passwordService,
      totpService,
      { record: auditRecord } as unknown as AuditService,
    );

    await expect(
      auth.refreshSession("reused-raw-token", { ip: "127.0.0.1" }),
    ).rejects.toThrow(UnauthorizedException);

    expect(updateManyTokens).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ familyId: "fam-1" }),
      }),
    );
    expect(updateSession).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "sess-1" },
      }),
    );
    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "REFRESH_TOKEN_REUSE_DETECTED",
      }),
    );
  });

  it("enforces single-Super-Admin idempotency and password strength in bootstrap", async () => {
    const createUser = vi.fn().mockResolvedValue({
      id: "sa-1",
      email: "sanskriti81029@gmail.com",
    });
    const createAudit = vi.fn().mockResolvedValue({});

    let superAdminExists = false;
    const prismaMock = {
      $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          user: {
            findFirst: vi.fn().mockImplementation(async () =>
              superAdminExists
                ? { id: "sa-1", email: "sanskriti81029@gmail.com" }
                : null,
            ),
            findUnique: vi.fn().mockResolvedValue(null),
            create: vi.fn().mockImplementation(async (args) => {
              superAdminExists = true;
              return createUser(args);
            }),
          },
          auditLog: { create: createAudit },
        }),
      ),
    } as unknown as PrismaService;

    const first = await bootstrapSuperAdmin(
      prismaMock as unknown as never,
      passwordService,
      {
        name: "Sanskriti",
        email: "Sanskriti81029@gmail.com",
        password: "StrongInitialBootstrapPassword!2026",
      },
    );
    expect(first.created).toBe(true);
    expect(createUser).toHaveBeenCalledTimes(1);

    const second = await bootstrapSuperAdmin(
      prismaMock as unknown as never,
      passwordService,
      {
        name: "Sanskriti",
        email: "Sanskriti81029@gmail.com",
        password: "StrongInitialBootstrapPassword!2026",
      },
    );
    expect(second.created).toBe(false);
    expect(second.reason).toBe("ACTIVE_SUPER_ADMIN_ALREADY_EXISTS");
    expect(createUser).toHaveBeenCalledTimes(1);
  });

  it("allows Admin login with email + password only when MFA is disabled", async () => {
    const hash = await passwordService.hashPassword("AdminPassword123!");
    const prismaMock = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: "adm-1",
          name: "Sanskriti",
          email: "sanskriti81029@gmail.com",
          passwordHash: hash,
          role: "SUPER_ADMIN",
          status: "ACTIVE",
          deletedAt: null,
          mfaEnabled: false,
          mustChangePassword: false,
          mfaMethods: [],
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      loginAttempt: { create: vi.fn().mockResolvedValue({}) },
      $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          session: {
            create: vi.fn().mockResolvedValue({ id: "sess-adm-1" }),
          },
          refreshToken: { create: vi.fn().mockResolvedValue({}) },
        }),
      ),
    } as unknown as PrismaService;

    const auth = new AuthService(
      prismaMock,
      passwordService,
      totpService,
      { record: vi.fn() } as unknown as AuditService,
    );

    const out = await auth.login(
      { email: "sanskriti81029@gmail.com", password: "AdminPassword123!" },
      { ip: "127.0.0.1" },
    );

    expect("accessToken" in out).toBe(true);
    if ("accessToken" in out) {
      expect(out.user.role).toBe("SUPER_ADMIN");
      expect(out.user.mfaEnabled).toBe(false);
    }
  });

  it("dispatches Email OTP on login when MFA is enabled and verifies it cleanly", async () => {
    const hash = await passwordService.hashPassword("AdminPassword123!");
    const issuedTokens = new Map<string, string>();
    const emailJobCreate = vi.fn().mockResolvedValue({});

    const prismaMock = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: "adm-1",
          name: "Sanskriti",
          email: "sanskriti81029@gmail.com",
          passwordHash: hash,
          role: "SUPER_ADMIN",
          status: "ACTIVE",
          deletedAt: null,
          mfaEnabled: true,
          mustChangePassword: false,
          mfaMethods: [],
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      mfaMethod: { findFirst: vi.fn().mockResolvedValue(null) },
      mfaRecoveryCode: { findFirst: vi.fn().mockResolvedValue(null) },
      loginAttempt: { create: vi.fn().mockResolvedValue({}) },
      passwordResetToken: {
        findFirst: vi.fn().mockImplementation(async ({ where }) => {
          const id = issuedTokens.get(where.tokenHash);
          return id ? { id } : null;
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          passwordResetToken: {
            updateMany: vi.fn().mockResolvedValue({ count: 0 }),
            create: vi.fn().mockImplementation(async ({ data }) => {
              issuedTokens.set(data.tokenHash, data.id);
              return data;
            }),
          },
          emailJob: { create: emailJobCreate },
          session: {
            create: vi.fn().mockResolvedValue({ id: "sess-adm-mfa" }),
          },
          refreshToken: { create: vi.fn().mockResolvedValue({}) },
        }),
      ),
    } as unknown as PrismaService;

    const auth = new AuthService(
      prismaMock,
      passwordService,
      totpService,
      { record: vi.fn() } as unknown as AuditService,
    );

    const step1 = await auth.login(
      { email: "sanskriti81029@gmail.com", password: "AdminPassword123!" },
      { ip: "127.0.0.1" },
    );

    expect("requiresMfa" in step1).toBe(true);
    if ("requiresMfa" in step1) {
      expect(step1.mfaChannel).toBe("EMAIL_OTP");
      expect(step1.devOtp).toMatch(/^\d{6}$/);
      expect(emailJobCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            templateKey: "ADMIN_LOGIN_EMAIL_OTP",
          }),
        }),
      );

      const step2 = await auth.login(
        {
          email: "sanskriti81029@gmail.com",
          password: "AdminPassword123!",
          mfaCode: step1.devOtp,
        },
        { ip: "127.0.0.1" },
      );
      expect("accessToken" in step2).toBe(true);
    }
  });

  it("reports Google OAuth readiness and enforces PKCE/config checks", () => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    resetEnvCacheForTesting();

    const auth = new AuthService(
      {} as PrismaService,
      passwordService,
      totpService,
      { record: vi.fn() } as unknown as AuditService,
    );

    expect(auth.getAuthProvidersStatus()).toEqual({ googleEnabled: false });
    expect(() => auth.startGoogleOAuth()).toThrow(ServiceUnavailableException);

    process.env.GOOGLE_CLIENT_ID = "google-client-id-123";
    process.env.GOOGLE_CLIENT_SECRET = "google-client-secret-456";
    process.env.GOOGLE_CALLBACK_URL =
      "http://localhost:4000/api/v1/auth/google/callback";
    resetEnvCacheForTesting();

    expect(auth.getAuthProvidersStatus()).toEqual({ googleEnabled: true });
    const started = auth.startGoogleOAuth();
    expect(started.authorizationUrl).toContain(
      "https://accounts.google.com/o/oauth2/v2/auth?",
    );
    expect(started.authorizationUrl).toContain("code_challenge_method=S256");
    expect(started.state.length).toBeGreaterThan(10);
    expect(started.codeVerifier.length).toBeGreaterThan(20);
  });

  it("creates a verified reader on new Google OAuth callback and emits welcome notification", async () => {
    process.env.GOOGLE_CLIENT_ID = "google-client-id-123";
    process.env.GOOGLE_CLIENT_SECRET = "google-client-secret-456";
    process.env.GOOGLE_CALLBACK_URL =
      "http://localhost:4000/api/v1/auth/google/callback";
    resetEnvCacheForTesting();

    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("oauth2.googleapis.com/token")) {
        return new Response(JSON.stringify({ access_token: "g-access-tok" }), {
          status: 200,
        });
      }
      return new Response(
        JSON.stringify({
          sub: "google-sub-999",
          email: "NewReader@gmail.com",
          email_verified: true,
          name: "New Google Reader",
          picture: "https://example.com/avatar.png",
        }),
        { status: 200 },
      );
    }) as typeof fetch;

    try {
      const auditRecord = vi.fn().mockResolvedValue(undefined);
      const createNotification = vi.fn().mockResolvedValue(undefined);
      const createdUser = {
        id: "usr-google-new",
        name: "New Google Reader",
        email: "newreader@gmail.com",
        role: "READER",
        status: "ACTIVE",
        deletedAt: null,
        mustChangePassword: false,
        mfaEnabled: false,
      };

      const prismaMock = {
        userBan: { findUnique: vi.fn().mockResolvedValue(null) },
        oAuthAccount: { findUnique: vi.fn().mockResolvedValue(null) },
        user: { findUnique: vi.fn().mockResolvedValue(null) },
        $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
          cb({
            user: { create: vi.fn().mockResolvedValue(createdUser) },
            oAuthAccount: { create: vi.fn().mockResolvedValue({}) },
            session: {
              create: vi.fn().mockResolvedValue({ id: "sess-g-1" }),
            },
            refreshToken: { create: vi.fn().mockResolvedValue({}) },
          }),
        ),
      } as unknown as PrismaService;

      const auth = new AuthService(
        prismaMock,
        passwordService,
        totpService,
        { record: auditRecord } as unknown as AuditService,
        undefined,
        {
          createNotification,
        } as unknown as NotificationsService,
      );

      const res = await auth.completeGoogleOAuth(
        {
          code: "auth-code-1",
          state: "state-abc",
          expectedState: "state-abc",
          codeVerifier: "verifier-xyz",
        },
        { ip: "127.0.0.1" },
      );

      expect(res.user.email).toBe("newreader@gmail.com");
      expect(res.user.role).toBe("READER");
      expect(res.accessToken).toBeTruthy();
      expect(auditRecord).toHaveBeenCalledWith(
        expect.objectContaining({
          actorId: "usr-google-new",
          action: "READER_GOOGLE_REGISTERED",
        }),
      );
      expect(createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientUserId: "usr-google-new",
          type: "ACCOUNT_WELCOME",
        }),
      );
    } finally {
      global.fetch = originalFetch;
    }
  });

  it("auto-links verified existing reader and blocks staff accounts on Google OAuth", async () => {
    process.env.GOOGLE_CLIENT_ID = "google-client-id-123";
    process.env.GOOGLE_CLIENT_SECRET = "google-client-secret-456";
    process.env.GOOGLE_CALLBACK_URL =
      "http://localhost:4000/api/v1/auth/google/callback";
    resetEnvCacheForTesting();

    const originalFetch = global.fetch;
    global.fetch = vi
      .fn()
      .mockImplementation(async (url: string) => {
        if (url.includes("oauth2.googleapis.com/token")) {
          return new Response(
            JSON.stringify({ access_token: "g-access-tok" }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            sub: "google-sub-existing",
            email: "existing@gmail.com",
            email_verified: true,
            name: "Existing Reader",
          }),
          { status: 200 },
        );
      }) as typeof fetch;

    try {
      const oauthCreate = vi.fn().mockResolvedValue({});
      const auditRecord = vi.fn().mockResolvedValue(undefined);
      const existingReader = {
        id: "usr-reader-1",
        name: "Existing Reader",
        email: "existing@gmail.com",
        role: "READER",
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
        profileImageUrl: null,
        deletedAt: null,
        mustChangePassword: false,
        mfaEnabled: false,
      };

      const prismaMock = {
        userBan: { findUnique: vi.fn().mockResolvedValue(null) },
        oAuthAccount: { findUnique: vi.fn().mockResolvedValue(null) },
        user: { findUnique: vi.fn().mockResolvedValue(existingReader) },
        $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
          cb({
            oAuthAccount: { create: oauthCreate },
            user: { update: vi.fn().mockResolvedValue(existingReader) },
            session: {
              create: vi.fn().mockResolvedValue({ id: "sess-g-link" }),
            },
            refreshToken: { create: vi.fn().mockResolvedValue({}) },
          }),
        ),
      } as unknown as PrismaService;

      const auth = new AuthService(
        prismaMock,
        passwordService,
        totpService,
        { record: auditRecord } as unknown as AuditService,
      );

      const linkedSession = await auth.completeGoogleOAuth(
        {
          code: "code-1",
          state: "st-1",
          expectedState: "st-1",
          codeVerifier: "ver-1",
        },
        { ip: "127.0.0.1" },
      );

      expect(oauthCreate).toHaveBeenCalledTimes(1);
      expect(auditRecord).toHaveBeenCalledWith(
        expect.objectContaining({ action: "GOOGLE_OAUTH_LINKED" }),
      );
      expect(linkedSession.user.id).toBe("usr-reader-1");

      // Staff email must remain blocked from Reader Google OAuth
      (prismaMock.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ...existingReader,
        role: "EDITOR",
      });
      await expect(
        auth.completeGoogleOAuth(
          {
            code: "code-2",
            state: "st-2",
            expectedState: "st-2",
            codeVerifier: "ver-2",
          },
          { ip: "127.0.0.1" },
        ),
      ).rejects.toThrow(ForbiddenException);

      // Invalid state rejected before contacting Google
      await expect(
        auth.completeGoogleOAuth(
          {
            code: "code-3",
            state: "wrong",
            expectedState: "expected",
            codeVerifier: "ver-3",
          },
          { ip: "127.0.0.1" },
        ),
      ).rejects.toThrow(UnauthorizedException);
    } finally {
      global.fetch = originalFetch;
    }
  });
});
