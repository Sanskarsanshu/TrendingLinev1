import {
  ForbiddenException,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import {
  REQUIRE_MFA_KEY,
  type AuthenticatedPrincipal,
} from "../decorators/auth.decorators";

@Injectable()
export class MfaGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requireMfa = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_MFA_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!requireMfa) return true;

    const req = context.switchToHttp().getRequest<{
      user?: AuthenticatedPrincipal;
    }>();
    if (!req.user || !req.user.mfaVerified) {
      throw new ForbiddenException({
        code: "MFA_REQUIRED",
        message: "Multi-factor authentication verification is required for this action.",
      });
    }

    return true;
  }
}
