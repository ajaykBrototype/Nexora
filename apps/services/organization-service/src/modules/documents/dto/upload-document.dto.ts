import { IsEnum } from 'class-validator';
import { OrganizationDocumentType } from '../../../generated/prisma/enums.js';

export class UploadDocumentDto {
  @IsEnum(OrganizationDocumentType, {
    message: 'Invalid organization document type',
  })
  documentType!: OrganizationDocumentType;
}
