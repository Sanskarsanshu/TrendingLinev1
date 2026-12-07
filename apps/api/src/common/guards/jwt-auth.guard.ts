import {
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type {
  AuditorPermissionKey,
  JwtAccessPayload,
  UserRole,
} from "@trendinglines/shared-types";
import type { Request } from "express";
import jwt from "jsonwebtoken";
import {
  IS_OPTIONAL_AUTH_KEY,
  IS_PUBLIC_KEY,
  type AuthenticatedPrincipal,
} from "../decorators/auth.decorators";
import { loadEnv } from "../../config/env";
import { PrismaService } from "../../prisma/prisma.service";

interface ExtendedAccessClaims extends JwtAccessPayload {
  mfaVerified?: boolean;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const isOptionalAuth = this.reflector.getAllAndOverride<boolean>(
      IS_OPTIONAL_AUTH_KEY,
      [context.getHandler(), context.getClass()],
    );

    const req = context.switchToHttp().getRequest<
      Request & { user?: AuthenticatedPrincipal }
    >();
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      if (isOptionalAuth) return true;
      throw new UnauthorizedException({
        code: "MISSING_BEARER_TOKEN",
        message: "Authentication token is required.",
      });
    }

    const token = authHeader.slice(7).trim();
    const env = loadEnv();

    let payload: ExtendedAccessClaims;
    try {
      payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
        algorithms: ["HS256"],
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
      }) as ExtendedAccessClaims;
    } catch {
      if (isOptionalAuth) return true;
      throw new UnauthorizedException({
        code: "INVALID_ACCESS_TOKEN",
        message: "Invalid or expired access token.",
      });
    }

    if (!payload.sub || !payload.sessionId) {
      if (isOptionalAuth) return true;
      throw new UnauthorizedException({
        code: "MALFORMED_ACCESS_TOKEN",
        message: "Malformed access token claims.",
      });
    }

    const session = await this.prisma.session.findUnique({
      where: { id: payload.sessionId },
      include: {
        user: {
          include: {
            auditorPermissions: true,
            auditorCategoryAssignments: true,
          },
        },
      },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= new Date() ||
      session.userId !== payload.sub
    ) {
      if (isOptionalAuth) return true;
      throw new UnauthorizedException({
        code: "SESSION_REVOKED",
        message: "Session is expired or revoked.",
      });
    }

    if (session.user.status !== "ACTIVE" || session.user.deletedAt !== null) {
      if (isOptionalAuth) return true;
      throw new UnauthorizedException({
        code: "ACCOUNT_INACTIVE",
        message: "Account is suspended, banned, or inactive.",
      });
    }

    req.user = {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      role: session.user.role as UserRole,
      sessionId: session.id,
      mfaVerified: !session.user.mfaEnabled || Boolean(payload.mfaVerified),
      permissions: session.user.auditorPermissions.map(
        (p: { permission: string }) => p.permission as AuditorPermissionKey,
      ),
      assignedCategoryIds: session.user.auditorCategoryAssignments.map(
        (c: { categoryId: string }) => c.categoryId,
      ),
    };

    return true;
  }
}
