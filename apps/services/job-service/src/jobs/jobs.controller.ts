
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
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
import { JobQueryDto } from './dto/job-query.dto.js';
import { PublicJobQueryDto } from './dto/public-job-query.dto.js';
import { UpdateJobDto } from './dto/update-job.dto.js';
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

  @Get('public')
  async findPublicJobs(@Query() query: PublicJobQueryDto) {
    return this.jobsService.findPublicJobs(query);
  }

  @Get('public/:jobId')
  async findPublicJobById(@Param('jobId', ParseUUIDPipe) jobId: string) {
    return this.jobsService.findPublicJobById(jobId);
  }

  @Get()
  @UseGuards(JwtAuthGuard, CompanyUserGuard)
  async findCompanyJobs(
    @Query() query: JobQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const authorization = req.headers.authorization;

    if (!authorization) {
      throw new UnauthorizedException('Authentication required');
    }

    const organization =
      await this.organizationClient.getMyOrganization(authorization);

    const allowedJobIds =
      organization.membership?.role === 'RECRUITER'
        ? await this.organizationClient.getAssignedJobIds(
            organization.id,
            req.user.userId,
          )
        : undefined;

    return this.jobsService.findCompanyJobs(
      organization.id,
      query,
      allowedJobIds,
    );
  }

  @Get(':jobId')
  @UseGuards(JwtAuthGuard, CompanyUserGuard)
  async findCompanyJobById(
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const authorization = req.headers.authorization;

    if (!authorization) {
      throw new UnauthorizedException('Authentication required');
    }

    const organization =
      await this.organizationClient.getMyOrganization(authorization);

    const allowedJobIds =
      organization.membership?.role === 'RECRUITER'
        ? await this.organizationClient.getAssignedJobIds(
            organization.id,
            req.user.userId,
          )
        : undefined;

    return this.jobsService.findCompanyJobById(
      organization.id,
      jobId,
      allowedJobIds,
    );
  }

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

  @Patch(':jobId')
  @UseGuards(JwtAuthGuard, CompanyUserGuard)
  async updateJob(
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Body() dto: UpdateJobDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const authorization = req.headers.authorization;
    if (!authorization) {
      throw new UnauthorizedException('Authentication required');
    }
    const organization =
      await this.organizationClient.getMyOrganization(authorization);
    return this.jobsService.updateJob(organization.id, jobId, dto);
  }

  @Patch(':jobId/publish')
  @UseGuards(JwtAuthGuard, CompanyUserGuard)
  async publishJob(
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const authorization = req.headers.authorization;
    if (!authorization) {
      throw new UnauthorizedException('Authentication required');
    }
    const organization =
      await this.organizationClient.getMyOrganization(authorization);
    return this.jobsService.publishJob(organization.id, jobId);
  }

  @Patch(':jobId/pause')
  @UseGuards(JwtAuthGuard, CompanyUserGuard)
  async pauseJob(
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const authorization = req.headers.authorization;
    if (!authorization) {
      throw new UnauthorizedException('Authentication required');
    }
    const organization =
      await this.organizationClient.getMyOrganization(authorization);
    return this.jobsService.pauseJob(organization.id, jobId);
  }

  @Delete(':jobId')
  @UseGuards(JwtAuthGuard, CompanyUserGuard)
  async deleteJob(
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const authorization = req.headers.authorization;
    if (!authorization) {
      throw new UnauthorizedException('Authentication required');
    }
    const organization =
      await this.organizationClient.getMyOrganization(authorization);
    return this.jobsService.deleteJob(organization.id, jobId);
  }
}
