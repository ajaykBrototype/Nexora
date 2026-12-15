import {
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { JobsService } from './jobs.service.js';

@Controller('jobs/internal')
export class InternalJobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Get(':jobId/stages')
  getJobStages(
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Query('organizationId') organizationId?: string,
    @Headers('x-internal-service-secret') secret?: string,
  ) {
    const expected = process.env.INTERNAL_SERVICE_SECRET?.trim();
    if (!expected || !secret || secret.trim() !== expected) {
      throw new UnauthorizedException('Invalid internal service secret');
    }
    return this.jobsService.getInternalJobStages(jobId, organizationId);
  }
}
