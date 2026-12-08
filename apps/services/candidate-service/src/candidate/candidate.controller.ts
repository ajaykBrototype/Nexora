import { Body, Controller, Get, Patch, Post, UseGuards } from "@nestjs/common";

import { CandidateService } from "./candidate.service.js";

import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { CandidateRoleGuard } from "../auth/guards/candidate-role.guard.js";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";

import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";

import { CreateCandidateProfileDto } from "./dto/create-candidate-profile.dto.js";
import { UpdateCandidateProfileDto } from "./dto/update-candidate-profile.dto.js";

@Controller("candidates")
@UseGuards(JwtAuthGuard, CandidateRoleGuard)
export class CandidateController {
  constructor(private readonly candidateService: CandidateService) {}

  @Post("profile")
  createProfile(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCandidateProfileDto) {
    return this.candidateService.createProfile(user, dto);
  }

  @Get("profile/me")
  getMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.candidateService.getMyProfile(user);
  }

  @Get("profile/completion")
  getProfileCompletion(@CurrentUser() user: AuthenticatedUser) {
    return this.candidateService.getProfileCompletion(user);
  }

  @Patch("profile/me")
  updateMyProfile(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateCandidateProfileDto) {
    return this.candidateService.updateMyProfile(user, dto);
  }
}
