import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
  ForbiddenException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { randomInt, createHash , randomBytes, timingSafeEqual} from 'node:crypto';
import { PrismaService } from '../../database/prisma.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { EmailService } from '../email/email.service.js';
import { JwtService } from '@nestjs/jwt';
import { LoginDto } from './dto/login.dto.js';
import { SessionService } from './sessions/session.service.js';
import { GoogleUser } from './strategies/google.strategy.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly jwtService: JwtService,
    private readonly sessionService: SessionService,
  ) {}


  private generateOtp(): string {
  return randomInt(100000, 1000000).toString();
}

private hashOtp(otp: string): string {
  return createHash('sha256').update(otp).digest('hex');
}


async register(registerDto: RegisterDto) {
  const { firstName, lastName, email, password, accountType } = registerDto;

  const ALLOWED_ACCOUNT_TYPES = ['CANDIDATE', 'COMPANY'];
  if (!ALLOWED_ACCOUNT_TYPES.includes(accountType)) {
    throw new BadRequestException(
      'Invalid account type. Only CANDIDATE and COMPANY are allowed.',
    );
  }

  try {
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await argon2.hash(password);

    const user = await this.prisma.user.create({
      data: {
        firstName,
        lastName,
        email,
        passwordHash,
        accountType,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        accountType: true,
        isVerified: true,
        createdAt: true,
      },
    });


    const otp = this.generateOtp();

    const codeHash = this.hashOtp(otp);

    await this.prisma.emailVerification.create({
      data: {
        userId: user.id,
        codeHash,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      },
    });
    await this.emailService.sendVerificationOtp(email, otp);

    return {
      message: 'Registration successful. Verification email sent.',
      user,
    };
  } catch (error) {
    if (error instanceof ConflictException) {
      throw error;
    }

    throw new InternalServerErrorException(
      'Unable to complete registration',
    );
  }
}


async verifyEmail(email: string, otp: string) {
  const user = await this.prisma.user.findUnique({
    where: { email },
    select: { id: true, isVerified: true },
  });

  if (!user) {
    throw new NotFoundException('User not found');
  }

  if (user.isVerified) {
    throw new BadRequestException('Email is already verified');
  }

  const verification = await this.prisma.emailVerification.findFirst({
    where: {
      userId: user.id,
      consumedAt: null,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!verification) {
    throw new BadRequestException('No active OTP found');
  }

  if (verification.attempts >= 5) {
    throw new HttpException(
  '              Maximum OTP attempts exceeded. Request a new OTP.',
        HttpStatus.TOO_MANY_REQUESTS,
);
  }

  if (verification.expiresAt.getTime() < Date.now()) {
    throw new BadRequestException('OTP has expired');
  }

  const submittedHash = Buffer.from(this.hashOtp(otp), 'hex');
  const storedHash = Buffer.from(verification.codeHash, 'hex');

  if (!timingSafeEqual(submittedHash, storedHash)) {
    await this.prisma.emailVerification.update({
      where: { id: verification.id },
      data: { attempts: { increment: 1 } },
    });

    throw new UnauthorizedException('Invalid OTP');
  }

  await this.prisma.$transaction([
    this.prisma.emailVerification.update({
      where: { id: verification.id },
      data: { consumedAt: new Date() },
    }),
    this.prisma.user.update({
      where: { id: user.id },
      data: { isVerified: true },
    }),
  ]);

  return {
    message: 'Email verified successfully',
  };
}

async resendOtp(email: string) {
  const user = await this.prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      isVerified: true,
    },
  });

  // Avoid revealing whether an email is registered.
  if (!user || user.isVerified) {
    return {
      message: 'If the account is eligible, a verification email will be sent.',
    };
  }

  const now = new Date();
  const cooldownMs = 60 * 1000;
  const rateLimitWindowMs = 15 * 60 * 1000;
  const rateLimit = 3;

  const latestVerification =
    await this.prisma.emailVerification.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    });

  if (
    latestVerification &&
    now.getTime() - latestVerification.createdAt.getTime() < cooldownMs
  ) {
    throw new HttpException(
      'Please wait 60 seconds before requesting another OTP.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  const recentRequests = await this.prisma.emailVerification.count({
    where: {
      userId: user.id,
      createdAt: {
        gte: new Date(now.getTime() - rateLimitWindowMs),
      },
    },
  });

  if (recentRequests >= rateLimit) {
    throw new HttpException(
      'OTP request limit reached. Please try again later.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  const otp = this.generateOtp();
  const codeHash = this.hashOtp(otp);

  await this.prisma.emailVerification.updateMany({
    where: {
      userId: user.id,
      consumedAt: null,
    },
    data: {
      consumedAt: now,
    },
  });

  const verification = await this.prisma.emailVerification.create({
    data: {
      userId: user.id,
      codeHash,
      expiresAt: new Date(now.getTime() + 5 * 60 * 1000),
    },
  });

  try {
    await this.emailService.sendVerificationOtp(email, otp);
  } catch (error) {
    // Keep the failed request record for rate limiting,
    // but make its OTP unusable.
    await this.prisma.emailVerification.update({
      where: { id: verification.id },
      data: { consumedAt: new Date() },
    });

    throw error;
  }

  return {
    message: 'If the account is eligible, a verification email will be sent.',
  };
}


async login(loginDto: LoginDto) {
  const { email, password } = loginDto;

  const user = await this.prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    throw new UnauthorizedException('Invalid email or password');
  }

  if (!user.isVerified) {
    throw new ForbiddenException('Please verify your email before logging in');
  }

  if (!user.isActive) {
    throw new ForbiddenException('Your account is inactive');
  }

  if (!user.passwordHash) {
  throw new UnauthorizedException('Invalid email or password');
}

  const isPasswordValid = await argon2.verify(
    user.passwordHash,
    password,
  );

  if (!isPasswordValid) {
    throw new UnauthorizedException('Invalid email or password');
  }

  // Create a database session and refresh token
  const { session, refreshToken } =
    await this.sessionService.createSession(user.id);

  // Generate access token linked to this session
  const accessToken = await this.jwtService.signAsync({
    sub: user.id,
    email: user.email,
    accountType: user.accountType,
    sessionId: session.id,
  });

  return {
    message: 'Login successful',
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      accountType: user.accountType,
    },
  };
}



async googleLogin(googleUser: GoogleUser) {
  const user = await this.prisma.$transaction(async (tx) => {
    // 1. Check whether this Google account is already linked.
    const existingOAuthAccount = await tx.oAuthAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider: 'GOOGLE',
          providerAccountId: googleUser.googleId,
        },
      },
      include: { user: true },
    });

    if (existingOAuthAccount) {
      return existingOAuthAccount.user;
    }

    const existingUser = await tx.user.findUnique({
      where: { email: googleUser.email },
    });

    if (existingUser) {
      if (!existingUser.isActive) {
        throw new ForbiddenException('Your account is inactive');
      }

      throw new ConflictException(
        'An account with this email already exists. Log in using your existing method first.',
      );
    }

    // 3. Create a new Google-authenticated candidate account.
    return tx.user.create({
      data: {
        email: googleUser.email,
        firstName: googleUser.firstName || 'User',
        lastName: googleUser.lastName || '',
        passwordHash: null,
        accountType: 'CANDIDATE',
        isVerified: true,
        oauthAccounts: {
          create: {
            provider: 'GOOGLE',
            providerAccountId: googleUser.googleId,
            email: googleUser.email,
          },
        },
      },
    });
  });

  if (!user.isActive || !user.isVerified) {
    throw new ForbiddenException('Account is inactive or unverified');
  }

  // Return the user only. Session and tokens are created
  // later when the temporary OAuth ticket is exchanged.
  return {
    message: 'Google account authenticated successfully',
    user: {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      accountType: user.accountType,
    },
  };
}


async createOAuthLoginTicket(userId: string) {
  // Generate a cryptographically secure authorization code.
  const code = randomBytes(32).toString('base64url');

  // Store only the SHA-256 hash in the database.
  const codeHash = this.hashOtp(code);

  // Ticket expires after 60 seconds.
  const expiresAt = new Date(Date.now() + 60 * 1000);

  await this.prisma.oAuthLoginTicket.create({
    data: {
      codeHash,
      userId,
      expiresAt,
    },
  });

  // Return the raw code only once.
  return code;
}

async exchangeOAuthLoginTicket(code: string) {
  if (!code || code.length > 100) {
    throw new UnauthorizedException('Invalid or expired login code');
  }

  const codeHash = this.hashOtp(code);
  const now = new Date();

  // Find the ticket and its associated user.
  const ticket = await this.prisma.oAuthLoginTicket.findUnique({
    where: { codeHash },
    include: { user: true },
  });

  if (!ticket || ticket.usedAt || ticket.expiresAt <= now) {
    throw new UnauthorizedException('Invalid or expired login code');
  }

  if (!ticket.user.isActive || !ticket.user.isVerified) {
    throw new ForbiddenException('Account is inactive or unverified');
  }

  // Atomically consume the ticket to prevent reuse.
  const consumed = await this.prisma.oAuthLoginTicket.updateMany({
    where: {
      id: ticket.id,
      usedAt: null,
      expiresAt: { gt: now },
    },
    data: { usedAt: now },
  });

  if (consumed.count !== 1) {
    throw new UnauthorizedException('Invalid or expired login code');
  }

  // Create a normal Nexora session.
  const { session, refreshToken } =
    await this.sessionService.createSession(ticket.user.id);

  const accessToken = await this.jwtService.signAsync({
    sub: ticket.user.id,
    email: ticket.user.email,
    accountType: ticket.user.accountType,
    sessionId: session.id,
  });

  return {
    message: 'Google login successful',
    accessToken,
    refreshToken,
    user: {
      id: ticket.user.id,
      firstName: ticket.user.firstName,
      lastName: ticket.user.lastName,
      email: ticket.user.email,
      accountType: ticket.user.accountType,
    },
  };
}

async refreshAccessToken(rawRefreshToken: string) {
  const {
    sessionId,
    user,
    refreshToken,
  } = await this.sessionService.rotateRefreshToken(rawRefreshToken);

  const accessToken = await this.jwtService.signAsync({
    sub: user.id,
    email: user.email,
    accountType: user.accountType,
    sessionId,
  });

  return {
    message: 'Token refreshed successfully',
    accessToken,
    refreshToken,
  };
}


async logout(sessionId: string) {
  return this.sessionService.revokeSession(sessionId);
}


}
