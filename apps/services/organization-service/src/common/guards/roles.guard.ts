import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import { OrganizationMemberRole } from '../../generated/prisma/enums.js';
import { OrganizationMember } from '../../generated/prisma/client.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<OrganizationMemberRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<Request & { organizationMember?: OrganizationMember }>();

    const member = request.organizationMember;

    if (!member) {
      throw new UnauthorizedException(
        'Organization context required before evaluating organization roles',
      );
    }

    if (!member.isActive) {
      throw new ForbiddenException('Organization membership is inactive');
    }

    const hasRole = requiredRoles.includes(member.role);
    if (!hasRole) {
      throw new ForbiddenException(
        `Insufficient permissions: Action requires one of [${requiredRoles.join(', ')}]`,
      );
    }

    return true;
  }
}
