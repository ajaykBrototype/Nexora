
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { OrganizationService } from './organization.service.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { CompanyUserGuard } from '../../common/guards/company-user.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';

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

  @Post()
  @UseGuards(JwtAuthGuard, CompanyUserGuard)
  @HttpCode(HttpStatus.CREATED)
  async createOrganization(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateOrganizationDto,
  ) {
    return this.organizationService.createOrganization(user, dto);
  }
}
