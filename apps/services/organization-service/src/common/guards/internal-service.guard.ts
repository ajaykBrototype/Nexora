import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';

@Injectable()
export class InternalServiceGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
    }>();
    const rawHeader = request.headers['x-internal-service-secret'];
    const provided = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    const expected = this.configService
      .get<string>('INTERNAL_SERVICE_SECRET')
      ?.trim();

    if (!expected || !provided) {
      throw new UnauthorizedException('Invalid internal service secret');
    }

    const a = Buffer.from(provided.trim());
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Invalid internal service secret');
    }

    return true;
  }
}
