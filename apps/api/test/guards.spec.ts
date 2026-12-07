import { ForbiddenException, type ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { describe, expect, it } from "vitest";
import {
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME,
  CsrfGuard,
} from "../src/common/guards/csrf.guard";
import { MfaGuard } from "../src/common/guards/mfa.guard";
import { PermissionsGuard } from "../src/common/guards/permissions.guard";
import { RolesGuard } from "../src/common/guards/roles.guard";

function makeCtx(reqObj: Record<string, unknown>): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => reqObj,
    }),
  } as unknown as ExecutionContext;
}

describe("Authorization & CSRF Guards", () => {
  it("RolesGuard permits allowed role and rejects unauthorized role", () => {
    const reflector = {
      getAllAndOverride: () => ["SUPER_ADMIN"],
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(
      guard.canActivate(makeCtx({ user: { role: "SUPER_ADMIN" } })),
    ).toBe(true);
    expect(() =>
      guard.canActivate(makeCtx({ user: { role: "AUDITOR" } })),
    ).toThrow(ForbiddenException);
  });

  it("PermissionsGuard enforces auditor permissions and allows SUPER_ADMIN", () => {
    const reflector = {
      getAllAndOverride: () => ["article:publish", "comment:moderate_assigned"],
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);

    expect(
      guard.canActivate(
        makeCtx({
          user: {
            role: "AUDITOR",
            permissions: ["article:publish", "comment:moderate_assigned"],
          },
        }),
      ),
    ).toBe(true);

    expect(() =>
      guard.canActivate(
        makeCtx({
          user: { role: "AUDITOR", permissions: ["article:create"] },
        }),
      ),
    ).toThrow(ForbiddenException);

    expect(
      guard.canActivate(
        makeCtx({ user: { role: "SUPER_ADMIN", permissions: [] } }),
      ),
    ).toBe(true);
  });

  it("MfaGuard rejects unverified MFA sessions when required", () => {
    const reflector = {
      getAllAndOverride: () => true,
    } as unknown as Reflector;
    const guard = new MfaGuard(reflector);

    expect(
      guard.canActivate(makeCtx({ user: { mfaVerified: true } })),
    ).toBe(true);
    expect(() =>
      guard.canActivate(makeCtx({ user: { mfaVerified: false } })),
    ).toThrow(ForbiddenException);
  });

  it("CsrfGuard enforces allowed origin and double-submit token", () => {
    process.env.DATABASE_URL = "postgresql://u:p@localhost:5432/db";
    process.env.JWT_ACCESS_SECRET = "a_very_secure_test_secret_of_at_least_32_chars";
    process.env.WEB_URL = "http://localhost:3000";

    const guard = new CsrfGuard();
    expect(
      guard.canActivate(
        makeCtx({
          headers: {
            origin: "http://localhost:3000",
            [CSRF_HEADER_NAME]: "csrf-abc",
          },
          cookies: { [CSRF_COOKIE_NAME]: "csrf-abc" },
        }),
      ),
    ).toBe(true);

    expect(() =>
      guard.canActivate(
        makeCtx({
          headers: {
            origin: "https://evil.example",
            [CSRF_HEADER_NAME]: "csrf-abc",
          },
          cookies: { [CSRF_COOKIE_NAME]: "csrf-abc" },
        }),
      ),
    ).toThrow(ForbiddenException);

    expect(() =>
      guard.canActivate(
        makeCtx({
          headers: { origin: "http://localhost:3000" },
          cookies: { [CSRF_COOKIE_NAME]: "csrf-abc" },
        }),
      ),
    ).toThrow(ForbiddenException);
  });
});
