import { Global, Module } from "@nestjs/common";
import { PasswordService } from "../common/crypto/password.service";
import { AuditService } from "./audit.service";

@Global()
@Module({
  providers: [PasswordService, AuditService],
  exports: [PasswordService, AuditService],
})
export class AuditModule {}
