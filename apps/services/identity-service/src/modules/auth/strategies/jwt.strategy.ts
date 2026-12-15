
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../../database/prisma.service.js';

interface JwtPayload {
  sub: string;
  email: string;
  accountType: string;
  sessionId: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>(
        'JWT_ACCESS_SECRET',
      ),
    });
  }

async validate(payload: JwtPayload) {
  const session = await this.prisma.authSession.findFirst({
    where: {
      id: payload.sessionId,
      userId: payload.sub,
      revokedAt: null,
    },
    include: {
      user: {
        select: {
          isActive: true,
          isVerified: true,
        },
      },
    },
  });

  if (!session) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { isActive: true },
    });
    if (user && !user.isActive) {
      throw new UnauthorizedException({
        statusCode: 401,
        code: 'ACCOUNT_DEACTIVATED',
        message:
          'Your account has been deactivated by the platform administrator. Please contact support for assistance.',
      });
    }
    throw new UnauthorizedException('Session is invalid or revoked');
  }

  if (!session.user.isActive) {
    throw new UnauthorizedException({
      statusCode: 401,
      code: 'ACCOUNT_DEACTIVATED',
      message:
        'Your account has been deactivated by the platform administrator. Please contact support for assistance.',
    });
  }

  if (!session.user.isVerified) {
    throw new UnauthorizedException('Session is invalid or revoked');
  }

  return {
    userId: payload.sub,
    email: payload.email,
    accountType: payload.accountType,
    sessionId: payload.sessionId,
  };
}
}
