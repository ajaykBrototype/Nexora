
import {
  Body,
  Controller,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';

import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { CompanyUserGuard } from '../common/guards/company-user.guard.js';
import type { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface.js';

import { JobsService } from './jobs.service.js';
import { CreateJobDto } from './dto/create-job.dto.js';
import { OrganizationClientService } from '../organization/organization-client.service.js';

interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}

@Controller('jobs')
export class JobsController {
  constructor(
    private readonly jobsService: JobsService,
    private readonly organizationClient: OrganizationClientService,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard, CompanyUserGuard)
  async create(
    @Body() dto: CreateJobDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const authorization = req.headers.authorization;

    if (!authorization) {
      throw new UnauthorizedException('Authentication required');
    }

    const organization =
      await this.organizationClient.getMyOrganization(authorization);

    return this.jobsService.create(
      dto,
      organization.id,
      req.user.userId,
    );
  }
}
