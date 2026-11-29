import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { randomBytes, randomInt, createHash, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../../database/prisma.service.js';
import { EmailService } from '../../email/email.service.js';
import { SessionService } from '../sessions/session.service.js';
import { ForgotPasswordDto } from '../dto/forgot-password.dto.js';
import { VerifyPasswordResetOtpDto } from '../dto/verify-password-reset-otp.dto.js';
import { ResetPasswordDto } from '../dto/reset-password.dto.js';

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly sessionService: SessionService,
  ) {}

  private generateOtp(): string {
    return randomInt(100000, 1000000).toString();
  }

  private hashSha256(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  /**
   * Request a 6-digit password reset OTP
   */
  async forgotPassword(forgotPasswordDto: ForgotPasswordDto) {
    const { email } = forgotPasswordDto;
    const genericResponse = {
      message:
        'If an account is associated with this email, password reset instructions have been dispatched.',
    };

    try {
      const user = await this.prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          isActive: true,
          isVerified: true,
        },
      });

      // Never expose whether user exists. Do not send OTPs to inactive/unverified accounts.
      if (!user || !user.isActive || !user.isVerified) {
        return genericResponse;
      }

      const now = new Date();
      const cooldownMs = 60 * 1000; // 60 seconds cooldown
      const rateLimitWindowMs = 15 * 60 * 1000; // 15 minutes window
      const rateLimit = 3; // max 3 requests per window

      // Check cooldown from latest challenge
      const latestReset = await this.prisma.passwordReset.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
      });

      if (
        latestReset &&
        now.getTime() - latestReset.createdAt.getTime() < cooldownMs
      ) {
        throw new HttpException(
          'Please wait 60 seconds before requesting another verification code.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      // Check rate limit in 15m window
      const recentRequests = await this.prisma.passwordReset.count({
        where: {
          userId: user.id,
          createdAt: {
            gte: new Date(now.getTime() - rateLimitWindowMs),
          },
        },
      });

      if (recentRequests >= rateLimit) {
        throw new HttpException(
          'Password reset request limit reached. Please try again later.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      const otp = this.generateOtp();
      const codeHash = this.hashSha256(otp);

      // Invalidate existing pending challenges for this user to avoid conflicting states
      await this.prisma.passwordReset.updateMany({
        where: {
          userId: user.id,
          consumedAt: null,
        },
        data: {
          consumedAt: now,
        },
      });

      // Create new challenge with 5-minute expiry
      const expiresAt = new Date(now.getTime() + 5 * 60 * 1000);

      await this.prisma.passwordReset.create({
        data: {
          userId: user.id,
          codeHash,
          expiresAt,
        },
      });

      // Send OTP email
      await this.emailService.sendPasswordResetOtp(email, otp);

      return genericResponse;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      this.logger.error(
        `Error during forgot-password processing for ${email}`,
        error instanceof Error ? error.stack : undefined,
      );

      throw new InternalServerErrorException(
        'Unable to process password reset request',
      );
    }
  }

  /**
   * Verify the 6-digit OTP and issue a single-use cryptographically secure reset token
   */
  async verifyPasswordResetOtp(verifyDto: VerifyPasswordResetOtpDto) {
    const { email, otp } = verifyDto;

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, isActive: true, isVerified: true },
    });

    if (!user || !user.isActive || !user.isVerified) {
      throw new UnauthorizedException('Invalid verification code');
    }

    const resetChallenge = await this.prisma.passwordReset.findFirst({
      where: {
        userId: user.id,
        consumedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!resetChallenge) {
      throw new BadRequestException('No active password reset request found');
    }

    // Check attempts limit (max 5)
    if (resetChallenge.attempts >= 5) {
      throw new HttpException(
        'Maximum verification attempts exceeded. Please request a new code.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Check expiry (5 minutes)
    if (resetChallenge.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Verification code has expired');
    }

    // Timing-safe comparison of SHA-256 hash
    const submittedHash = Buffer.from(this.hashSha256(otp), 'hex');
    const storedHash = Buffer.from(resetChallenge.codeHash, 'hex');

    if (!timingSafeEqual(submittedHash, storedHash)) {
      await this.prisma.passwordReset.update({
        where: { id: resetChallenge.id },
        data: { attempts: { increment: 1 } },
      });

      throw new UnauthorizedException('Invalid verification code');
    }

    // Generate single-use reset token (64-byte random url-safe token)
    const rawResetToken = randomBytes(48).toString('base64url');
    const resetTokenHash = this.hashSha256(rawResetToken);
    const tokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes to finish resetting

    await this.prisma.passwordReset.update({
      where: { id: resetChallenge.id },
      data: {
        resetTokenHash,
        tokenExpiresAt,
      },
    });

    return {
      message: 'Code verified successfully',
      resetToken: rawResetToken,
    };
  }

  /**
   * Reset the password using the reset token, update database, and revoke all sessions
   */
  async resetPassword(resetPasswordDto: ResetPasswordDto) {
    const { resetToken, newPassword } = resetPasswordDto;
    const resetTokenHash = this.hashSha256(resetToken);
    const now = new Date();

    const resetChallenge = await this.prisma.passwordReset.findUnique({
      where: { resetTokenHash },
      include: {
        user: true,
      },
    });

    if (!resetChallenge) {
      throw new UnauthorizedException('Invalid or expired reset token');
    }

    if (resetChallenge.consumedAt) {
      throw new UnauthorizedException('Reset token has already been used');
    }

    if (!resetChallenge.tokenExpiresAt || resetChallenge.tokenExpiresAt.getTime() < now.getTime()) {
      throw new UnauthorizedException('Reset token has expired');
    }

    if (!resetChallenge.user.isActive) {
      throw new UnauthorizedException('Account is inactive');
    }

    const passwordHash = await argon2.hash(newPassword);

    // Transactionally update password, mark token consumed, and invalidate challenge
    await this.prisma.$transaction(async (tx) => {
      // Conditionally mark reset token as consumed
      const result = await tx.passwordReset.updateMany({
        where: {
          id: resetChallenge.id,
          consumedAt: null,
        },
        data: {
          consumedAt: now,
        },
      });

      if (result.count !== 1) {
        throw new UnauthorizedException('Reset token has already been used');
      }

      // Update user password
      await tx.user.update({
        where: { id: resetChallenge.userId },
        data: {
          passwordHash,
        },
      });
    });

    // Revoke all existing sessions and refresh tokens for this user
    await this.sessionService.revokeAllUserSessions(resetChallenge.userId);

    this.logger.log(`Password reset successfully for user: ${resetChallenge.userId}`);

    return {
      message: 'Password reset successful. Please log in with your new password.',
    };
  }
}
