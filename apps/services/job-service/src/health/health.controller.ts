import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  checkHealth() {
    return {
      success: true,
      service: 'job-service',
      status: 'healthy',
      timestamp: new Date().toISOString(),
    };
  }
}