import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from "@nestjs/common";
import { InternalServiceGuard } from "../auth/guards/internal-service.guard.js";
import { BatchCandidateProfilesDto } from "./dto/batch-candidate-profiles.dto.js";
import { InternalCandidatesService } from "./internal-candidates.service.js";

@Controller("internal/candidates")
@UseGuards(InternalServiceGuard)
export class InternalCandidatesController {
  constructor(
    private readonly internalCandidatesService: InternalCandidatesService,
  ) {}

  @Post("profiles/batch")
  @HttpCode(HttpStatus.OK)
  getProfilesBatch(@Body() dto: BatchCandidateProfilesDto) {
    return this.internalCandidatesService.getProfilesBatch(
      dto.candidateProfileIds,
    );
  }
}
