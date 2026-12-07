import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Request, Response } from "express";
import {
  CurrentUser,
  Public,
  type AuthenticatedPrincipal,
} from "../common/decorators/auth.decorators";
import {
  CSRF_COOKIE_NAME,
  CsrfGuard,
} from "../common/guards/csrf.guard";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import { loadEnv } from "../config/env";
import {
  AcceptAuditorInviteSchema,
  ChangePasswordSchema,
  ForgotPasswordSchema,
  LoginSchema,
  MfaVerifySchema,
  RegisterSchema,
  ResetPasswordSchema,
  ToggleEmailOtpMfaSchema,
  VerifyEmailSchema,
  type AcceptAuditorInviteDto,
  type ChangePasswordDto,
  type ForgotPasswordDto,
  type LoginDto,
  type MfaVerifyDto,
  type RegisterDto,
  type ResetPasswordDto,
  type ToggleEmailOtpMfaDto,
  type VerifyEmailDto,
} from "./auth.dto";
import { AuthService, REFRESH_COOKIE_NAME } from "./auth.service";

@Controller("auth")
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Public()
  @Post("register")
  register(
    @Body(new ZodValidationPipe(RegisterSchema)) dto: RegisterDto,
    @Req() req: Request,
  ) {
    return this.authService.registerReader(dto, {
      ip: req.ip,
      userAgent: req.headers["user-agent"],
    });
  }

  @Public()
  @Post("verify-email")
  @HttpCode(HttpStatus.OK)
  verifyEmail(
    @Body(new ZodValidationPipe(VerifyEmailSchema)) dto: VerifyEmailDto,
    @Req() req: Request,
  ) {
    return this.authService.verifyEmail(dto, { ip: req.ip });
  }

  @Public()
  @Post("login")
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(LoginSchema)) dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto, {
      ip: req.ip,
      userAgent: req.headers["user-agent"],
    });
    if (!("accessToken" in result)) {
      return result;
    }
    this.setAuthCookies(res, result.refreshToken, result.csrfToken, result.refreshExpiresAt);
    return {
      accessToken: result.accessToken,
      csrfToken: result.csrfToken,
      user: result.user,
    };
  }

  @Public()
  @UseGuards(CsrfGuard)
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const result = await this.authService.refreshSession(rawRefresh, {
      ip: req.ip,
      userAgent: req.headers["user-agent"],
    });
    this.setAuthCookies(res, result.refreshToken, result.csrfToken, result.refreshExpiresAt);
    return {
      accessToken: result.accessToken,
      csrfToken: result.csrfToken,
      user: result.user,
    };
  }

  @UseGuards(CsrfGuard)
  @Post("logout")
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const out = await this.authService.logoutSession(user.sessionId, user.id, {
      ip: req.ip,
    });
    this.clearAuthCookies(res);
    return out;
  }

  @Post("logout-all")
  @HttpCode(HttpStatus.OK)
  async logoutAll(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const out = await this.authService.logoutAllSessions(user.id, { ip: req.ip });
    this.clearAuthCookies(res);
    return out;
  }

  @Get("me")
  getMe(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.authService.getMe(user.id);
  }

  @Public()
  @Post("forgot-password")
  @HttpCode(HttpStatus.OK)
  forgotPassword(
    @Body(new ZodValidationPipe(ForgotPasswordSchema)) dto: ForgotPasswordDto,
  ) {
    return this.authService.forgotPassword(dto);
  }

  @Public()
  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  resetPassword(
    @Body(new ZodValidationPipe(ResetPasswordSchema)) dto: ResetPasswordDto,
    @Req() req: Request,
  ) {
    return this.authService.resetPassword(dto, { ip: req.ip });
  }

  @Post("change-password")
  @HttpCode(HttpStatus.OK)
  changePassword(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(ChangePasswordSchema)) dto: ChangePasswordDto,
    @Req() req: Request,
  ) {
    return this.authService.changePassword(user.id, user.sessionId, dto, {
      ip: req.ip,
    });
  }

  @Public()
  @Post("auditor/accept-invite")
  @HttpCode(HttpStatus.OK)
  acceptAuditorInvite(
    @Body(new ZodValidationPipe(AcceptAuditorInviteSchema))
    dto: AcceptAuditorInviteDto,
    @Req() req: Request,
  ) {
    return this.authService.acceptAuditorInvite(dto, { ip: req.ip });
  }

  @Post("mfa/setup")
  setupMfa(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.authService.setupMfa(user.id);
  }

  @Post("mfa/verify")
  @HttpCode(HttpStatus.OK)
  verifyMfa(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(MfaVerifySchema)) dto: MfaVerifyDto,
    @Req() req: Request,
  ) {
    return this.authService.verifyAndEnableMfa(user.id, user.sessionId, dto, {
      ip: req.ip,
    });
  }

  @Post("mfa/email-otp")
  @HttpCode(HttpStatus.OK)
  toggleEmailOtpMfa(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(ToggleEmailOtpMfaSchema))
    dto: ToggleEmailOtpMfaDto,
    @Req() req: Request,
  ) {
    return this.authService.toggleEmailOtpMfa(user.id, dto.enabled, {
      ip: req.ip,
    });
  }

  @Public()
  @Get("google")
  startGoogle(@Res() res: Response) {
    const env = loadEnv();
    const isProd = env.NODE_ENV === "production";
    const { authorizationUrl, state, codeVerifier } =
      this.authService.startGoogleOAuth();

    res.cookie("tl_oauth_state", state, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      maxAge: 10 * 60 * 1000,
      path: "/api/v1/auth/google",
    });
    res.cookie("tl_oauth_pkce", codeVerifier, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      maxAge: 10 * 60 * 1000,
      path: "/api/v1/auth/google",
    });
    res.redirect(authorizationUrl);
  }

  @Public()
  @Get("google/callback")
  async googleCallback(
    @Query("code") code: string,
    @Query("state") state: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const expectedState = req.cookies?.tl_oauth_state as string | undefined;
    const codeVerifier = req.cookies?.tl_oauth_pkce as string | undefined;

    const result = await this.authService.completeGoogleOAuth(
      { code, state, expectedState, codeVerifier },
      { ip: req.ip, userAgent: req.headers["user-agent"] },
    );

    res.clearCookie("tl_oauth_state", { path: "/api/v1/auth/google" });
    res.clearCookie("tl_oauth_pkce", { path: "/api/v1/auth/google" });
    this.setAuthCookies(res, result.refreshToken, result.csrfToken, result.refreshExpiresAt);

    const env = loadEnv();
    res.redirect(`${env.WEB_URL}/account`);
  }

  private setAuthCookies(
    res: Response,
    refreshToken: string,
    csrfToken: string,
    expiresAt: Date,
  ): void {
    const isProd = loadEnv().NODE_ENV === "production";
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      expires: expiresAt,
      path: "/api/v1/auth",
    });
    res.cookie(CSRF_COOKIE_NAME, csrfToken, {
      httpOnly: false,
      sameSite: "lax",
      secure: isProd,
      expires: expiresAt,
      path: "/",
    });
  }

  private clearAuthCookies(res: Response): void {
    res.clearCookie(REFRESH_COOKIE_NAME, { path: "/api/v1/auth" });
    res.clearCookie(CSRF_COOKIE_NAME, { path: "/" });
  }
}
