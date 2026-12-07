import { Module } from "@nestjs/common";
import { TotpService } from "../common/crypto/totp.service";
import { CsrfGuard } from "../common/guards/csrf.guard";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";

@Module({
  controllers: [AuthController],
  providers: [AuthService, TotpService, CsrfGuard],
  exports: [AuthService, TotpService],
})
export class AuthModule {}
