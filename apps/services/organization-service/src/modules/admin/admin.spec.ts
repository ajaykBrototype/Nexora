import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { AdminOrganizationService } from './admin-organization.service.js';
import { OrganizationStatus } from '../../generated/prisma/enums.js';

describe('AdminOrganizationService', () => {
  let service: AdminOrganizationService;
  let mockPrisma: any;
  let mockStorage: any;

  beforeEach(() => {
    mockPrisma = {
      organization: {
        findMany: vi.fn(),
        count: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      organizationDocument: {
        findFirst: vi.fn(),
        updateMany: vi.fn(),
      },
      organizationReview: {
        create: vi.fn(),
      },
      organizationAuditLog: {
        create: vi.fn(),
      },
      $transaction: vi.fn(async (cb: any) => cb(mockPrisma)),
    };

    mockStorage = {
      saveFile: vi.fn(),
      deleteFile: vi.fn(),
      fileExists: vi.fn().mockResolvedValue(true),
      getFileStream: vi.fn(),
    };

    service = new AdminOrganizationService(mockPrisma as any, mockStorage as any);
  });

  describe('listOrganizations', () => {
    it('should list organizations with pagination and default sort', async () => {
      mockPrisma.organization.count.mockResolvedValue(1);
      mockPrisma.organization.findMany.mockResolvedValue([
        {
          id: '123e4567-e89b-12d3-a456-426614174000',
          legalName: 'Acme Corp Ltd',
          displayName: 'Acme',
          website: 'https://acme.com',
          status: OrganizationStatus.PENDING_REVIEW,
          companySize: '11-50',
          industry: 'Software',
          createdAt: new Date(),
          updatedAt: new Date(),
          legalDetails: { countryCode: 'IN', entityType: 'PRIVATE_LIMITED', registrationNumber: 'CIN123' },
          members: [{ identityUserId: 'user-1', role: 'OWNER' }],
          _count: { documents: 2 },
        },
      ]);

      const result = await service.listOrganizations({ page: 1, limit: 10 });
      expect(result.data).toHaveLength(1);
      expect(result.data[0]!.legalName).toBe('Acme Corp Ltd');
      expect(result.data[0]!.documentCount).toBe(2);
      expect(result.meta.total).toBe(1);
    });

    it('should filter by status and search keyword', async () => {
      mockPrisma.organization.count.mockResolvedValue(0);
      mockPrisma.organization.findMany.mockResolvedValue([]);

      await service.listOrganizations({ status: OrganizationStatus.APPROVED, search: 'TechCorp' });

      expect(mockPrisma.organization.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: OrganizationStatus.APPROVED,
            OR: expect.arrayContaining([
              { legalName: { contains: 'TechCorp', mode: 'insensitive' } },
            ]),
          }),
        }),
      );
    });
  });

  describe('getDashboardStats', () => {
    it('should return database-derived status counts', async () => {
      mockPrisma.organization.count
        .mockResolvedValueOnce(10) // total
        .mockResolvedValueOnce(3)  // pending
        .mockResolvedValueOnce(1)  // under review
        .mockResolvedValueOnce(4)  // approved
        .mockResolvedValueOnce(1)  // rejected
        .mockResolvedValueOnce(1)  // resubmission
        .mockResolvedValueOnce(0); // draft

      const stats = await service.getDashboardStats();
      expect(stats.total).toBe(10);
      expect(stats.pendingReview).toBe(3);
      expect(stats.underReview).toBe(1);
      expect(stats.approved).toBe(4);
    });
  });

  describe('getOrganizationDetails', () => {
    it('should return full organization details without exposing storage keys', async () => {
      const orgId = '123e4567-e89b-12d3-a456-426614174000';
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: orgId,
        legalName: 'Acme Corp',
        displayName: 'Acme',
        status: OrganizationStatus.PENDING_REVIEW,
        documents: [
          {
            id: 'doc-1',
            documentType: 'BUSINESS_REGISTRATION_CERTIFICATE',
            status: 'PENDING',
            originalName: 'cert.pdf',
            mimeType: 'application/pdf',
            fileSize: 1048576n,
            uploadedBy: 'user-1',
            rejectionReason: null,
            createdAt: new Date(),
          },
        ],
        legalDetails: { countryCode: 'IN', entityType: 'LLP' },
        reviews: [],
        members: [{ id: 'm-1', identityUserId: 'u-1', role: 'OWNER' }],
      });

      const details = await service.getOrganizationDetails(orgId);
      expect(details.id).toBe(orgId);
      expect(details.documents[0]!.originalName).toBe('cert.pdf');
      // Verify storageKey is NOT present on document output
      expect((details.documents[0] as any).storageKey).toBeUndefined();
    });

    it('should throw NotFoundException if organization does not exist', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue(null);
      await expect(service.getOrganizationDetails('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('startReview', () => {
    it('should transition PENDING_REVIEW to UNDER_REVIEW and record audit log', async () => {
      const orgId = 'org-1';
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: orgId,
        status: OrganizationStatus.PENDING_REVIEW,
      });
      mockPrisma.organization.update.mockResolvedValue({
        id: orgId,
        status: OrganizationStatus.UNDER_REVIEW,
      });

      const result = await service.startReview(orgId, 'admin-1');
      expect(result.status).toBe(OrganizationStatus.UNDER_REVIEW);
      expect(mockPrisma.organizationAuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'ORGANIZATION_REVIEW_STARTED',
            actorId: 'admin-1',
          }),
        }),
      );
    });

    it('should reject invalid state transition if status is not PENDING_REVIEW', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        status: OrganizationStatus.APPROVED,
      });

      await expect(service.startReview('org-1', 'admin-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('approveOrganization', () => {
    it('should approve organization if required docs & legal details exist', async () => {
      const orgId = 'org-1';
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: orgId,
        status: OrganizationStatus.UNDER_REVIEW,
        legalDetails: { countryCode: 'IN', entityType: 'PRIVATE_LIMITED' },
        documents: [
          {
            documentType: 'BUSINESS_REGISTRATION_CERTIFICATE',
            status: 'PENDING',
            storageKey: 'orgs/org-1/biz.pdf',
          },
          {
            documentType: 'COMPANY_ADDRESS_PROOF',
            status: 'PENDING',
            storageKey: 'orgs/org-1/addr.pdf',
          },
        ],
      });

      const result = await service.approveOrganization(orgId, 'admin-1');
      expect(result.status).toBe(OrganizationStatus.APPROVED);
      expect(mockStorage.fileExists).toHaveBeenCalledTimes(2);
      expect(mockPrisma.organizationDocument.updateMany).toHaveBeenCalledWith({
        where: {
          organizationId: orgId,
          documentType: {
            in: ['BUSINESS_REGISTRATION_CERTIFICATE', 'COMPANY_ADDRESS_PROOF'],
          },
          status: 'PENDING',
        },
        data: { status: 'APPROVED' },
      });
      expect(mockPrisma.organizationReview.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            decision: 'APPROVED',
            reviewerId: 'admin-1',
          }),
        }),
      );
    });

    it('should reject approval if required documents are missing', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        status: OrganizationStatus.UNDER_REVIEW,
        legalDetails: { countryCode: 'IN', entityType: 'PRIVATE_LIMITED' },
        documents: [
          {
            documentType: 'BUSINESS_REGISTRATION_CERTIFICATE',
            status: 'PENDING',
            storageKey: 'orgs/org-1/biz.pdf',
          },
        ], // Missing address proof
      });

      await expect(service.approveOrganization('org-1', 'admin-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should reject approval if a required document has an invalid status', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        status: OrganizationStatus.UNDER_REVIEW,
        legalDetails: { countryCode: 'IN', entityType: 'PRIVATE_LIMITED' },
        documents: [
          {
            documentType: 'BUSINESS_REGISTRATION_CERTIFICATE',
            status: 'REJECTED',
            storageKey: 'orgs/org-1/biz.pdf',
          },
          {
            documentType: 'COMPANY_ADDRESS_PROOF',
            status: 'PENDING',
            storageKey: 'orgs/org-1/addr.pdf',
          },
        ],
      });

      await expect(service.approveOrganization('org-1', 'admin-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should reject approval if a required document file is missing from private storage', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        status: OrganizationStatus.UNDER_REVIEW,
        legalDetails: { countryCode: 'IN', entityType: 'PRIVATE_LIMITED' },
        documents: [
          {
            documentType: 'BUSINESS_REGISTRATION_CERTIFICATE',
            status: 'PENDING',
            storageKey: 'orgs/org-1/biz.pdf',
          },
          {
            documentType: 'COMPANY_ADDRESS_PROOF',
            status: 'PENDING',
            storageKey: 'orgs/org-1/addr.pdf',
          },
        ],
      });
      mockStorage.fileExists.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

      await expect(service.approveOrganization('org-1', 'admin-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw ConflictException on concurrent status transition', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        status: OrganizationStatus.UNDER_REVIEW,
        legalDetails: { countryCode: 'IN', entityType: 'PRIVATE_LIMITED' },
        documents: [
          {
            documentType: 'BUSINESS_REGISTRATION_CERTIFICATE',
            status: 'PENDING',
            storageKey: 'orgs/org-1/biz.pdf',
          },
          {
            documentType: 'COMPANY_ADDRESS_PROOF',
            status: 'PENDING',
            storageKey: 'orgs/org-1/addr.pdf',
          },
        ],
      });
      mockPrisma.organization.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(service.approveOrganization('org-1', 'admin-1')).rejects.toThrow(
        ConflictException,
      );
    });

    it('should propagate error and abort transaction if review creation fails', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        status: OrganizationStatus.UNDER_REVIEW,
        legalDetails: { countryCode: 'IN', entityType: 'PRIVATE_LIMITED' },
        documents: [
          {
            documentType: 'BUSINESS_REGISTRATION_CERTIFICATE',
            status: 'PENDING',
            storageKey: 'orgs/org-1/biz.pdf',
          },
          {
            documentType: 'COMPANY_ADDRESS_PROOF',
            status: 'PENDING',
            storageKey: 'orgs/org-1/addr.pdf',
          },
        ],
      });
      mockPrisma.organizationReview.create.mockRejectedValueOnce(new Error('DB failure'));

      await expect(service.approveOrganization('org-1', 'admin-1')).rejects.toThrow('DB failure');
      expect(mockPrisma.organizationAuditLog.create).not.toHaveBeenCalled();
    });

    it('should roll back approval transaction if document status update fails', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        status: OrganizationStatus.UNDER_REVIEW,
        legalDetails: { countryCode: 'IN', entityType: 'PRIVATE_LIMITED' },
        documents: [
          {
            documentType: 'BUSINESS_REGISTRATION_CERTIFICATE',
            status: 'PENDING',
            storageKey: 'orgs/org-1/biz.pdf',
          },
          {
            documentType: 'COMPANY_ADDRESS_PROOF',
            status: 'PENDING',
            storageKey: 'orgs/org-1/addr.pdf',
          },
        ],
      });
      mockPrisma.organizationDocument.updateMany.mockRejectedValueOnce(
        new Error('Document update failure'),
      );

      await expect(service.approveOrganization('org-1', 'admin-1')).rejects.toThrow(
        'Document update failure',
      );
      expect(mockPrisma.organizationAuditLog.create).not.toHaveBeenCalled();
    });
  });

  describe('rejectOrganization', () => {
    it('should reject organization and record reason in review & audit log', async () => {
      const orgId = 'org-1';
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: orgId,
        status: OrganizationStatus.UNDER_REVIEW,
      });
      mockPrisma.organization.update.mockResolvedValue({
        id: orgId,
        status: OrganizationStatus.REJECTED,
      });

      const result = await service.rejectOrganization(orgId, 'admin-1', {
        reason: 'Fraudulent address certificate',
      });

      expect(result.status).toBe(OrganizationStatus.REJECTED);
      expect(mockPrisma.organizationReview.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            decision: 'REJECTED',
            remarks: 'Fraudulent address certificate',
          }),
        }),
      );
    });
  });

  describe('requestResubmission', () => {
    it('should set status to RESUBMISSION_REQUIRED and record comments with ISO timestamp', async () => {
      const orgId = 'org-1';
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: orgId,
        status: OrganizationStatus.UNDER_REVIEW,
      });

      const result = await service.requestResubmission(orgId, 'admin-1', {
        comments: 'Please upload a clearer address utility bill.',
      });

      expect(result.status).toBe(OrganizationStatus.RESUBMISSION_REQUIRED);
      expect(mockPrisma.organizationReview.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            decision: 'RESUBMISSION_REQUIRED',
            remarks: 'Please upload a clearer address utility bill.',
          }),
        }),
      );
      expect(mockPrisma.organizationAuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'ORGANIZATION_RESUBMISSION_REQUESTED',
            metadata: expect.objectContaining({
              comments: 'Please upload a clearer address utility bill.',
              timestamp: expect.any(String),
            }),
          }),
        }),
      );
    });

    it('should throw ConflictException on concurrent resubmission transition', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        status: OrganizationStatus.PENDING_REVIEW,
      });
      mockPrisma.organization.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(
        service.requestResubmission('org-1', 'admin-1', { comments: 'Fix docs' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('getDocumentForAdmin', () => {
    it('should verify document belongs to organization and exists in storage', async () => {
      mockPrisma.organizationDocument.findFirst.mockResolvedValue({
        id: 'doc-1',
        organizationId: 'org-1',
        storageKey: 'private/doc-1.pdf',
      });
      mockStorage.fileExists.mockResolvedValue(true);

      const res = await service.getDocumentForAdmin('org-1', 'doc-1');
      expect(res.storageKey).toBe('private/doc-1.pdf');
    });

    it('should reject if document does not belong to organization (IDOR protection)', async () => {
      mockPrisma.organizationDocument.findFirst.mockResolvedValue(null);
      await expect(service.getDocumentForAdmin('org-wrong', 'doc-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
