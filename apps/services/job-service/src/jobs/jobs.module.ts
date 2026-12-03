
import { Module } from '@nestjs/common';
import { JobsService } from './jobs.service.js';
import { OrganizationClientService } from '../organization/organization-client.service.js';
import { JobsController } from './jobs.controller.js';

@Module({
    controllers: [JobsController],
  providers: [JobsService, OrganizationClientService],
  exports: [JobsService],
})
export class JobsModule {}
