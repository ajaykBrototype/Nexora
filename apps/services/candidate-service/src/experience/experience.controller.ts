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

import { ExperienceService } from "./experience.service.js";
import { CreateExperienceDto } from "./dto/create-experience.dto.js";
import { UpdateExperienceDto } from "./dto/update-experience.dto.js";

@Controller("candidates/experience")
@UseGuards(JwtAuthGuard, CandidateRoleGuard)
export class ExperienceController {
  constructor(private readonly experienceService: ExperienceService) {}

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateExperienceDto,
  ) {
    return this.experienceService.create(user, dto);
  }

  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.experienceService.findAll(user);
  }

  @Get(":experienceId")
  findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param("experienceId", ParseUUIDPipe) experienceId: string,
  ) {
    return this.experienceService.findOne(user, experienceId);
  }

  @Patch(":experienceId")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("experienceId", ParseUUIDPipe) experienceId: string,
    @Body() dto: UpdateExperienceDto,
  ) {
    return this.experienceService.update(user, experienceId, dto);
  }

  @Delete(":experienceId")
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param("experienceId", ParseUUIDPipe) experienceId: string,
  ) {
    return this.experienceService.remove(user, experienceId);
  }
}
