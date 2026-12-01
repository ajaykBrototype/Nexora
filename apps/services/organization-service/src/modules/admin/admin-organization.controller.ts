import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Res,
  ParseUUIDPipe,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { SuperAdminGuard } from '../../common/guards/super-admin.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';
import { AdminOrganizationService } from './admin-organization.service.js';
import { AdminListOrganizationsDto } from './dto/admin-list-organizations.dto.js';
import {
  AdminRejectOrganizationDto,
  AdminRequestResubmissionDto,
} from './dto/admin-review-actions.dto.js';
import { STORAGE_SERVICE, type IStorageService } from '../documents/storage/storage.interface.js';
import { Inject } from '@nestjs/common';

@Controller('admin/organizations')
@UseGuards(JwtAuthGuard, SuperAdminGuard)
export class AdminOrganizationController {
  constructor(
    private readonly adminService: AdminOrganizationService,
    @Inject(STORAGE_SERVICE)
    private readonly storageService: IStorageService,
  ) {}

  @Get('stats')
  async getDashboardStats() {
    return this.adminService.getDashboardStats();
  }

  @Get()
  async listOrganizations(@Query() query: AdminListOrganizationsDto) {
    return this.adminService.listOrganizations(query);
  }

  @Get(':id')
  async getOrganizationDetails(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.getOrganizationDetails(id);
  }

  @Get(':id/documents/:documentId')
  async streamDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Res() res: Response,
  ) {
    const { document, storageKey } = await this.adminService.getDocumentForAdmin(
      id,
      documentId,
    );

    const stream = await this.storageService.getFileStream(storageKey);

    // Sanitize filename for Content-Disposition header
    const safeFilename = encodeURIComponent(document.originalName);

    res.setHeader('Content-Type', document.mimeType);
    res.setHeader('Content-Length', document.fileSize.toString());
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${safeFilename}"; filename*=UTF-8''${safeFilename}`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');

    stream.pipe(res);
  }

  @Post(':id/start-review')
  @HttpCode(HttpStatus.OK)
  async startReview(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.adminService.startReview(id, admin.userId);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  async approveOrganization(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.adminService.approveOrganization(id, admin.userId);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  async rejectOrganization(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: AdminRejectOrganizationDto,
  ) {
    return this.adminService.rejectOrganization(id, admin.userId, dto);
  }

  @Post(':id/request-resubmission')
  @HttpCode(HttpStatus.OK)
  async requestResubmission(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: AdminRequestResubmissionDto,
  ) {
    return this.adminService.requestResubmission(id, admin.userId, dto);
  }
}
