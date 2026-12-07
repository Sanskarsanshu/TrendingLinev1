import "reflect-metadata";
import "dotenv/config";
import { NestFactory } from "@nestjs/core";
import cookieParser from "cookie-parser";
import helmet from "helmet";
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

  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());

  await app.listen(env.API_PORT);
  console.log(`TrendingLines API listening on http://localhost:${env.API_PORT}/api/v1`);
}

bootstrap().catch((err) => {
  console.error("API startup failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
