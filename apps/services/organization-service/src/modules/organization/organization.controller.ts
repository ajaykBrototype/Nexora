
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { OrganizationService } from './organization.service.js';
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
import { CreateOrganizationDto } from './dto/create-organization.dto.js';
import { UpdateOrganizationProfileDto } from './dto/update-organization-profile.dto.js';
import { UpdateLegalDetailsDto } from './dto/update-legal-details.dto.js';

@Controller('organizations')
export class OrganizationController {
  constructor(
    private readonly organizationService: OrganizationService,
  ) {}

  @Get('health')
  async checkHealth() {
    const databaseConnected =
      await this.organizationService.checkDatabaseConnection();

    return {
      service: 'Organization Service',
      database: databaseConnected ? 'connected' : 'disconnected',
    };
  }

  @Get('public/:organizationId')
  async getPublicOrganizationSummary(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
  ) {
    return this.organizationService.getPublicOrganizationSummary(organizationId);
  }

  @Post()
  @UseGuards(JwtAuthGuard, CompanyUserGuard)
  @HttpCode(HttpStatus.CREATED)
  async createOrganization(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateOrganizationDto,
  ) {
    return this.organizationService.createOrganization(user, dto);
  }

 @Get('me')
@UseGuards(JwtAuthGuard, CompanyUserGuard, OrganizationAccessGuard)
async getMyOrganization(@Req() req: RequestWithOrganizationContext) {
  const organization = await this.organizationService.getMyOrganization(
    req.organizationId!,
  );

  return {
    ...organization,
    membership: {
      role: req.organizationMember!.role,
      isActive: req.organizationMember!.isActive,
    },
  };
}

  @Patch('me/profile')
  @UseGuards(JwtAuthGuard, CompanyUserGuard, OrganizationAccessGuard, RolesGuard)
  @Roles(OrganizationMemberRole.OWNER, OrganizationMemberRole.ADMIN)
  async updateProfile(
    @Req() req: RequestWithOrganizationContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateOrganizationProfileDto,
  ) {
    return this.organizationService.updateProfile(
      req.organizationId!,
      user.userId,
      dto,
    );
  }

  @Patch('me/legal-details')
  @UseGuards(JwtAuthGuard, CompanyUserGuard, OrganizationAccessGuard, RolesGuard)
  @Roles(OrganizationMemberRole.OWNER, OrganizationMemberRole.ADMIN)
  async updateLegalDetails(
    @Req() req: RequestWithOrganizationContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateLegalDetailsDto,
  ) {
    return this.organizationService.updateLegalDetails(
      req.organizationId!,
      user.userId,
      dto,
    );
  }

  @Post('me/submit')
  @UseGuards(JwtAuthGuard, CompanyUserGuard, OrganizationAccessGuard, RolesGuard)
  @Roles(OrganizationMemberRole.OWNER)
  @HttpCode(HttpStatus.OK)
  async submitForReview(
    @Req() req: RequestWithOrganizationContext,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.organizationService.submitForReview(
      req.organizationId!,
      user.userId,
    );
  }
}
