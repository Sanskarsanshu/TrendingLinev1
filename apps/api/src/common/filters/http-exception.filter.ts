import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();
    const requestId =
      (req.headers["x-request-id"] as string | undefined) ?? randomUUID();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = "INTERNAL_SERVER_ERROR";
    let message = "An unexpected error occurred";
    let details: unknown = undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === "string") {
        message = body;
      } else if (body && typeof body === "object") {
        const obj = body as Record<string, unknown>;
        code = typeof obj.code === "string" ? obj.code : this.defaultCode(status);
        message =
          typeof obj.message === "string"
            ? obj.message
            : Array.isArray(obj.message)
              ? obj.message.join("; ")
              : message;
        if (obj.details !== undefined) {
          details = obj.details;
        }
      }
    } else {
      this.logger.error(
        `Unhandled exception [${requestId}]: ${
          exception instanceof Error ? exception.message : String(exception)
        }`,
      );
    }

    res.setHeader("X-Request-Id", requestId);
    res.status(status).json({
      success: false,
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
        requestId,
      },
    });
  }

  private defaultCode(status: number): string {
    switch (status) {
      case 400:
        return "BAD_REQUEST";
      case 401:
        return "UNAUTHORIZED";
      case 403:
        return "FORBIDDEN";
      case 404:
        return "NOT_FOUND";
      case 409:
        return "CONFLICT";
      case 429:
        return "RATE_LIMIT_EXCEEDED";
      default:
        return "HTTP_ERROR";
    }
  }
}
