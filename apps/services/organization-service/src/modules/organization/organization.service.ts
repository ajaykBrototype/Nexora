
import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';
import {
  OrganizationMemberRole,
  OrganizationStatus,
} from '../../generated/prisma/enums.js';

@Injectable()
export class OrganizationService {
  constructor(private readonly prisma: PrismaService) {}

  async checkDatabaseConnection(): Promise<boolean> {
    await this.prisma.$queryRaw`SELECT 1`;
    return true;
  }

  async createOrganization(
    user: AuthenticatedUser,
    dto: CreateOrganizationDto,
  ) {
    if (!user?.userId || user.accountType !== 'COMPANY') {
      throw new ForbiddenException(
        'Only authenticated COMPANY accounts can create an organization',
      );
    }

    const organization = await this.prisma.$transaction(async (tx) => {
      const createdOrg = await tx.organization.create({
        data: {
          legalName: dto.legalName.trim(),
          displayName: dto.displayName?.trim() || null,
          website: dto.website?.trim() || null,
          companySize: dto.companySize?.trim() || null,
          industry: dto.industry?.trim() || null,
          status: OrganizationStatus.DRAFT,
        },
      });

      await tx.organizationMember.create({
        data: {
          organizationId: createdOrg.id,
          identityUserId: user.userId,
          role: OrganizationMemberRole.OWNER,
          isActive: true,
        },
      });

      await tx.organizationAuditLog.create({
        data: {
          organizationId: createdOrg.id,
          actorId: user.userId,
          action: 'ORGANIZATION_CREATED',
          entityType: 'Organization',
          entityId: createdOrg.id,
          newValues: {
            legalName: createdOrg.legalName,
            displayName: createdOrg.displayName,
            status: createdOrg.status,
          },
        },
      });

      return createdOrg;
    });

    return {
      id: organization.id,
      legalName: organization.legalName,
      displayName: organization.displayName,
      website: organization.website,
      logoUrl: organization.logoUrl,
      companySize: organization.companySize,
      industry: organization.industry,
      status: organization.status,
      createdAt: organization.createdAt,
    };
  }
}
