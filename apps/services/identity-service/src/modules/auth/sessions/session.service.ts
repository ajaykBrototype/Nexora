
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { randomBytes, createHash } from 'node:crypto';
import { PrismaService } from '../../../database/prisma.service.js';

@Injectable()
export class SessionService {
  constructor(private readonly prisma: PrismaService) {}

  private hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  async createSession(
    userId: string,
    userAgent?: string,
    ipAddress?: string,
  ) {
    // Generate a cryptographically secure refresh token
    const refreshToken = randomBytes(64).toString('base64url');

    // Store only its hash
    const tokenHash = this.hashRefreshToken(refreshToken);

    // Set refresh-token expiry to 7 days
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const session = await this.prisma.authSession.create({
      data: {
        userId,
        userAgent,
        ipAddress,
        refreshTokens: {
          create: {
            tokenHash,
            expiresAt,
          },
        },
      },
      select: {
        id: true,
        userId: true,
        createdAt: true,
      },
    });

    return {
      session,
      refreshToken,
    };
  }


async rotateRefreshToken(rawToken: string) {
  const tokenHash = this.hashRefreshToken(rawToken);

  const existingToken = await this.prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      session: {
        include: {
          user: true,
        },
      },
    },
  });

  if (!existingToken) {
    throw new UnauthorizedException('Invalid refresh token');
  }

  const { session } = existingToken;

  if (!session.user.isActive) {
    throw new UnauthorizedException({
      statusCode: 401,
      code: 'ACCOUNT_DEACTIVATED',
      message:
        'Your account has been deactivated by the platform administrator. Please contact support for assistance.',
    });
  }

  // Detect reuse of an already-revoked token
  if (existingToken.revokedAt) {
    await this.prisma.$transaction([
      this.prisma.authSession.updateMany({
        where: {
          id: session.id,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      }),
      this.prisma.refreshToken.updateMany({
        where: {
          sessionId: session.id,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      }),
    ]);

    throw new UnauthorizedException(
      'Refresh token reuse detected. Please log in again.',
    );
  }

  if (existingToken.expiresAt <= new Date()) {
    throw new UnauthorizedException('Refresh token has expired');
  }

  if (session.revokedAt) {
    throw new UnauthorizedException('Session has been revoked');
  }

  if (!session.user.isActive || !session.user.isVerified) {
    throw new UnauthorizedException('Account is inactive or unverified');
  }

  // Generate a replacement refresh token
  const refreshToken = randomBytes(64).toString('base64url');
  const newTokenHash = this.hashRefreshToken(refreshToken);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + 7 * 24 * 60 * 60 * 1000,
  );

  // Rotate the token atomically
  await this.prisma.$transaction(async (tx) => {
    const result = await tx.refreshToken.updateMany({
      where: {
        id: existingToken.id,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: { revokedAt: now },
    });

    if (result.count !== 1) {
      throw new UnauthorizedException(
        'Refresh token is no longer valid',
      );
    }

    await tx.refreshToken.create({
      data: {
        sessionId: session.id,
        tokenHash: newTokenHash,
        expiresAt,
      },
    });

    await tx.authSession.update({
      where: { id: session.id },
      data: { lastUsedAt: now },
    });
  });

  return {
    sessionId: session.id,
    user: session.user,
    refreshToken,
  };
}


async revokeSession(sessionId: string) {
  const now = new Date();

  await this.prisma.$transaction([
    this.prisma.authSession.updateMany({
      where: {
        id: sessionId,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    }),

    this.prisma.refreshToken.updateMany({
      where: {
        sessionId,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    }),
  ]);

  return {
    message: 'Logout successful',
  };
}

async revokeAllUserSessions(userId: string) {
  const now = new Date();

  await this.prisma.$transaction([
    this.prisma.authSession.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    }),

    this.prisma.refreshToken.updateMany({
      where: {
        session: { userId },
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    }),
  ]);

  return {
    message: 'All user sessions revoked successfully',
  };
}

}
