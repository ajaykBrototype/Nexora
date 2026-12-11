import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from "@nestjs/common";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { CandidateRoleGuard } from "../auth/guards/candidate-role.guard.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";
import { SavedJobsService } from "./saved-jobs.service.js";

@Controller("candidates/saved-jobs")
@UseGuards(JwtAuthGuard, CandidateRoleGuard)
export class SavedJobsController {
  constructor(private readonly savedJobsService: SavedJobsService) {}

  @Get()
  listSavedJobs(@CurrentUser() user: AuthenticatedUser) {
    return this.savedJobsService.listSavedJobs(user.userId);
  }

  @Post(":jobId")
  @HttpCode(HttpStatus.OK)
  saveJob(
    @CurrentUser() user: AuthenticatedUser,
    @Param("jobId", ParseUUIDPipe) jobId: string,
  ) {
    return this.savedJobsService.saveJob(user.userId, jobId);
  }

  @Delete(":jobId")
  removeSavedJob(
    @CurrentUser() user: AuthenticatedUser,
    @Param("jobId", ParseUUIDPipe) jobId: string,
  ) {
    return this.savedJobsService.removeSavedJob(user.userId, jobId);
  }
}
