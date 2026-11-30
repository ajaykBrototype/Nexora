import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { CompanyUserGuard } from '../../common/guards/company-user.guard.js';
import {
  OrganizationAccessGuard,
  type RequestWithOrganizationContext,
} from '../../common/guards/organization-access.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';
import { OrganizationMemberRole } from '../../generated/prisma/enums.js';
import {
  DocumentsService,
  type UploadedFilePayload,
} from './documents.service.js';
import { UploadDocumentDto } from './dto/upload-document.dto.js';

@Controller('organizations/me/documents')
@UseGuards(JwtAuthGuard, CompanyUserGuard, OrganizationAccessGuard)
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(OrganizationMemberRole.OWNER, OrganizationMemberRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  async uploadDocument(
    @Req() req: RequestWithOrganizationContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UploadDocumentDto,
    @UploadedFile() file: UploadedFilePayload,
  ) {
    return this.documentsService.uploadDocument(
      req.organizationId!,
      user.userId,
      dto.documentType,
      file,
    );
  }

  @Get()
  async listDocuments(@Req() req: RequestWithOrganizationContext) {
    return this.documentsService.listDocuments(req.organizationId!);
  }

  @Delete(':documentId')
  @UseGuards(RolesGuard)
  @Roles(OrganizationMemberRole.OWNER, OrganizationMemberRole.ADMIN)
  async deleteDocument(
    @Req() req: RequestWithOrganizationContext,
    @CurrentUser() user: AuthenticatedUser,
    @Param('documentId', ParseUUIDPipe) documentId: string,
  ) {
    return this.documentsService.deleteDocument(
      req.organizationId!,
      documentId,
      user.userId,
    );
  }
}
