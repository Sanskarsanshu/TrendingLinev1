import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import type { Request } from "express";
import { loadEnv } from "../../config/env";

export const CSRF_COOKIE_NAME = "tl_csrf";
export const CSRF_HEADER_NAME = "x-csrf-token";

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const env = loadEnv();
    const allowedOrigin = new URL(env.WEB_URL).origin;

    const originHeader = req.headers.origin;
    const refererHeader = req.headers.referer;

    if (originHeader && originHeader !== allowedOrigin) {
      throw new ForbiddenException({
        code: "CSRF_ORIGIN_MISMATCH",
        message: "Cross-origin request rejected.",
      });
    }

    if (!originHeader && refererHeader) {
      try {
        if (new URL(refererHeader).origin !== allowedOrigin) {
          throw new ForbiddenException({
            code: "CSRF_REFERER_MISMATCH",
            message: "Cross-origin referer rejected.",
          });
        }
      } catch (err) {
        if (err instanceof ForbiddenException) throw err;
        throw new ForbiddenException({
          code: "CSRF_INVALID_REFERER",
          message: "Malformed referer header.",
        });
      }
    }

    const cookieToken = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
    const headerToken = req.headers[CSRF_HEADER_NAME] as string | undefined;

    if (!cookieToken || !headerToken || cookieToken !== headerToken) {
      throw new ForbiddenException({
        code: "CSRF_TOKEN_INVALID",
        message: "Missing or invalid CSRF token.",
      });
    }

    return true;
  }
}
