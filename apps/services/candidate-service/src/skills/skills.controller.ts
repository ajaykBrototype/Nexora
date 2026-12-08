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

import { SkillsService } from "./skills.service.js";
import { CreateCandidateSkillDto } from "./dto/create-candidate-skill.dto.js";
import { UpdateCandidateSkillDto } from "./dto/update-candidate-skill.dto.js";

@Controller("candidates/skills")
@UseGuards(JwtAuthGuard, CandidateRoleGuard)
export class SkillsController {
  constructor(private readonly skillsService: SkillsService) {}

  @Post()
  addSkill(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCandidateSkillDto) {
    return this.skillsService.addSkill(user, dto);
  }

  @Get()
  getMySkills(@CurrentUser() user: AuthenticatedUser) {
    return this.skillsService.getMySkills(user);
  }

  @Patch(":skillId")
  updateSkill(
    @CurrentUser() user: AuthenticatedUser,
    @Param("skillId", ParseUUIDPipe) skillId: string,
    @Body() dto: UpdateCandidateSkillDto,
  ) {
    return this.skillsService.updateSkill(user, skillId, dto);
  }

  @Delete(":skillId")
  deleteSkill(
    @CurrentUser() user: AuthenticatedUser,
    @Param("skillId", ParseUUIDPipe) skillId: string,
  ) {
    return this.skillsService.deleteSkill(user, skillId);
  }
}
