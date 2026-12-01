import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { DocumentsModule } from '../documents/documents.module.js';
import { AdminOrganizationController } from './admin-organization.controller.js';
import { AdminOrganizationService } from './admin-organization.service.js';

@Module({
  imports: [DatabaseModule, AuthModule, DocumentsModule],
  controllers: [AdminOrganizationController],
  providers: [AdminOrganizationService],
  exports: [AdminOrganizationService],
})
export class AdminModule {}
