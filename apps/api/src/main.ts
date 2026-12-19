import "reflect-metadata";
import "dotenv/config";
import { NestFactory } from "@nestjs/core";
import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { AppModule } from "./app.module";
import { HttpExceptionFilter } from "./common/filters/http-exception.filter";
import { ResponseInterceptor } from "./common/interceptors/response.interceptor";
import { createRateLimiter } from "./common/middleware/rate-limit.middleware";
import { loadEnv } from "./config/env";

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  const app = await NestFactory.create(AppModule);

  app.use(helmet());
  app.use(cookieParser());
  app.use(express.json({ limit: "8mb" }));

  const uploadRoot = path.resolve(env.UPLOAD_DIR);
  mkdirSync(uploadRoot, { recursive: true });
  app.use(
    "/uploads",
    express.static(uploadRoot, {
      dotfiles: "deny",
      index: false,
      setHeaders: (res) => {
        res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      },
    }),
  );

  app.enableCors({
    origin: [env.WEB_URL],
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token", "X-Request-Id"],
  });

  app.setGlobalPrefix("api/v1");

  const authRateLimit = createRateLimiter({
    windowMs: 60_000,
    max: 15,
    keyPrefix: "auth",
  });
  app.use("/api/v1/auth/login", authRateLimit);
  app.use("/api/v1/auth/register", authRateLimit);
  app.use("/api/v1/auth/forgot-password", authRateLimit);
  app.use("/api/v1/auth/register", authRateLimit);
  app.use("/api/v1/email/test", authRateLimit);

  const pushRateLimit = createRateLimiter({
    windowMs: 60_000,
    max: 30,
    keyPrefix: "push",
  });
  app.use("/api/v1/push/subscribe", pushRateLimit);
  app.use("/api/v1/push/unsubscribe", pushRateLimit);
  app.use("/api/v1/push/preferences", pushRateLimit);
  app.use("/api/v1/push/devices", pushRateLimit);

  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());

  await app.listen(env.API_PORT);
  console.log(`TrendingLines API listening on http://localhost:${env.API_PORT}/api/v1`);
}

bootstrap().catch((err) => {
  console.error("API startup failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
