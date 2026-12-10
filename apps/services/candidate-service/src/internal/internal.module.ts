import { Module } from "@nestjs/common";
import { InternalServiceGuard } from "../auth/guards/internal-service.guard.js";
import { StorageModule } from "../storage/storage.module.js";
import { InternalCandidatesController } from "./internal-candidates.controller.js";
import { InternalCandidatesService } from "./internal-candidates.service.js";
import { InternalResumesController } from "./internal-resumes.controller.js";

@Module({
  imports: [StorageModule],
  controllers: [InternalCandidatesController, InternalResumesController],
  providers: [InternalCandidatesService, InternalServiceGuard],
})
export class InternalModule {}
