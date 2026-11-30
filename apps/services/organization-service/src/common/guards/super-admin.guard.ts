import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthenticatedUser } from '../interfaces/authenticated-user.interface.js';

@Injectable()
export class SuperAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    // Explicitly reject any claim not matching trusted SUPER_ADMIN account type
    if (user.accountType !== 'SUPER_ADMIN') {
      throw new ForbiddenException(
        'Access denied: Super Admin authorization is required for this action',
      );
    }

    return true;
  }
}
