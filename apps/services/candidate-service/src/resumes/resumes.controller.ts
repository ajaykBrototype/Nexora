import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";

import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { CandidateRoleGuard } from "../auth/guards/candidate-role.guard.js";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";

import { ResumesService } from "./resumes.service.js";
import { InitiateResumeUploadDto } from "./dto/initiate-resume-upload.dto.js";

@Controller("candidates/resumes")
@UseGuards(JwtAuthGuard, CandidateRoleGuard)
export class ResumesController {
  constructor(private readonly resumesService: ResumesService) {}

  @Post("upload/initiate")
  initiateUpload(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: InitiateResumeUploadDto,
  ) {
    return this.resumesService.initiateUpload(user, dto);
  }

  @Post("upload/:sessionId/complete")
  completeUpload(
    @CurrentUser() user: AuthenticatedUser,
    @Param("sessionId", ParseUUIDPipe) sessionId: string,
  ) {
    return this.resumesService.completeUpload(user, sessionId);
  }

  @Get()
  listResumes(@CurrentUser() user: AuthenticatedUser) {
    return this.resumesService.listResumes(user);
  }

  @Get(":resumeId/download")
  getDownloadUrl(
    @CurrentUser() user: AuthenticatedUser,
    @Param("resumeId", ParseUUIDPipe) resumeId: string,
  ) {
    return this.resumesService.getDownloadUrl(user, resumeId);
  }

  @Patch(":resumeId/default")
  setDefaultResume(
    @CurrentUser() user: AuthenticatedUser,
    @Param("resumeId", ParseUUIDPipe) resumeId: string,
  ) {
    return this.resumesService.setDefaultResume(user, resumeId);
  }

  @Delete(":resumeId")
  deleteResume(
    @CurrentUser() user: AuthenticatedUser,
    @Param("resumeId", ParseUUIDPipe) resumeId: string,
  ) {
    return this.resumesService.deleteResume(user, resumeId);
  }
}
