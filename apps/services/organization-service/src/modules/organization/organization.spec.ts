import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { OrganizationService } from './organization.service.js';
import { OrganizationController } from './organization.controller.js';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';
import { CompanyUserGuard } from '../../common/guards/company-user.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import {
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

      service = new OrganizationService(mockPrisma as never);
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
});
