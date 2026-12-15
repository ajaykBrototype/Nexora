
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';
import { UpdateOrganizationProfileDto } from './dto/update-organization-profile.dto.js';
import { UpdateLegalDetailsDto } from './dto/update-legal-details.dto.js';
import {
  OrganizationDocumentType,
  OrganizationMemberRole,
  OrganizationStatus,
} from '../../generated/prisma/enums.js';
import {
  type IStorageService,
  STORAGE_SERVICE,
} from '../documents/storage/storage.interface.js';

@Injectable()
export class OrganizationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE_SERVICE) private readonly storageService: IStorageService,
  ) {}

  async checkDatabaseConnection(): Promise<boolean> {
    await this.prisma.$queryRaw`SELECT 1`;
    return true;
  }

  async getPublicOrganizationSummary(organizationId: string) {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        id: true,
        displayName: true,
        legalName: true,
        industry: true,
        logoUrl: true,
      },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    return {
      id: organization.id,
      name: organization.displayName || organization.legalName,
      industry: organization.industry,
      logoUrl: organization.logoUrl,
    };
  }

  async getMyOrganization(organizationId: string) {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        legalDetails: true,
        reviews: {
          orderBy: { reviewedAt: 'desc' },
          take: 1,
          select: {
            id: true,
            decision: true,
            remarks: true,
            reviewedAt: true,
          },
        },
      },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    const latestReview = organization.reviews[0] || null;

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
      updatedAt: organization.updatedAt,
      legalDetails: organization.legalDetails,
      latestReview: latestReview
        ? {
            decision: latestReview.decision,
            remarks: latestReview.remarks,
            reviewedAt: latestReview.reviewedAt,
          }
        : null,
    };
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

  async updateProfile(
    organizationId: string,
    actorId: string,
    dto: UpdateOrganizationProfileDto,
  ) {
    const updatedOrganization = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.organization.findUnique({
        where: { id: organizationId },
      });

      if (!existing) {
        throw new NotFoundException('Organization not found');
      }

      if (
        existing.status !== OrganizationStatus.DRAFT &&
        existing.status !== OrganizationStatus.RESUBMISSION_REQUIRED
      ) {
        throw new BadRequestException(
          `Cannot update profile while organization status is ${existing.status}. Modifications only permitted in DRAFT or RESUBMISSION_REQUIRED states.`,
        );
      }

      const dataToUpdate: Record<string, string | null> = {};
      if (dto.legalName !== undefined) dataToUpdate['legalName'] = dto.legalName;
      if (dto.displayName !== undefined)
        dataToUpdate['displayName'] = dto.displayName;
      if (dto.website !== undefined) dataToUpdate['website'] = dto.website;
      if (dto.logoUrl !== undefined) dataToUpdate['logoUrl'] = dto.logoUrl;
      if (dto.companySize !== undefined)
        dataToUpdate['companySize'] = dto.companySize;
      if (dto.industry !== undefined) dataToUpdate['industry'] = dto.industry;

      const updated = await tx.organization.update({
        where: { id: organizationId },
        data: dataToUpdate,
      });

      await tx.organizationAuditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'ORGANIZATION_PROFILE_UPDATED',
          entityType: 'Organization',
          entityId: organizationId,
          oldValues: {
            legalName: existing.legalName,
            displayName: existing.displayName,
            website: existing.website,
            logoUrl: existing.logoUrl,
            companySize: existing.companySize,
            industry: existing.industry,
          },
          newValues: dataToUpdate,
        },
      });

      return updated;
    });

    return {
      id: updatedOrganization.id,
      legalName: updatedOrganization.legalName,
      displayName: updatedOrganization.displayName,
      website: updatedOrganization.website,
      logoUrl: updatedOrganization.logoUrl,
      companySize: updatedOrganization.companySize,
      industry: updatedOrganization.industry,
      status: updatedOrganization.status,
      updatedAt: updatedOrganization.updatedAt,
    };
  }

  async updateLegalDetails(
    organizationId: string,
    actorId: string,
    dto: UpdateLegalDetailsDto,
  ) {
    let parsedIncorporationDate: Date | undefined;
    if (dto.incorporationDate !== undefined) {
      parsedIncorporationDate = new Date(dto.incorporationDate);
      if (parsedIncorporationDate > new Date()) {
        throw new BadRequestException(
          'Incorporation date cannot be in the future',
        );
      }
    }

    const legalDetail = await this.prisma.$transaction(async (tx) => {
      const org = await tx.organization.findUnique({
        where: { id: organizationId },
        select: { status: true },
      });

      if (!org) {
        throw new NotFoundException('Organization not found');
      }

      if (
        org.status !== OrganizationStatus.DRAFT &&
        org.status !== OrganizationStatus.RESUBMISSION_REQUIRED
      ) {
        throw new BadRequestException(
          `Cannot update legal details while organization status is ${org.status}. Modifications only permitted in DRAFT or RESUBMISSION_REQUIRED states.`,
        );
      }

      const existing = await tx.organizationLegalDetail.findUnique({
        where: { organizationId },
      });

      const payload = {
        countryCode: dto.countryCode,
        entityType: dto.entityType,
        registrationNumber: dto.registrationNumber ?? null,
        cin: dto.cin ?? null,
        llpin: dto.llpin ?? null,
        gstin: dto.gstin ?? null,
        taxIdentifier: dto.taxIdentifier ?? null,
        incorporationDate: parsedIncorporationDate ?? null,
        registeredAddressLine1: dto.registeredAddressLine1 ?? null,
        registeredAddressLine2: dto.registeredAddressLine2 ?? null,
        city: dto.city ?? null,
        stateProvince: dto.stateProvince ?? null,
        postalCode: dto.postalCode ?? null,
      };

      const saved = await tx.organizationLegalDetail.upsert({
        where: { organizationId },
        create: {
          organizationId,
          ...payload,
        },
        update: payload,
      });

      await tx.organizationAuditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'ORGANIZATION_LEGAL_DETAILS_UPDATED',
          entityType: 'OrganizationLegalDetail',
          entityId: saved.id,
          oldValues: existing
            ? {
                countryCode: existing.countryCode,
                entityType: existing.entityType,
                registrationNumber: existing.registrationNumber,
                taxIdentifier: existing.taxIdentifier,
              }
            : undefined,
          newValues: {
            countryCode: saved.countryCode,
            entityType: saved.entityType,
            registrationNumber: saved.registrationNumber,
            taxIdentifier: saved.taxIdentifier,
          },
        },
      });

      return saved;
    });

    return legalDetail;
  }

  async submitForReview(organizationId: string, actorId: string) {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        legalDetails: true,
        documents: true,
      },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    if (
      organization.status === OrganizationStatus.PENDING_REVIEW ||
      organization.status === OrganizationStatus.UNDER_REVIEW ||
      organization.status === OrganizationStatus.APPROVED
    ) {
      throw new ConflictException(
        `Organization cannot be submitted from status ${organization.status}`,
      );
    }

    if (
      organization.status !== OrganizationStatus.DRAFT &&
      organization.status !== OrganizationStatus.RESUBMISSION_REQUIRED
    ) {
      throw new UnprocessableEntityException(
        `Organization status ${organization.status} is not eligible for submission`,
      );
    }

    if (!organization.legalName?.trim()) {
      throw new UnprocessableEntityException(
        'Organization legal business name is required before submission',
      );
    }

    if (
      !organization.legalDetails ||
      !organization.legalDetails.countryCode ||
      !organization.legalDetails.entityType
    ) {
      throw new UnprocessableEntityException(
        'Organization legal details must be completed before submission',
      );
    }

    const requiredDocTypes: OrganizationDocumentType[] = [
      OrganizationDocumentType.BUSINESS_REGISTRATION_CERTIFICATE,
      OrganizationDocumentType.COMPANY_ADDRESS_PROOF,
    ];

    for (const reqType of requiredDocTypes) {
      const doc = organization.documents.find(
        (d) =>
          d.documentType === reqType && d.organizationId === organizationId,
      );
      if (!doc) {
        throw new UnprocessableEntityException(
          `Required document ${reqType} is missing`,
        );
      }
      const existsInStorage = await this.storageService.fileExists(
        doc.storageKey,
      );
      if (!existsInStorage) {
        throw new UnprocessableEntityException(
          `Required document ${reqType} file is missing in private storage`,
        );
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.organization.update({
        where: { id: organizationId },
        data: {
          status: OrganizationStatus.PENDING_REVIEW,
        },
      });

      await tx.organizationAuditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'ORGANIZATION_SUBMITTED_FOR_REVIEW',
          entityType: 'Organization',
          entityId: organizationId,
          oldValues: { status: organization.status },
          newValues: { status: OrganizationStatus.PENDING_REVIEW },
        },
      });

      return saved;
    });

    return {
      id: updated.id,
      status: updated.status,
      submittedAt: updated.updatedAt,
    };
  }
}
