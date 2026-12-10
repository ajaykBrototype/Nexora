import { Module } from "@nestjs/common";
import { InternalServiceGuard } from "../auth/guards/internal-service.guard.js";
import { InternalCandidatesController } from "./internal-candidates.controller.js";
import { InternalCandidatesService } from "./internal-candidates.service.js";

@Module({
  controllers: [InternalCandidatesController],
  providers: [InternalCandidatesService, InternalServiceGuard],
})
export class InternalModule {}
