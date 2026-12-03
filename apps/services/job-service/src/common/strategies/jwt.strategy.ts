import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthenticatedUser } from '../interfaces/authenticated-user.interface.js';

interface JwtPayload {
  sub: string;
  email: string;
  accountType: string;
  sessionId: string;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService) {
    const secret = configService.getOrThrow<string>('JWT_ACCESS_SECRET');
    const issuer = configService.getOrThrow<string>('JWT_ISSUER');
    const audience = configService.getOrThrow<string>('JWT_AUDIENCE');

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
      algorithms: ['HS256'],
      issuer,
      audience,
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    if (
      !payload.sub ||
      !payload.email ||
      !payload.accountType ||
      !payload.sessionId ||
      !payload.exp
    ) {
      throw new UnauthorizedException(
        'Invalid token payload: missing required claims or expiration',
      );
    }

    return {
      userId: payload.sub,
      email: payload.email,
      accountType: payload.accountType,
      sessionId: payload.sessionId,
    };
  }
}