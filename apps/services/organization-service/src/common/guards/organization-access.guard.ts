import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../../database/prisma.service.js';
import { AuthenticatedUser } from '../interfaces/authenticated-user.interface.js';
import { Organization, OrganizationMember } from '../../generated/prisma/client.js';

export interface RequestWithOrganizationContext extends Request {
  user?: AuthenticatedUser;
  organizationId?: string;
  organization?: Organization;
  organizationMember?: OrganizationMember;
}

@Injectable()
export class OrganizationAccessGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithOrganizationContext>();
    const user = request.user;

    if (!user || !user.userId) {
      throw new UnauthorizedException('Authentication required');
    }

    // Determine target organization ID:
    // 1. From route parameters: :organizationId or :id
    // 2. From explicit organization header if provided (e.g. x-organization-id)
    const paramOrgId =
      request.params['organizationId'] ||
      request.params['id'] ||
      (request.headers['x-organization-id'] as string | undefined);
    const targetOrgId = Array.isArray(paramOrgId) ? paramOrgId[0] : paramOrgId;

    let membership: any = null;

    if (targetOrgId) {
      membership = await (this.prisma.organizationMember as any).findUnique({
        where: {
          organizationId_identityUserId: {
            organizationId: targetOrgId,
            identityUserId: user.userId,
          },
        },
        include: {
          organization: true,
        },
      });

      if (!membership) {
        throw new NotFoundException('Organization not found or you are not a member');
      }
    } else {
      // Find all active memberships for this user
      const activeMemberships = await (this.prisma.organizationMember as any).findMany({
        where: {
          identityUserId: user.userId,
          isActive: true,
        },
        include: {
          organization: true,
        },
        take: 2, // Only need to check if 0, 1, or > 1
      });

      if (activeMemberships.length === 0) {
        throw new NotFoundException('No active organization membership found');
      }

      if (activeMemberships.length > 1) {
        throw new ConflictException(
          'Multiple active organization memberships found. Please specify target organization context.',
        );
      }

      membership = activeMemberships[0];
    }

    if (!membership.isActive) {
      throw new ForbiddenException('Your membership in this organization is inactive');
    }

    // Attach verified records to the request to prevent IDOR and redundant queries
    request.organizationId = membership.organizationId;
    request.organization = membership.organization;
    request.organizationMember = membership;

    return true;
  }
}
