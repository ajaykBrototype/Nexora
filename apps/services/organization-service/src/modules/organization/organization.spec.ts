import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
  UnprocessableEntityException,
  ValidationPipe,
} from '@nestjs/common';
import { OrganizationService } from './organization.service.js';
import { OrganizationController } from './organization.controller.js';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';
import { UpdateOrganizationProfileDto } from './dto/update-organization-profile.dto.js';
import { UpdateLegalDetailsDto } from './dto/update-legal-details.dto.js';
import { CompanyUserGuard } from '../../common/guards/company-user.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import {
  OrganizationEntityType,
  OrganizationMemberRole,
  OrganizationStatus,
} from '../../generated/prisma/enums.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';

describe('Phase 3: Organization Registration', () => {
  const companyUser: AuthenticatedUser = {
    userId: 'user-company-1',
    email: 'founder@acme.com',
    accountType: 'COMPANY',
    sessionId: 'session-1',
  };

  describe('OrganizationService.createOrganization', () => {
    let service: OrganizationService;
    let mockTx: {
      organization: { create: ReturnType<typeof vi.fn> };
      organizationMember: { create: ReturnType<typeof vi.fn> };
      organizationAuditLog: { create: ReturnType<typeof vi.fn> };
    };
    let mockPrisma: {
      $transaction: ReturnType<typeof vi.fn>;
      $queryRaw: ReturnType<typeof vi.fn>;
    };

    beforeEach(() => {
      mockTx = {
        organization: {
          create: vi.fn().mockResolvedValue({
            id: 'org-uuid-1',
            legalName: 'Acme Technologies Pvt Ltd',
            displayName: 'Acme AI',
            website: 'https://acme.com',
            logoUrl: null,
            companySize: '11-50',
            industry: 'Software & SaaS',
            status: OrganizationStatus.DRAFT,
            createdAt: new Date('2026-11-30T10:00:00.000Z'),
          }),
        },
        organizationMember: {
          create: vi.fn().mockResolvedValue({
            id: 'member-uuid-1',
            organizationId: 'org-uuid-1',
            identityUserId: companyUser.userId,
            role: OrganizationMemberRole.OWNER,
            isActive: true,
          }),
        },
        organizationAuditLog: {
          create: vi.fn().mockResolvedValue({
            id: 'audit-uuid-1',
            organizationId: 'org-uuid-1',
            actorId: companyUser.userId,
            action: 'ORGANIZATION_CREATED',
          }),
        },
      };

      mockPrisma = {
        $transaction: vi.fn(async (callback: (tx: typeof mockTx) => Promise<unknown>) =>
          callback(mockTx),
        ),
        $queryRaw: vi.fn(),
      };

      service = new OrganizationService(mockPrisma as never, {
        fileExists: vi.fn().mockResolvedValue(true),
      } as never);
    });

    it('should create organization with DRAFT status, OWNER membership, and audit log in a single transaction', async () => {
      const dto: CreateOrganizationDto = {
        legalName: 'Acme Technologies Pvt Ltd',
        displayName: 'Acme AI',
        website: 'https://acme.com',
        companySize: '11-50',
        industry: 'Software & SaaS',
      };

      const result = await service.createOrganization(companyUser, dto);

      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      expect(mockTx.organization.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          legalName: 'Acme Technologies Pvt Ltd',
          displayName: 'Acme AI',
          website: 'https://acme.com',
          status: OrganizationStatus.DRAFT,
        }),
      });
      expect(mockTx.organizationMember.create).toHaveBeenCalledWith({
        data: {
          organizationId: 'org-uuid-1',
          identityUserId: companyUser.userId,
          role: OrganizationMemberRole.OWNER,
          isActive: true,
        },
      });
      expect(mockTx.organizationAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          organizationId: 'org-uuid-1',
          actorId: companyUser.userId,
          action: 'ORGANIZATION_CREATED',
          entityType: 'Organization',
          entityId: 'org-uuid-1',
        }),
      });
      expect(result).toEqual({
        id: 'org-uuid-1',
        legalName: 'Acme Technologies Pvt Ltd',
        displayName: 'Acme AI',
        website: 'https://acme.com',
        logoUrl: null,
        companySize: '11-50',
        industry: 'Software & SaaS',
        status: OrganizationStatus.DRAFT,
        createdAt: new Date('2026-11-30T10:00:00.000Z'),
      });
    });

    it('should reject non-COMPANY account types', async () => {
      const candidateUser: AuthenticatedUser = {
        userId: 'user-cand-1',
        email: 'candidate@example.com',
        accountType: 'CANDIDATE',
        sessionId: 'session-2',
      };

      await expect(
        service.createOrganization(candidateUser, { legalName: 'Test Org' }),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('should reject a COMPANY user with a missing userId', async () => {
      const userWithoutId = {
        userId: '',
        email: 'founder@acme.com',
        accountType: 'COMPANY',
        sessionId: 'session-3',
      } as AuthenticatedUser;

      await expect(
        service.createOrganization(userWithoutId, { legalName: 'Test Org' }),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('should propagate error and roll back transaction if membership creation fails', async () => {
      mockTx.organizationMember.create.mockRejectedValueOnce(
        new Error('Membership insert failed'),
      );

      await expect(
        service.createOrganization(companyUser, { legalName: 'Acme Corp' }),
      ).rejects.toThrow('Membership insert failed');

      expect(mockTx.organization.create).toHaveBeenCalledTimes(1);
      expect(mockTx.organizationAuditLog.create).not.toHaveBeenCalled();
    });

    it('should propagate error and roll back transaction if audit-log creation fails', async () => {
      mockTx.organizationAuditLog.create.mockRejectedValueOnce(
        new Error('Audit log insert failed'),
      );

      await expect(
        service.createOrganization(companyUser, { legalName: 'Acme Corp' }),
      ).rejects.toThrow('Audit log insert failed');

      expect(mockTx.organization.create).toHaveBeenCalledTimes(1);
      expect(mockTx.organizationMember.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('OrganizationController & Guards', () => {
    it('should delegate createOrganization to OrganizationService', async () => {
      const mockService = {
        createOrganization: vi.fn().mockResolvedValue({
          id: 'org-1',
          legalName: 'Acme',
          status: OrganizationStatus.DRAFT,
        }),
      };
      const controller = new OrganizationController(mockService as never);
      const dto: CreateOrganizationDto = { legalName: 'Acme' };

      const result = await controller.createOrganization(companyUser, dto);
      expect(mockService.createOrganization).toHaveBeenCalledWith(companyUser, dto);
      expect(result.status).toBe(OrganizationStatus.DRAFT);
    });

    it('should reject missing or invalid JWT via JwtAuthGuard', () => {
      const guard = new JwtAuthGuard();
      expect(() => guard.handleRequest(null, false, { name: 'JsonWebTokenError' })).toThrow(
        UnauthorizedException,
      );
      expect(() => guard.handleRequest(null, false, undefined)).toThrow(
        UnauthorizedException,
      );
    });

    it('should reject non-COMPANY account via CompanyUserGuard', () => {
      const guard = new CompanyUserGuard();
      const context = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: {
              userId: 'cand-1',
              email: 'cand@test.com',
              accountType: 'CANDIDATE',
              sessionId: 's-1',
            },
          }),
        }),
      } as never;

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });
  });

  describe('CreateOrganizationDto ValidationPipe', () => {
    const validationPipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    it('should reject missing legalName', async () => {
      await expect(
        validationPipe.transform(
          {},
          { type: 'body', metatype: CreateOrganizationDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject whitespace-only legalName', async () => {
      await expect(
        validationPipe.transform(
          { legalName: '   ' },
          { type: 'body', metatype: CreateOrganizationDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject whitespace-only displayName', async () => {
      await expect(
        validationPipe.transform(
          { legalName: 'Acme Corp', displayName: '   ' },
          { type: 'body', metatype: CreateOrganizationDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject invalid FTP website URL', async () => {
      await expect(
        validationPipe.transform(
          { legalName: 'Acme Corp', website: 'ftp://acme.com' },
          { type: 'body', metatype: CreateOrganizationDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should accept valid minimal body with legalName only', async () => {
      const result = await validationPipe.transform(
        { legalName: 'Acme Corp' },
        { type: 'body', metatype: CreateOrganizationDto },
      );
      expect(result).toBeInstanceOf(CreateOrganizationDto);
      expect(result.legalName).toBe('Acme Corp');
    });

    it('should accept valid HTTP website', async () => {
      const result = await validationPipe.transform(
        { legalName: 'Acme Corp', website: 'http://acme.com' },
        { type: 'body', metatype: CreateOrganizationDto },
      );
      expect(result.website).toBe('http://acme.com');
    });

    it('should accept valid HTTPS website', async () => {
      const result = await validationPipe.transform(
        { legalName: 'Acme Corp', website: 'https://acme.com' },
        { type: 'body', metatype: CreateOrganizationDto },
      );
      expect(result.website).toBe('https://acme.com');
    });

    it('should reject unexpected request properties (e.g. identityUserId, status, logoUrl)', async () => {
      await expect(
        validationPipe.transform(
          {
            legalName: 'Acme Corp',
            identityUserId: 'spoofed-user-id',
            status: 'APPROVED',
            logoUrl: 'https://acme.com/logo.png',
          },
          { type: 'body', metatype: CreateOrganizationDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Phase 4: Organization Profile & Legal Details', () => {
    let service: OrganizationService;
    let mockTx: {
      organization: {
        findUnique: ReturnType<typeof vi.fn>;
        update: ReturnType<typeof vi.fn>;
      };
      organizationLegalDetail: {
        findUnique: ReturnType<typeof vi.fn>;
        upsert: ReturnType<typeof vi.fn>;
      };
      organizationAuditLog: { create: ReturnType<typeof vi.fn> };
    };
    let mockPrisma: {
      $transaction: ReturnType<typeof vi.fn>;
    };

    beforeEach(() => {
      mockTx = {
        organization: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'org-uuid-1',
            legalName: 'Acme Corp',
            displayName: 'Acme',
            website: 'https://acme.com',
            logoUrl: null,
            companySize: '11-50',
            industry: 'Tech',
            status: OrganizationStatus.DRAFT,
          }),
          update: vi.fn().mockResolvedValue({
            id: 'org-uuid-1',
            legalName: 'Acme Technologies Pvt Ltd',
            displayName: 'Acme AI',
            website: 'https://acme.ai',
            logoUrl: 'orgs/org-uuid-1/logo.png',
            companySize: '51-200',
            industry: 'AI & SaaS',
            status: OrganizationStatus.DRAFT,
            updatedAt: new Date('2026-11-30T12:00:00.000Z'),
          }),
        },
        organizationLegalDetail: {
          findUnique: vi.fn().mockResolvedValue(null),
          upsert: vi.fn().mockResolvedValue({
            id: 'legal-uuid-1',
            organizationId: 'org-uuid-1',
            countryCode: 'IN',
            entityType: OrganizationEntityType.PRIVATE_LIMITED,
            registrationNumber: 'U72900KA2020PTC123456',
            taxIdentifier: 'AAACA1234A',
            city: 'Bengaluru',
            stateProvince: 'Karnataka',
            postalCode: '560001',
          }),
        },
        organizationAuditLog: {
          create: vi.fn().mockResolvedValue({ id: 'audit-uuid-2' }),
        },
      };

      mockPrisma = {
        $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) =>
          cb(mockTx),
        ),
      };

      service = new OrganizationService(mockPrisma as never, {
        fileExists: vi.fn().mockResolvedValue(true),
      } as never);
    });

    it('should update organization profile, preserve status, and create audit log', async () => {
      const dto: UpdateOrganizationProfileDto = {
        legalName: 'Acme Technologies Pvt Ltd',
        displayName: 'Acme AI',
        website: 'https://acme.ai',
        logoUrl: 'orgs/org-uuid-1/logo.png',
        companySize: '51-200',
        industry: 'AI & SaaS',
      };

      const result = await service.updateProfile(
        'org-uuid-1',
        companyUser.userId,
        dto,
      );

      expect(mockTx.organization.update).toHaveBeenCalledWith({
        where: { id: 'org-uuid-1' },
        data: expect.objectContaining({
          legalName: 'Acme Technologies Pvt Ltd',
          logoUrl: 'orgs/org-uuid-1/logo.png',
        }),
      });
      expect(mockTx.organizationAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          organizationId: 'org-uuid-1',
          actorId: companyUser.userId,
          action: 'ORGANIZATION_PROFILE_UPDATED',
        }),
      });
      expect(result.status).toBe(OrganizationStatus.DRAFT);
    });

    it('should upsert legal details and create audit log', async () => {
      const dto: UpdateLegalDetailsDto = {
        countryCode: 'IN',
        entityType: OrganizationEntityType.PRIVATE_LIMITED,
        registrationNumber: 'U72900KA2020PTC123456',
        taxIdentifier: 'AAACA1234A',
        incorporationDate: '2020-05-15',
        city: 'Bengaluru',
        stateProvince: 'Karnataka',
        postalCode: '560001',
      };

      const result = await service.updateLegalDetails(
        'org-uuid-1',
        companyUser.userId,
        dto,
      );

      expect(mockTx.organizationLegalDetail.upsert).toHaveBeenCalledTimes(1);
      expect(mockTx.organizationAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          organizationId: 'org-uuid-1',
          actorId: companyUser.userId,
          action: 'ORGANIZATION_LEGAL_DETAILS_UPDATED',
        }),
      });
      expect(result.countryCode).toBe('IN');
    });

    it('should reject future incorporationDate with BadRequestException', async () => {
      const futureDate = new Date(Date.now() + 86400000 * 30)
        .toISOString()
        .slice(0, 10);

      await expect(
        service.updateLegalDetails('org-uuid-1', companyUser.userId, {
          countryCode: 'IN',
          entityType: OrganizationEntityType.PRIVATE_LIMITED,
          incorporationDate: futureDate,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('should reject unexpected properties (status, organizationId) in UpdateOrganizationProfileDto', async () => {
      const pipe = new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });

      await expect(
        pipe.transform(
          { legalName: 'Acme', status: 'APPROVED', organizationId: 'org-2' },
          { type: 'body', metatype: UpdateOrganizationProfileDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject invalid countryCode or entityType in UpdateLegalDetailsDto', async () => {
      const pipe = new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });

      await expect(
        pipe.transform(
          { countryCode: 'INDIA', entityType: 'INVALID_TYPE' },
          { type: 'body', metatype: UpdateLegalDetailsDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should delegate updateProfile and updateLegalDetails in OrganizationController', async () => {
      const mockService = {
        getMyOrganization: vi.fn().mockResolvedValue({ id: 'org-1', status: 'DRAFT' }),
        updateProfile: vi.fn().mockResolvedValue({ id: 'org-1', status: 'DRAFT' }),
        updateLegalDetails: vi.fn().mockResolvedValue({ id: 'legal-1', countryCode: 'IN' }),
      };
      const controller = new OrganizationController(mockService as never);
      const req = {
        organizationId: 'org-1',
        organizationMember: {
          role: OrganizationMemberRole.OWNER,
          isActive: true,
        },
      } as never;

      const meRes = await controller.getMyOrganization(req);
      expect(mockService.getMyOrganization).toHaveBeenCalledWith('org-1');
      expect(meRes.id).toBe('org-1');
      expect(meRes.membership).toEqual({
        role: OrganizationMemberRole.OWNER,
        isActive: true,
      });

      const profileRes = await controller.updateProfile(req, companyUser, {
        legalName: 'Acme',
      });
      expect(mockService.updateProfile).toHaveBeenCalledWith(
        'org-1',
        companyUser.userId,
        { legalName: 'Acme' },
      );
      expect(profileRes.status).toBe('DRAFT');

      const legalRes = await controller.updateLegalDetails(req, companyUser, {
        countryCode: 'IN',
        entityType: OrganizationEntityType.PRIVATE_LIMITED,
      });
      expect(mockService.updateLegalDetails).toHaveBeenCalledWith(
        'org-1',
        companyUser.userId,
        {
          countryCode: 'IN',
          entityType: OrganizationEntityType.PRIVATE_LIMITED,
        },
      );
      expect(legalRes.countryCode).toBe('IN');
    });
  });

  describe('Phase 6: Organization Submission for Verification', () => {
    let service: OrganizationService;
    let mockStorage: { fileExists: ReturnType<typeof vi.fn> };
    let mockTx: {
      organization: { update: ReturnType<typeof vi.fn> };
      organizationAuditLog: { create: ReturnType<typeof vi.fn> };
    };
    let mockPrisma: {
      organization: { findUnique: ReturnType<typeof vi.fn> };
      $transaction: ReturnType<typeof vi.fn>;
    };

    const completeOrg = {
      id: 'org-uuid-1',
      legalName: 'Acme Corp',
      status: OrganizationStatus.DRAFT,
      legalDetails: {
        countryCode: 'IN',
        entityType: OrganizationEntityType.PRIVATE_LIMITED,
      },
      documents: [
        {
          id: 'doc-1',
          organizationId: 'org-uuid-1',
          documentType: 'BUSINESS_REGISTRATION_CERTIFICATE',
          storageKey: 'orgs/org-1/reg.pdf',
        },
        {
          id: 'doc-2',
          organizationId: 'org-uuid-1',
          documentType: 'COMPANY_ADDRESS_PROOF',
          storageKey: 'orgs/org-1/addr.pdf',
        },
      ],
    };

    beforeEach(() => {
      mockStorage = {
        fileExists: vi.fn().mockResolvedValue(true),
      };
      mockTx = {
        organization: {
          update: vi.fn().mockResolvedValue({
            id: 'org-uuid-1',
            status: OrganizationStatus.PENDING_REVIEW,
            updatedAt: new Date('2026-11-30T13:00:00.000Z'),
          }),
        },
        organizationAuditLog: {
          create: vi.fn().mockResolvedValue({ id: 'audit-submit-1' }),
        },
      };
      mockPrisma = {
        organization: {
          findUnique: vi.fn().mockResolvedValue(completeOrg),
        },
        $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) =>
          cb(mockTx),
        ),
      };
      service = new OrganizationService(mockPrisma as never, mockStorage as never);
    });

    it('should submit complete DRAFT organization to PENDING_REVIEW and write audit log', async () => {
      const result = await service.submitForReview('org-uuid-1', companyUser.userId);

      expect(mockStorage.fileExists).toHaveBeenCalledTimes(2);
      expect(mockTx.organization.update).toHaveBeenCalledWith({
        where: { id: 'org-uuid-1' },
        data: { status: OrganizationStatus.PENDING_REVIEW },
      });
      expect(mockTx.organizationAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'ORGANIZATION_SUBMITTED_FOR_REVIEW',
          oldValues: { status: OrganizationStatus.DRAFT },
          newValues: { status: OrganizationStatus.PENDING_REVIEW },
        }),
      });
      expect(result.status).toBe(OrganizationStatus.PENDING_REVIEW);
    });

    it('should reject duplicate submission when status is already PENDING_REVIEW', async () => {
      mockPrisma.organization.findUnique.mockResolvedValueOnce({
        ...completeOrg,
        status: OrganizationStatus.PENDING_REVIEW,
      });

      await expect(
        service.submitForReview('org-uuid-1', companyUser.userId),
      ).rejects.toThrow(ConflictException);
    });

    it('should reject submission when legalName is missing', async () => {
      mockPrisma.organization.findUnique.mockResolvedValueOnce({
        ...completeOrg,
        legalName: '   ',
      });

      await expect(
        service.submitForReview('org-uuid-1', companyUser.userId),
      ).rejects.toThrow(UnprocessableEntityException);
    });

    it('should reject submission when legalDetails are missing', async () => {
      mockPrisma.organization.findUnique.mockResolvedValueOnce({
        ...completeOrg,
        legalDetails: null,
      });

      await expect(
        service.submitForReview('org-uuid-1', companyUser.userId),
      ).rejects.toThrow(UnprocessableEntityException);
    });

    it('should reject submission when required documents are missing', async () => {
      mockPrisma.organization.findUnique.mockResolvedValueOnce({
        ...completeOrg,
        documents: [completeOrg.documents[0]],
      });

      await expect(
        service.submitForReview('org-uuid-1', companyUser.userId),
      ).rejects.toThrow(UnprocessableEntityException);
    });

    it('should reject submission when required file is missing in private storage', async () => {
      mockStorage.fileExists.mockResolvedValueOnce(false);

      await expect(
        service.submitForReview('org-uuid-1', companyUser.userId),
      ).rejects.toThrow(UnprocessableEntityException);
    });

    it('should propagate error if submission transaction fails', async () => {
      mockTx.organizationAuditLog.create.mockRejectedValueOnce(
        new Error('Audit write failed'),
      );

      await expect(
        service.submitForReview('org-uuid-1', companyUser.userId),
      ).rejects.toThrow('Audit write failed');
    });
  });
});
