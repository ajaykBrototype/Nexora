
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
      user: {
        isActive: true,
        isVerified: true,
      },
    },
  });

  if (!session) {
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
