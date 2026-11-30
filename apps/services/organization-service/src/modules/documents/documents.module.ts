import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { DocumentsController } from './documents.controller.js';
import { DocumentsService } from './documents.service.js';
import { LocalStorageService } from './storage/local-storage.service.js';
import { STORAGE_SERVICE } from './storage/storage.interface.js';

@Module({
  imports: [AuthModule],
  controllers: [DocumentsController],
  providers: [
    DocumentsService,
    {
      provide: STORAGE_SERVICE,
      useClass: LocalStorageService,
    },
  ],
  exports: [DocumentsService, STORAGE_SERVICE],
})
export class DocumentsModule {}
