import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
  HttpCode,
  HttpStatus,
  Request,
  UseGuards,
  Headers,
  Param,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import type { Response } from 'express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthService } from './auth.service';
import { CreateAdminDto } from './dto/create-admin.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterOrganizationDto } from './dto/register-organization.dto';
import { RegisterDto } from './dto/register.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) { }

  private getAuthCookieOptions(req?: any) {
    const forwardedProto = String(req?.headers?.['x-forwarded-proto'] || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const isHttps = Boolean(req?.secure) || forwardedProto === 'https';
    const isSecureCookie = process.env.NODE_ENV === 'production' && isHttps;
    const explicitCrossSite =
      String(process.env.COOKIE_SAME_SITE || '').toLowerCase() === 'none' &&
      isSecureCookie;
    return {
      httpOnly: true,
      secure: isSecureCookie,
      sameSite: (explicitCrossSite ? 'none' : 'lax') as 'none' | 'lax',
      path: '/',
    };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  me(@Request() req: any) {
    return this.authService.getMe(req.user);
  }

  @Post('me/ai-usage/tournament-desc/increment')
  @UseGuards(JwtAuthGuard, RolesGuard)
  async incrementAITournamentDescUsage(@Request() req: any) {
    return this.authService.incrementAITournamentDescUsage(req.user.id);
  }

  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Post('register')
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Post('register-organization')
  async registerOrganization(
    @Body()
    dto: import('./dto/register-organization.dto').RegisterOrganizationDto,
  ) {
    return this.authService.registerOrganization(dto);
  }

  @Post('validate-organization')
  @HttpCode(HttpStatus.OK)
  async validateOrganization(@Body() body: { organizationName: string }) {
    return this.authService.validateOrganizationUniqueness(
      body.organizationName,
    );
  }

  @Post('validate-admin')
  @HttpCode(HttpStatus.OK)
  async validateAdmin(
    @Body()
    body: {
      adminEmail?: string;
      adminPhone?: string;
      adminFirstName?: string;
      adminMiddleName?: string;
      adminLastName?: string;
    },
  ) {
    return this.authService.validateAdminUniqueness(
      body.adminEmail,
      body.adminPhone,
      body.adminFirstName,
      body.adminMiddleName,
      body.adminLastName,
    );
  }

  @Post('validate-player')
  @HttpCode(HttpStatus.OK)
  async validatePlayer(
    @Body()
    body: {
      email?: string;
      phone?: string;
    },
  ) {
    return this.authService.validatePlayerUniqueness(body.email, body.phone);
  }

  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Request() req: any,
    @Body() loginDto: LoginDto,
    @Headers('x-client-platform') clientPlatformHeader: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const platform = clientPlatformHeader || loginDto.clientPlatform;
    const user = await this.authService.validateUser(
      loginDto.email,
      loginDto.password,
    );
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Strict Platform Enforcement Gates:
    // 1. Mobile App: Strictly reserved for PLAYERS. Organizers and Super Admins are blocked.
    if (platform === 'mobile' || platform === 'flutter') {
      if (user.role !== UserRole.PLAYER) {
        throw new ForbiddenException(
          'Access restricted: This application is designated for player accounts only. Please sign in with an authorized player account.',
        );
      }
    } else {
      // 2. Web App: Strictly reserved for Organizers and Super Admins. Players are blocked.
      if (user.role === UserRole.PLAYER) {
        throw new ForbiddenException(
          'Access restricted: This portal is designated for administrative accounts only.',
        );
      }
    }

    const clientIp =
      String(req?.headers?.['x-forwarded-for'] || '')
        .split(',')[0]
        .trim() ||
      req?.ip ||
      undefined;
    const geoCity =
      req?.headers?.['cf-ipcity'] ||
      req?.headers?.['x-vercel-ip-city'] ||
      req?.headers?.['x-appengine-city'];
    const geoCountry =
      req?.headers?.['cf-ipcountry'] ||
      req?.headers?.['x-vercel-ip-country'] ||
      req?.headers?.['x-appengine-country'];
    const geoLocation = [geoCity, geoCountry]
      .filter((v) => typeof v === 'string' && v.trim() && v !== 'XX')
      .join(', ') || undefined;

    const loginMeta = {
      userAgent: req?.headers?.['user-agent'],
      ipAddress: clientIp,
      platform: platform || 'web',
      geoLocation,
    };

    // Extra 2FA Email OTP layer for Super Admin & Organizers on Web Console
    const isWebAdminLogin =
      platform !== 'mobile' &&
      platform !== 'flutter' &&
      user.role !== UserRole.PLAYER &&
      process.env.DISABLE_ADMIN_LOGIN_OTP !== 'true';

    if (isWebAdminLogin) {
      return this.authService.createAdminLoginOtpChallenge(user, loginMeta);
    }

    const result = await this.authService.login(user, loginMeta);
    const cookieOpts = this.getAuthCookieOptions(req);

    // Clear any stale cookie variant before issuing the fresh session cookie
    res.clearCookie('accessToken', { ...cookieOpts });
    res.cookie('accessToken', result.accessToken, {
      ...cookieOpts,
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days or session default
    });

    return result;
  }

  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Post('verify-admin-otp')
  @HttpCode(HttpStatus.OK)
  async verifyAdminOtp(
    @Request() req: any,
    @Body() body: { otpChallengeId: string; otp: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.verifyAdminLoginOtp(
      body?.otpChallengeId,
      body?.otp,
    );
    const cookieOpts = this.getAuthCookieOptions(req);
    res.clearCookie('accessToken', { ...cookieOpts });
    res.cookie('accessToken', result.accessToken, {
      ...cookieOpts,
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });
    return result;
  }

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('resend-admin-otp')
  @HttpCode(HttpStatus.OK)
  async resendAdminOtp(@Body() body: { otpChallengeId: string }) {
    return this.authService.resendAdminLoginOtp(body?.otpChallengeId);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Request() req: any,
    @Body() body: { refreshToken: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.refresh(body.refreshToken);
    const cookieOpts = this.getAuthCookieOptions(req);

    res.cookie('accessToken', result.accessToken, {
      ...cookieOpts,
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    return result;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Request() req: any,
    @Headers('authorization') auth: string,
    @Body() body: { refreshToken?: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    let accessToken = auth?.replace('Bearer ', '');
    if (!accessToken && req.cookies && req.cookies.accessToken) {
      accessToken = req.cookies.accessToken;
    }

    if (accessToken) {
      try {
        await this.authService.logout(
          req.user?.id || 'unknown',
          accessToken,
          body?.refreshToken,
        );
      } catch (error) {
        // Ignore errors during blacklist if token is already invalid
      }
    }

    const cookieOpts = this.getAuthCookieOptions(req);
    res.clearCookie('accessToken', { ...cookieOpts });
    res.clearCookie('accessToken', {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
    });

    return { success: true, message: 'Logged out successfully' };
  }

  @Get('force-clear-cookie')
  async forceClearCookie(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('accessToken', {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
    });
    // Also try to clear the lax/strict ones just in case the browser distinguishes them by sameSite (some older browsers do)
    res.clearCookie('accessToken', {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
    });
    res.clearCookie('accessToken', {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
    });

    res.redirect(process.env.FRONTEND_URL || 'http://localhost:3000/login');
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Body() verifyEmailDto: VerifyEmailDto) {
    const result = await this.authService.verifyEmail(
      verifyEmailDto.token,
      verifyEmailDto.email,
    );
    return {
      success: true,
      message: 'Email verified successfully',
      ...(result || {}),
    };
  }

  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  async resendVerification(
    @Body() resendVerificationDto: ResendVerificationDto,
  ) {
    await this.authService.resendVerification(resendVerificationDto.email);
    return {
      success: true,
      message: 'Verification code sent',
    };
  }

  @Post('preview-otp-email')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  async previewOtpEmail(
    @Body() body: { email?: string; name?: string; otpCode?: string },
  ) {
    if (process.env.NODE_ENV === 'production') {
      throw new NotFoundException('Preview OTP email endpoint is disabled in production.');
    }
    const email = body.email || 'alex.wright@example.com';
    const name = body.name || 'Alex Wright';
    const otpCode = body.otpCode || '849201';
    await this.authService.sendPreviewOtpEmail(email, name, otpCode);
    return {
      success: true,
      email,
      otpCode,
      message: `Preview verification email sent to ${email}`,
      mailpitUrl: 'http://localhost:8025',
    };
  }

  @Post('create-admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  async createAdmin(@Body() createAdminDto: CreateAdminDto) {
    return this.authService.createAdmin(createAdminDto);
  }

  /**
   * POST /api/auth/forgot-password
   * Body: { email: string }
   * Always returns success to prevent email enumeration.
   * Sends a reset link to the user's email if the account exists.
   * FRONTEND_URL env var controls the base URL in the reset link.
   */
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(
    @Body() body: { email: string; platform?: string },
    @Headers('x-platform') headerPlatform?: string,
    @Headers('x-client-platform') clientPlatform?: string,
  ) {
    const platform = body.platform || headerPlatform || clientPlatform || 'web';
    try {
      await this.authService.initiatePasswordReset(body.email, platform);
    } catch (err) {
      if (err instanceof ForbiddenException) {
        throw err;
      }
      // Suppress other errors to avoid email enumeration
    }
    return {
      message: 'If this email is registered, a reset link has been sent.',
    };
  }

  /**
   * GET /api/auth/reset-password/validate/:token
   * Public endpoint to validate a reset token and inspect account role.
   */
  @Get('reset-password/validate/:token')
  async validateResetToken(@Param('token') token: string) {
    return this.authService.validateResetToken(token);
  }

  /**
   * POST /api/auth/reset-password
   * Body: { token: string, newPassword: string, platform?: string }
   * Verifies the cryptographic reset token and updates the user's password.
   */
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body() body: { token: string; newPassword: string; platform?: string },
    @Headers('x-platform') headerPlatform?: string,
    @Headers('x-client-platform') clientPlatform?: string,
  ) {
    const platform = body.platform || headerPlatform || clientPlatform || 'web';
    return this.authService.resetPassword(
      body.token,
      body.newPassword,
      platform,
    );
  }

  /**
   * GET /api/auth/invite/:token
   * Public endpoint to fetch invite details.
   */
  @Get('invite/:token')
  async getInviteDetails(@Param('token') token: string) {
    return this.authService.getInviteDetails(token);
  }

  /**
   * POST /api/auth/accept-invite
   * Body: { token: string, password: string, firstName?: string, lastName?: string, middleName?: string }
   * Public endpoint — no auth guard required.
   * Validates the invite token, sets the user's password, activates the account,
   * and returns JWT tokens for immediate login.
   */
  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @Request() req: any,
    @Body() body: { currentPassword: string; newPassword: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.changePassword(
      req.user.id,
      body.currentPassword,
      body.newPassword,
      req.user.sessionId,
    );
    if (result?.accessToken) {
      const cookieOpts = this.getAuthCookieOptions(req);
      res.cookie('accessToken', result.accessToken, {
        ...cookieOpts,
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });
    }
    return result;
  }

  @Get('sessions')
  @UseGuards(JwtAuthGuard)
  async listActiveSessions(@Request() req: any) {
    return this.authService.listActiveSessions(req.user.id, req.user.sessionId);
  }

  @Delete('sessions/:sessionId')
  @UseGuards(JwtAuthGuard)
  async revokeSession(
    @Request() req: any,
    @Param('sessionId') sessionId: string,
  ) {
    return this.authService.revokeSession(req.user.id, sessionId);
  }

  @Post('logout-all')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async logoutAllDevices(@Request() req: any) {
    return this.authService.logoutAllDevices(req.user.id, req.user.sessionId);
  }

  @Post('accept-invite')
  @HttpCode(HttpStatus.OK)
  async acceptInvite(
    @Body()
    body: {
      token: string;
      password: string;
      firstName?: string;
      lastName?: string;
      middleName?: string;
      gender?: 'MALE' | 'FEMALE';
      handicap?: number;
      phone?: string;
    },
  ) {
    return this.authService.acceptInvite(
      body.token,
      body.password,
      body.firstName,
      body.lastName,
      body.middleName,
      body.gender,
      body.handicap,
      body.phone,
    );
  }
}
