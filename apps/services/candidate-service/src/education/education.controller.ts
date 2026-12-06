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

import { EducationService } from "./education.service.js";
import { CreateEducationDto } from "./dto/create-education.dto.js";
import { UpdateEducationDto } from "./dto/update-education.dto.js";

@Controller("candidates/education")
@UseGuards(JwtAuthGuard, CandidateRoleGuard)
export class EducationController {
  constructor(private readonly educationService: EducationService) {}

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateEducationDto,
  ) {
    return this.educationService.create(user, dto);
  }

  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.educationService.findAll(user);
  }

  @Get(":educationId")
  findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param("educationId", ParseUUIDPipe) educationId: string,
  ) {
    return this.educationService.findOne(user, educationId);
  }

  @Patch(":educationId")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("educationId", ParseUUIDPipe) educationId: string,
    @Body() dto: UpdateEducationDto,
  ) {
    return this.educationService.update(user, educationId, dto);
  }

  @Delete(":educationId")
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param("educationId", ParseUUIDPipe) educationId: string,
  ) {
    return this.educationService.remove(user, educationId);
  }
}
