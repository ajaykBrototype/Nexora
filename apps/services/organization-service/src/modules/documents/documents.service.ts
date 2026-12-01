import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import * as path from 'node:path';
import { PrismaService } from '../../database/prisma.service.js';
import {
  OrganizationDocumentStatus,
  OrganizationDocumentType,
} from '../../generated/prisma/enums.js';
import {
  type IStorageService,
  STORAGE_SERVICE,
} from './storage/storage.interface.js';

export interface UploadedFilePayload {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.png', '.jpg', '.jpeg']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
]);

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE_SERVICE) private readonly storageService: IStorageService,
  ) {}

  private sanitizeFilename(originalName: string): string {
    const base = path.basename(originalName || 'document');
    return base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200) || 'document';
  }

  private validateFileContent(file: UploadedFilePayload): string {
    if (!file || !file.buffer || file.size === 0) {
      throw new BadRequestException('A non-empty file is required');
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new PayloadTooLargeException('File size exceeds the 10 MB limit');
    }

    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw new UnsupportedMediaTypeException(
        'Unsupported file extension. Allowed: PDF, PNG, JPG, JPEG',
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new UnsupportedMediaTypeException(
        'Unsupported MIME type. Allowed: application/pdf, image/png, image/jpeg',
      );
    }

    // Validate magic bytes (do not trust client MIME alone)
    const buf = file.buffer;
    const isPdf =
      buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
    const isPng =
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a;
    const isJpeg =
      buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;

    if (
      (file.mimetype === 'application/pdf' && !isPdf) ||
      (file.mimetype === 'image/png' && !isPng) ||
      (file.mimetype === 'image/jpeg' && !isJpeg)
    ) {
      throw new UnsupportedMediaTypeException(
        'File content does not match the declared file type',
      );
    }

    return ext;
  }

  private toPublicMetadata(doc: {
    id: string;
    documentType: OrganizationDocumentType;
    status: OrganizationDocumentStatus;
    originalName: string;
    mimeType: string;
    fileSize: bigint;
    rejectionReason: string | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: doc.id,
      documentType: doc.documentType,
      status: doc.status,
      originalName: doc.originalName,
      mimeType: doc.mimeType,
      fileSize: Number(doc.fileSize),
      rejectionReason: doc.rejectionReason,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  async uploadDocument(
    organizationId: string,
    actorId: string,
    documentType: OrganizationDocumentType,
    file: UploadedFilePayload,
  ) {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { status: true },
    });

    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    if (
      org.status !== 'DRAFT' &&
      org.status !== 'RESUBMISSION_REQUIRED'
    ) {
      throw new BadRequestException(
        `Cannot upload documents while organization status is ${org.status}. Uploads only allowed in DRAFT or RESUBMISSION_REQUIRED states.`,
      );
    }

    const ext = this.validateFileContent(file);
    const safeName = this.sanitizeFilename(file.originalname);
    const storageKey = `organizations/${organizationId}/documents/${documentType}/${randomUUID()}${ext}`;

    await this.storageService.saveFile(storageKey, file.buffer, file.mimetype);

    let previousStorageKey: string | null = null;

    try {
      const savedDoc = await this.prisma.$transaction(async (tx) => {
        const existing = await tx.organizationDocument.findFirst({
          where: { organizationId, documentType },
        });

        let doc;
        if (existing) {
          previousStorageKey = existing.storageKey;
          doc = await tx.organizationDocument.update({
            where: { id: existing.id },
            data: {
              originalName: safeName,
              storageKey,
              mimeType: file.mimetype,
              fileSize: BigInt(file.size),
              uploadedBy: actorId,
              status: OrganizationDocumentStatus.PENDING,
              rejectionReason: null,
            },
          });

          await tx.organizationAuditLog.create({
            data: {
              organizationId,
              actorId,
              action: 'ORGANIZATION_DOCUMENT_REPLACED',
              entityType: 'OrganizationDocument',
              entityId: doc.id,
              oldValues: {
                originalName: existing.originalName,
                mimeType: existing.mimeType,
              },
              newValues: {
                documentType,
                originalName: safeName,
                mimeType: file.mimetype,
                fileSize: file.size,
              },
            },
          });
        } else {
          doc = await tx.organizationDocument.create({
            data: {
              organizationId,
              documentType,
              status: OrganizationDocumentStatus.PENDING,
              originalName: safeName,
              storageKey,
              mimeType: file.mimetype,
              fileSize: BigInt(file.size),
              uploadedBy: actorId,
            },
          });

          await tx.organizationAuditLog.create({
            data: {
              organizationId,
              actorId,
              action: 'ORGANIZATION_DOCUMENT_UPLOADED',
              entityType: 'OrganizationDocument',
              entityId: doc.id,
              newValues: {
                documentType,
                originalName: safeName,
                mimeType: file.mimetype,
                fileSize: file.size,
              },
            },
          });
        }

        return doc;
      });

      if (previousStorageKey) {
        await this.storageService.deleteFile(previousStorageKey);
      }

      return this.toPublicMetadata(savedDoc);
    } catch (error) {
      await this.storageService.deleteFile(storageKey);
      throw error;
    }
  }

  async listDocuments(organizationId: string) {
    const docs = await this.prisma.organizationDocument.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'asc' },
    });

    return docs.map((doc) => this.toPublicMetadata(doc));
  }

  async deleteDocument(
    organizationId: string,
    documentId: string,
    actorId: string,
  ) {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { status: true },
    });

    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    if (
      org.status !== 'DRAFT' &&
      org.status !== 'RESUBMISSION_REQUIRED'
    ) {
      throw new BadRequestException(
        `Cannot delete documents while organization status is ${org.status}. Deletions only allowed in DRAFT or RESUBMISSION_REQUIRED states.`,
      );
    }

    const existing = await this.prisma.organizationDocument.findFirst({
      where: { id: documentId, organizationId },
    });

    if (!existing) {
      throw new NotFoundException('Document not found');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.organizationDocument.delete({
        where: { id: existing.id },
      });

      await tx.organizationAuditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'ORGANIZATION_DOCUMENT_DELETED',
          entityType: 'OrganizationDocument',
          entityId: existing.id,
          oldValues: {
            documentType: existing.documentType,
            originalName: existing.originalName,
          },
        },
      });
    });

    await this.storageService.deleteFile(existing.storageKey);

    return { deleted: true, id: existing.id };
  }
}
