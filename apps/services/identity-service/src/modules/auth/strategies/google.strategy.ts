
import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, Profile } from 'passport-google-oauth20';
import { ConfigService } from '@nestjs/config';

export interface GoogleUser {
  googleId: string;
  email: string;
  firstName: string;
  lastName: string;
  picture?: string;
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(
  Strategy,
  'google',
) {
  constructor(configService: ConfigService) {
    super({
      clientID: configService.getOrThrow<string>(
        'GOOGLE_CLIENT_ID',
      ),
      clientSecret: configService.getOrThrow<string>(
        'GOOGLE_CLIENT_SECRET',
      ),
      callbackURL: configService.getOrThrow<string>(
        'GOOGLE_CALLBACK_URL',
      ),
      scope: ['email', 'profile'],
    });
  }

  async validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
  ): Promise<GoogleUser> {
    const email = profile.emails?.[0]?.value;
    const emailVerified = profile._json.email_verified;

    if (!email || emailVerified !== true) {
      throw new UnauthorizedException(
        'Google email is missing or not verified',
      );
    }

    return {
      googleId: profile.id,
      email: email.toLowerCase(),
      firstName: profile.name?.givenName ?? '',
      lastName: profile.name?.familyName ?? '',
      picture: profile.photos?.[0]?.value,
    };
  }
}
