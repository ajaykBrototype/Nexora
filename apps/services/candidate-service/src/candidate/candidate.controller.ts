import { Body, Controller, Get, Patch, Param, Post, UseGuards, Delete } from "@nestjs/common";

import { CandidateService } from "./candidate.service.js";

import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { CandidateRoleGuard } from "../auth/guards/candidate-role.guard.js";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";

import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";

import { CreateCandidateProfileDto } from "./dto/create-candidate-profile.dto.js";
import { UpdateCandidateProfileDto } from "./dto/update-candidate-profile.dto.js";
import { CreateCandidateSkillDto } from "./dto/create-candidate-skill.dto.js";
import { UpdateCandidateSkillDto } from "./dto/update-candidate-skill.dto.js";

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

  @Patch("profile/me")
  updateMyProfile(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateCandidateProfileDto) {
    return this.candidateService.updateMyProfile(user, dto);
  }

  @Post("skills")
  addSkill(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCandidateSkillDto) {
    return this.candidateService.addSkill(user, dto);
  }
  @Get("skills")
  getMySkills(@CurrentUser() user: AuthenticatedUser) {
    return this.candidateService.getMySkills(user);
  }

  @Patch("skills/:skillId")
  updateSkill(
    @CurrentUser() user: AuthenticatedUser,
    @Param("skillId") skillId: string,
    @Body() dto: UpdateCandidateSkillDto,
  ) {
    return this.candidateService.updateSkill(user, skillId, dto);
  }

  @Delete("skills/:skillId")
  deleteSkill(@CurrentUser() user: AuthenticatedUser, @Param("skillId") skillId: string) {
    return this.candidateService.deleteSkill(user, skillId);
  }
}
