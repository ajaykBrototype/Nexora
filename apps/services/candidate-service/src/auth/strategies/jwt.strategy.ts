import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";

import type { JwtPayload, AuthenticatedUser } from "../interfaces/jwt-payload.interface.js";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>("JWT_ACCESS_SECRET"),
      issuer: configService.getOrThrow<string>("JWT_ISSUER"),
      audience: configService.getOrThrow<string>("JWT_AUDIENCE"),
      algorithms: ["HS256"],
    });
  }

  validate(payload: JwtPayload): AuthenticatedUser {
    if (!payload.sub || !payload.email || !payload.accountType || !payload.sessionId) {
      throw new UnauthorizedException("Invalid access token payload");
    }

    return {
      userId: payload.sub,
      email: payload.email,
      accountType: payload.accountType,
      sessionId: payload.sessionId,
    };
  }
}
