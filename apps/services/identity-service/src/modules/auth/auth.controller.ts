
import { Body, Controller, Post, HttpCode, HttpStatus, Res } from '@nestjs/common';
import type { Response } from 'express';
import { RegisterDto } from './dto/register.dto.js';
import { VerifyEmailDto } from './dto/verify-email.dto.js';
import { ResendOtpDto } from './dto/resend-otp.dto.js';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { Get, UseGuards, Req } from '@nestjs/common';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { PasswordResetService } from './password-reset/password-reset.service.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { VerifyPasswordResetOtpDto } from './dto/verify-password-reset-otp.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { GoogleAuthGuard } from './guards/google-auth.guard.js';
import { GoogleUser } from './strategies/google.strategy.js';
import { GoogleExchangeDto } from './dto/google-exchange.dto.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly passwordResetService: PasswordResetService,
  ) {}

  @Post('register')
  register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Post('verify-email')
  verifyEmail(@Body() verifyEmailDto: VerifyEmailDto) {
    return this.authService.verifyEmail(
      verifyEmailDto.email,
      verifyEmailDto.otp,
    );
  }

  @Post('resend-otp')
  resendOtp(@Body() resendOtpDto: ResendOtpDto) {
    return this.authService.resendOtp(resendOtpDto.email);
  }

  @Post('forgot-password')
  forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto) {
    return this.passwordResetService.forgotPassword(forgotPasswordDto);
  }

  @Post('verify-password-reset-otp')
  verifyPasswordResetOtp(
    @Body() verifyOtpDto: VerifyPasswordResetOtpDto,
  ) {
    return this.passwordResetService.verifyPasswordResetOtp(verifyOtpDto);
  }

  @Post('reset-password')
  resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
    return this.passwordResetService.resetPassword(resetPasswordDto);
  }

  @Post('login')
  login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

@Get('me')
@UseGuards(JwtAuthGuard)
getProfile(@Req() req: any) {
  return {
    message: 'Profile fetched successfully',
    user: req.user,
  };
}


@Post('refresh')
refresh(@Body() refreshTokenDto: RefreshTokenDto) {
  return this.authService.refreshAccessToken(
    refreshTokenDto.refreshToken,
  );
}


@UseGuards(JwtAuthGuard)
@Post('logout')
logout(@Req() req: { user: { sessionId: string } }) {
  return this.authService.logout(req.user.sessionId);
}

@Get('google')
@UseGuards(GoogleAuthGuard)
googleLogin() {
  // Passport redirects the user to Google's login page.
}

@Get('google/callback')
@UseGuards(GoogleAuthGuard)
async googleCallback(@Req() req: { user: GoogleUser }, @Res() res: Response) {
  const result = await this.authService.googleLogin(req.user);

  const code = await this.authService.createOAuthLoginTicket(
    result.user.id,
  );

  return res.redirect(
    `http://localhost:5173/auth/google/callback?code=${encodeURIComponent(code)}`,
  );
}

@Post('google/exchange')
@HttpCode(HttpStatus.OK)
async exchangeGoogleLogin(@Body() dto: GoogleExchangeDto) {
  return this.authService.exchangeOAuthLoginTicket(dto.code);
}
}
