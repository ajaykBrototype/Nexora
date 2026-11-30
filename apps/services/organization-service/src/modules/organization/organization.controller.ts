
import { Controller, Get } from '@nestjs/common';
import { OrganizationService } from './organization.service.js';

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
}
