import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  BadRequestException,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import {
  DocumentsService,
  type UploadedFilePayload,
} from './documents.service.js';
import {
  OrganizationDocumentStatus,
  OrganizationDocumentType,
} from '../../generated/prisma/enums.js';

describe('Phase 5: Organization DocumentsService', () => {
  let service: DocumentsService;
  let mockStorage: {
    saveFile: ReturnType<typeof vi.fn>;
    deleteFile: ReturnType<typeof vi.fn>;
  };
  let mockTx: {
    organizationDocument: {
      findFirst: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    organizationAuditLog: { create: ReturnType<typeof vi.fn> };
  };
  let mockPrisma: {
    $transaction: ReturnType<typeof vi.fn>;
    organization: {
      findUnique: ReturnType<typeof vi.fn>;
    };
    organizationDocument: {
      findMany: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
    };
  };

  const validPdfBuffer = Buffer.from('%PDF-1.4\n%test-pdf-content');
  const validPngBuffer = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
  ]);

  const validPdfFile: UploadedFilePayload = {
    originalname: '../../certificate.pdf',
    mimetype: 'application/pdf',
    size: validPdfBuffer.length,
    buffer: validPdfBuffer,
  };

  beforeEach(() => {
    mockStorage = {
      saveFile: vi.fn().mockResolvedValue(undefined),
      deleteFile: vi.fn().mockResolvedValue(undefined),
    };

    mockTx = {
      organizationDocument: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({
          id: 'doc-uuid-1',
          organizationId: 'org-1',
          documentType: OrganizationDocumentType.BUSINESS_REGISTRATION_CERTIFICATE,
          status: OrganizationDocumentStatus.PENDING,
          originalName: 'certificate.pdf',
          storageKey: 'organizations/org-1/documents/BUSINESS_REGISTRATION_CERTIFICATE/123.pdf',
          mimeType: 'application/pdf',
          fileSize: BigInt(validPdfBuffer.length),
          rejectionReason: null,
          createdAt: new Date('2026-11-30T10:00:00.000Z'),
          updatedAt: new Date('2026-11-30T10:00:00.000Z'),
        }),
        update: vi.fn(),
        delete: vi.fn().mockResolvedValue({ id: 'doc-uuid-1' }),
      },
      organizationAuditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-1' }),
      },
    };

    mockPrisma = {
      $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) =>
        cb(mockTx),
      ),
      organization: {
        findUnique: vi.fn().mockResolvedValue({ id: 'org-1', status: 'DRAFT' }),
      },
      organizationDocument: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue(null),
      },
    };

    service = new DocumentsService(mockPrisma as never, mockStorage as never);
  });

  it('should upload a valid PDF document, sanitize filename, write audit log, and omit storageKey', async () => {
    const result = await service.uploadDocument(
      'org-1',
      'user-1',
      OrganizationDocumentType.BUSINESS_REGISTRATION_CERTIFICATE,
      validPdfFile,
    );

    expect(mockStorage.saveFile).toHaveBeenCalledTimes(1);
    expect(mockTx.organizationDocument.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: 'org-1',
        originalName: 'certificate.pdf',
        status: OrganizationDocumentStatus.PENDING,
      }),
    });
    expect(mockTx.organizationAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'ORGANIZATION_DOCUMENT_UPLOADED',
        entityId: 'doc-uuid-1',
      }),
    });
    expect(result).not.toHaveProperty('storageKey');
    expect(result.originalName).toBe('certificate.pdf');
    expect(result.fileSize).toBe(validPdfBuffer.length);
  });

  it('should replace an existing document, delete old file, and log replacement', async () => {
    mockTx.organizationDocument.findFirst.mockResolvedValueOnce({
      id: 'doc-uuid-1',
      storageKey: 'organizations/org-1/old.pdf',
      originalName: 'old.pdf',
      mimeType: 'application/pdf',
    });
    mockTx.organizationDocument.update.mockResolvedValueOnce({
      id: 'doc-uuid-1',
      documentType: OrganizationDocumentType.BUSINESS_REGISTRATION_CERTIFICATE,
      status: OrganizationDocumentStatus.PENDING,
      originalName: 'new.png',
      storageKey: 'organizations/org-1/new.png',
      mimeType: 'image/png',
      fileSize: BigInt(validPngBuffer.length),
      rejectionReason: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await service.uploadDocument(
      'org-1',
      'user-1',
      OrganizationDocumentType.BUSINESS_REGISTRATION_CERTIFICATE,
      {
        originalname: 'new.png',
        mimetype: 'image/png',
        size: validPngBuffer.length,
        buffer: validPngBuffer,
      },
    );

    expect(mockStorage.deleteFile).toHaveBeenCalledWith('organizations/org-1/old.pdf');
    expect(mockTx.organizationAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'ORGANIZATION_DOCUMENT_REPLACED',
      }),
    });
  });

  it('should clean up newly saved file if database transaction fails', async () => {
    mockTx.organizationDocument.create.mockRejectedValueOnce(new Error('DB failure'));

    await expect(
      service.uploadDocument(
        'org-1',
        'user-1',
        OrganizationDocumentType.COMPANY_ADDRESS_PROOF,
        validPdfFile,
      ),
    ).rejects.toThrow('DB failure');

    expect(mockStorage.saveFile).toHaveBeenCalledTimes(1);
    expect(mockStorage.deleteFile).toHaveBeenCalledTimes(1);
  });

  it('should reject oversized files (> 10 MB)', async () => {
    await expect(
      service.uploadDocument(
        'org-1',
        'user-1',
        OrganizationDocumentType.COMPANY_ADDRESS_PROOF,
        {
          originalname: 'big.pdf',
          mimetype: 'application/pdf',
          size: 10 * 1024 * 1024 + 1,
          buffer: validPdfBuffer,
        },
      ),
    ).rejects.toThrow(PayloadTooLargeException);
  });

  it('should reject unsupported extension or MIME type', async () => {
    await expect(
      service.uploadDocument(
        'org-1',
        'user-1',
        OrganizationDocumentType.COMPANY_ADDRESS_PROOF,
        {
          originalname: 'script.exe',
          mimetype: 'application/x-msdownload',
          size: 100,
          buffer: Buffer.from('MZ'),
        },
      ),
    ).rejects.toThrow(UnsupportedMediaTypeException);
  });

  it('should reject spoofed MIME type when file magic bytes do not match', async () => {
    await expect(
      service.uploadDocument(
        'org-1',
        'user-1',
        OrganizationDocumentType.COMPANY_ADDRESS_PROOF,
        {
          originalname: 'fake.pdf',
          mimetype: 'application/pdf',
          size: 10,
          buffer: Buffer.from('not-a-pdf!'),
        },
      ),
    ).rejects.toThrow(UnsupportedMediaTypeException);
  });

  it('should reject empty file', async () => {
    await expect(
      service.uploadDocument(
        'org-1',
        'user-1',
        OrganizationDocumentType.COMPANY_ADDRESS_PROOF,
        {
          originalname: 'empty.pdf',
          mimetype: 'application/pdf',
          size: 0,
          buffer: Buffer.alloc(0),
        },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('should delete document, write audit log, and delete from storage', async () => {
    mockPrisma.organizationDocument.findFirst.mockResolvedValueOnce({
      id: 'doc-uuid-1',
      organizationId: 'org-1',
      documentType: OrganizationDocumentType.COMPANY_ADDRESS_PROOF,
      originalName: 'bill.pdf',
      storageKey: 'organizations/org-1/bill.pdf',
    });

    const result = await service.deleteDocument('org-1', 'doc-uuid-1', 'user-1');

    expect(mockTx.organizationDocument.delete).toHaveBeenCalledWith({
      where: { id: 'doc-uuid-1' },
    });
    expect(mockTx.organizationAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'ORGANIZATION_DOCUMENT_DELETED',
      }),
    });
    expect(mockStorage.deleteFile).toHaveBeenCalledWith('organizations/org-1/bill.pdf');
    expect(result).toEqual({ deleted: true, id: 'doc-uuid-1' });
  });

  it('should throw NotFoundException when deleting a document not belonging to organization', async () => {
    mockPrisma.organizationDocument.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.deleteDocument('org-1', 'foreign-doc-id', 'user-1'),
    ).rejects.toThrow(NotFoundException);
  });
});
