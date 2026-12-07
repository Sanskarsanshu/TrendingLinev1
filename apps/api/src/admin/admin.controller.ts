import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import {
  CurrentUser,
  RequireMfa,
  Roles,
  type AuthenticatedPrincipal,
} from "../common/decorators/auth.decorators";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import {
  BanReaderSchema,
  CreateAuditorSchema,
  UpdateAuditorPermissionsSchema,
  UpdateReaderStatusSchema,
  type BanReaderDto,
  type CreateAuditorDto,
  type UpdateAuditorPermissionsDto,
  type UpdateReaderStatusDto,
} from "./admin.dto";
import { AdminService } from "./admin.service";

@Roles("SUPER_ADMIN")
@RequireMfa()
@Controller("admin")
export class AdminController {
  constructor(
    @Inject(AdminService) private readonly adminService: AdminService,
  ) {}

  @Post("auditors")
  createAuditor(
    @Body(new ZodValidationPipe(CreateAuditorSchema)) dto: CreateAuditorDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.createAuditor(dto, admin.id, req.ip);
  }

  @Get("auditors")
  listAuditors() {
    return this.adminService.listAuditors();
  }

  @Patch("auditors/:id/permissions")
  updateAuditorPermissions(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateAuditorPermissionsSchema))
    dto: UpdateAuditorPermissionsDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.updateAuditorPermissions(id, dto, admin.id, req.ip);
  }

  @Post("auditors/:id/suspend")
  @HttpCode(HttpStatus.OK)
  suspendAuditor(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.suspendAuditor(id, admin.id, req.ip);
  }

  @Get("users")
  listReaders(
    @Query("q") q?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.adminService.listReaders(
      q,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
  }

  @Patch("users/:id/status")
  updateReaderStatus(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateReaderStatusSchema))
    dto: UpdateReaderStatusDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.updateReaderStatus(id, dto, admin.id, req.ip);
  }

  @Post("users/:id/ban")
  @HttpCode(HttpStatus.OK)
  banReader(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(BanReaderSchema)) dto: BanReaderDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.banReader(id, dto, admin.id, req.ip);
  }

  @Post("users/:id/restore")
  @HttpCode(HttpStatus.OK)
  restoreReader(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return this.adminService.restoreReader(id, admin.id, req.ip);
  }

  @Get("audit-logs")
  listAuditLogs(
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.adminService.listAuditLogs(
      page ? Number(page) : 1,
      limit ? Number(limit) : 30,
    );
  }
}
