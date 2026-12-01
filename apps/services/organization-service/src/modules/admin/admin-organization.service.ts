import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Inject,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { STORAGE_SERVICE, type IStorageService } from '../documents/storage/storage.interface.js';
import {
  OrganizationStatus,
  OrganizationReviewDecision,
  OrganizationDocumentType,
} from '../../generated/prisma/enums.js';
import { AdminListOrganizationsDto } from './dto/admin-list-organizations.dto.js';
import {
  AdminRejectOrganizationDto,
  AdminRequestResubmissionDto,
} from './dto/admin-review-actions.dto.js';

@Injectable()
export class AdminOrganizationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE_SERVICE)
    private readonly storageService: IStorageService,
  ) {}

  /**
   * 1. List Organizations with Search, Filter & Pagination
   */
  async listOrganizations(query: AdminListOrganizationsDto) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 10));
    const skip = (page - 1) * limit;

    const where: any = {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.search && query.search.trim()) {
      const searchTerm = query.search.trim();
      where.OR = [
        { legalName: { contains: searchTerm, mode: 'insensitive' } },
        { displayName: { contains: searchTerm, mode: 'insensitive' } },
        {
          legalDetails: {
            registrationNumber: { contains: searchTerm, mode: 'insensitive' },
          },
        },
      ];
    }

    const [total, items] = await Promise.all([
      this.prisma.organization.count({ where }),
      this.prisma.organization.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: 'desc' },
        include: {
          legalDetails: {
            select: {
              countryCode: true,
              entityType: true,
              registrationNumber: true,
            },
          },
          members: {
            where: { role: 'OWNER', isActive: true },
            select: { identityUserId: true, role: true },
            take: 1,
          },
          _count: {
            select: { documents: true },
          },
        },
      }),
    ]);

    return {
      data: items.map((org: any) => ({
        id: org.id,
        legalName: org.legalName,
        displayName: org.displayName,
        website: org.website,
        status: org.status,
        companySize: org.companySize,
        industry: org.industry,
        countryCode: org.legalDetails?.countryCode || null,
        entityType: org.legalDetails?.entityType || null,
        registrationNumber: org.legalDetails?.registrationNumber || null,
        ownerId: org.members[0]?.identityUserId || null,
        documentCount: org._count.documents,
        createdAt: org.createdAt,
        updatedAt: org.updatedAt,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * 2. Dashboard Statistics
   */
  async getDashboardStats() {
    const [
      total,
      pendingReview,
      underReview,
      approved,
      rejected,
      resubmissionRequired,
      draft,
    ] = await Promise.all([
      this.prisma.organization.count(),
      this.prisma.organization.count({ where: { status: OrganizationStatus.PENDING_REVIEW } }),
      this.prisma.organization.count({ where: { status: OrganizationStatus.UNDER_REVIEW } }),
      this.prisma.organization.count({ where: { status: OrganizationStatus.APPROVED } }),
      this.prisma.organization.count({ where: { status: OrganizationStatus.REJECTED } }),
      this.prisma.organization.count({
        where: { status: OrganizationStatus.RESUBMISSION_REQUIRED },
      }),
      this.prisma.organization.count({ where: { status: OrganizationStatus.DRAFT } }),
    ]);

    return {
      total,
      pendingReview,
      underReview,
      approved,
      rejected,
      resubmissionRequired,
      draft,
    };
  }

  /**
   * 3. Organization Details
   */
  async getOrganizationDetails(organizationId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        legalDetails: true,
        documents: {
          select: {
            id: true,
            documentType: true,
            status: true,
            originalName: true,
            mimeType: true,
            fileSize: true,
            uploadedBy: true,
            rejectionReason: true,
            createdAt: true,
          },
        },
        reviews: {
          orderBy: { reviewedAt: 'desc' },
          select: {
            id: true,
            decision: true,
            remarks: true,
            reviewerId: true,
            reviewedAt: true,
          },
        },
        members: {
          where: { isActive: true },
          select: {
            id: true,
            identityUserId: true,
            role: true,
          },
        },
      },
    });

    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    return {
      id: org.id,
      legalName: org.legalName,
      displayName: org.displayName,
      website: org.website,
      logoUrl: org.logoUrl,
      companySize: org.companySize,
      industry: org.industry,
      status: org.status,
      createdAt: org.createdAt,
      updatedAt: org.updatedAt,
      legalDetails: org.legalDetails
        ? {
            id: org.legalDetails.id,
            countryCode: org.legalDetails.countryCode,
            entityType: org.legalDetails.entityType,
            registrationNumber: org.legalDetails.registrationNumber,
            cin: org.legalDetails.cin,
            llpin: org.legalDetails.llpin,
            gstin: org.legalDetails.gstin,
            taxIdentifier: org.legalDetails.taxIdentifier,
            incorporationDate: org.legalDetails.incorporationDate,
            registeredAddressLine1: org.legalDetails.registeredAddressLine1,
            registeredAddressLine2: org.legalDetails.registeredAddressLine2,
            city: org.legalDetails.city,
            stateProvince: org.legalDetails.stateProvince,
            postalCode: org.legalDetails.postalCode,
          }
        : null,
      documents: org.documents.map((doc: any) => ({
        id: doc.id,
        documentType: doc.documentType,
        status: doc.status,
        originalName: doc.originalName,
        mimeType: doc.mimeType,
        fileSize: doc.fileSize.toString(),
        uploadedBy: doc.uploadedBy,
        rejectionReason: doc.rejectionReason,
        createdAt: doc.createdAt,
      })),
      reviews: org.reviews,
      members: org.members,
    };
  }

  /**
   * 4. Secure Document Access for Admin
   */
  async getDocumentForAdmin(organizationId: string, documentId: string) {
    const document = await this.prisma.organizationDocument.findFirst({
      where: {
        id: documentId,
        organizationId,
      },
    });

    if (!document) {
      throw new NotFoundException('Document not found for this organization');
    }

    const exists = await this.storageService.fileExists(document.storageKey);
    if (!exists) {
      throw new NotFoundException('File not found in storage archive');
    }

    return {
      document,
      storageKey: document.storageKey,
    };
  }

  /**
   * 5. Start Review (PENDING_REVIEW -> UNDER_REVIEW)
   */
  async startReview(organizationId: string, reviewerId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
    });

    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    if (org.status !== OrganizationStatus.PENDING_REVIEW) {
      throw new BadRequestException(
        `Cannot start review for organization with status '${org.status}'. Only PENDING_REVIEW can transition to UNDER_REVIEW.`,
      );
    }

    await this.prisma.$transaction(async (tx: any) => {
      const result = await tx.organization.updateMany({
        where: { id: organizationId, status: org.status },
        data: { status: OrganizationStatus.UNDER_REVIEW },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          'Organization status was already updated by another administrator',
        );
      }

      await tx.organizationAuditLog.create({
        data: {
          organizationId,
          actorId: reviewerId,
          action: 'ORGANIZATION_REVIEW_STARTED',
          entityType: 'Organization',
          entityId: organizationId,
          oldValues: { status: org.status },
          newValues: { status: OrganizationStatus.UNDER_REVIEW },
          metadata: { timestamp: new Date().toISOString() },
        },
      });
    });

    return {
      message: 'Review process started successfully',
      organizationId: org.id,
      status: OrganizationStatus.UNDER_REVIEW,
    };
  }

  /**
   * 6. Approve Organization
   */
  async approveOrganization(organizationId: string, reviewerId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        legalDetails: true,
        documents: true,
      },
    });

    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    if (
      org.status !== OrganizationStatus.PENDING_REVIEW &&
      org.status !== OrganizationStatus.UNDER_REVIEW
    ) {
      throw new BadRequestException(
        `Cannot approve organization with status '${org.status}'. Organization must be PENDING_REVIEW or UNDER_REVIEW.`,
      );
    }

    // Validate required documents and legal details
    if (!org.legalDetails || !org.legalDetails.countryCode || !org.legalDetails.entityType) {
      throw new BadRequestException('Cannot approve organization without complete legal details');
    }

    const requiredDocTypes: OrganizationDocumentType[] = [
      OrganizationDocumentType.BUSINESS_REGISTRATION_CERTIFICATE,
      OrganizationDocumentType.COMPANY_ADDRESS_PROOF,
    ];

    for (const reqType of requiredDocTypes) {
      const doc = org.documents.find((d: any) => d.documentType === reqType);
      if (!doc) {
        throw new BadRequestException(
          `Cannot approve organization: Missing required compliance document (${reqType})`,
        );
      }
      if (doc.status !== 'PENDING' && doc.status !== 'APPROVED') {
        throw new BadRequestException(
          `Cannot approve organization: Required document ${reqType} has invalid status '${doc.status}'`,
        );
      }
      const existsInStorage = await this.storageService.fileExists(doc.storageKey);
      if (!existsInStorage) {
        throw new BadRequestException(
          `Cannot approve organization: Required document ${reqType} file is missing from private storage`,
        );
      }
    }

    await this.prisma.$transaction(async (tx: any) => {
      const result = await tx.organization.updateMany({
        where: { id: organizationId, status: org.status },
        data: { status: OrganizationStatus.APPROVED },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          'Organization status was already updated by another administrator',
        );
      }

      await tx.organizationReview.create({
        data: {
          organizationId,
          reviewerId,
          decision: OrganizationReviewDecision.APPROVED,
          remarks: 'Organization verification approved by Super Administrator.',
        },
      });

      // Mark only required pending documents as approved; preserve optional document statuses
      await tx.organizationDocument.updateMany({
        where: {
          organizationId,
          documentType: { in: requiredDocTypes },
          status: 'PENDING',
        },
        data: { status: 'APPROVED' },
      });

      await tx.organizationAuditLog.create({
        data: {
          organizationId,
          actorId: reviewerId,
          action: 'ORGANIZATION_APPROVED',
          entityType: 'Organization',
          entityId: organizationId,
          oldValues: { status: org.status },
          newValues: { status: OrganizationStatus.APPROVED },
          metadata: { timestamp: new Date().toISOString() },
        },
      });
    });

    return {
      message: 'Organization has been approved successfully',
      organizationId: org.id,
      status: OrganizationStatus.APPROVED,
    };
  }

  /**
   * 7. Reject Organization
   */
  async rejectOrganization(
    organizationId: string,
    reviewerId: string,
    dto: AdminRejectOrganizationDto,
  ) {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
    });

    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    if (
      org.status !== OrganizationStatus.PENDING_REVIEW &&
      org.status !== OrganizationStatus.UNDER_REVIEW
    ) {
      throw new BadRequestException(
        `Cannot reject organization with status '${org.status}'. Only PENDING_REVIEW or UNDER_REVIEW can be rejected.`,
      );
    }

    await this.prisma.$transaction(async (tx: any) => {
      const result = await tx.organization.updateMany({
        where: { id: organizationId, status: org.status },
        data: { status: OrganizationStatus.REJECTED },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          'Organization status was already updated by another administrator',
        );
      }

      await tx.organizationReview.create({
        data: {
          organizationId,
          reviewerId,
          decision: OrganizationReviewDecision.REJECTED,
          remarks: dto.reason,
        },
      });

      await tx.organizationAuditLog.create({
        data: {
          organizationId,
          actorId: reviewerId,
          action: 'ORGANIZATION_REJECTED',
          entityType: 'Organization',
          entityId: organizationId,
          oldValues: { status: org.status },
          newValues: { status: OrganizationStatus.REJECTED },
          metadata: { reason: dto.reason, timestamp: new Date().toISOString() },
        },
      });
    });

    return {
      message: 'Organization registration rejected',
      organizationId: org.id,
      status: OrganizationStatus.REJECTED,
    };
  }

  /**
   * 8. Request Resubmission / Additional Documents
   */
  async requestResubmission(
    organizationId: string,
    reviewerId: string,
    dto: AdminRequestResubmissionDto,
  ) {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
    });

    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    if (
      org.status !== OrganizationStatus.PENDING_REVIEW &&
      org.status !== OrganizationStatus.UNDER_REVIEW
    ) {
      throw new BadRequestException(
        `Cannot request resubmission for organization with status '${org.status}'.`,
      );
    }

    await this.prisma.$transaction(async (tx: any) => {
      const result = await tx.organization.updateMany({
        where: { id: organizationId, status: org.status },
        data: { status: OrganizationStatus.RESUBMISSION_REQUIRED },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          'Organization status was already updated by another administrator',
        );
      }

      await tx.organizationReview.create({
        data: {
          organizationId,
          reviewerId,
          decision: OrganizationReviewDecision.RESUBMISSION_REQUIRED,
          remarks: dto.comments,
        },
      });

      await tx.organizationAuditLog.create({
        data: {
          organizationId,
          actorId: reviewerId,
          action: 'ORGANIZATION_RESUBMISSION_REQUESTED',
          entityType: 'Organization',
          entityId: organizationId,
          oldValues: { status: org.status },
          newValues: { status: OrganizationStatus.RESUBMISSION_REQUIRED },
          metadata: { comments: dto.comments, timestamp: new Date().toISOString() },
        },
      });
    });

    return {
      message: 'Resubmission requested from organization owner',
      organizationId: org.id,
      status: OrganizationStatus.RESUBMISSION_REQUIRED,
    };
  }
}
