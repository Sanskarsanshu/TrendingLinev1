import {
  createParamDecorator,
  SetMetadata,
  type ExecutionContext,
} from "@nestjs/common";
import type {
  AuditorPermissionKey,
  UserRole,
} from "@trendinglines/shared-types";

export const IS_PUBLIC_KEY = "tl:is_public";
export const IS_OPTIONAL_AUTH_KEY = "tl:is_optional_auth";
export const ROLES_KEY = "tl:roles";
export const PERMISSIONS_KEY = "tl:permissions";
export const REQUIRE_MFA_KEY = "tl:require_mfa";

export interface AuthenticatedPrincipal {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  sessionId: string;
  mfaVerified: boolean;
  permissions: AuditorPermissionKey[];
  assignedCategoryIds: string[];
}

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const OptionalAuth = () => SetMetadata(IS_OPTIONAL_AUTH_KEY, true);

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export const RequirePermissions = (...permissions: AuditorPermissionKey[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export const RequireMfa = () => SetMetadata(REQUIRE_MFA_KEY, true);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedPrincipal => {
    const req = ctx.switchToHttp().getRequest<{ user: AuthenticatedPrincipal }>();
    return req.user;
  },
);
