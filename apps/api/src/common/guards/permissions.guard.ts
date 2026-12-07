import {
  ForbiddenException,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { AuditorPermissionKey } from "@trendinglines/shared-types";
import {
  PERMISSIONS_KEY,
  type AuthenticatedPrincipal,
} from "../decorators/auth.decorators";

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<AuditorPermissionKey[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required || required.length === 0) return true;

    const req = context.switchToHttp().getRequest<{
      user?: AuthenticatedPrincipal;
    }>();
    if (!req.user) {
      throw new ForbiddenException({
        code: "FORBIDDEN_PERMISSION",
        message: "Missing authenticated principal.",
      });
    }

    if (req.user.role === "SUPER_ADMIN") return true;

    const missing = required.some(
      (perm) => !req.user?.permissions.includes(perm),
    );
    if (missing) {
      throw new ForbiddenException({
        code: "FORBIDDEN_PERMISSION",
        message: "Missing required editorial permission.",
      });
    }

    return true;
  }
}
