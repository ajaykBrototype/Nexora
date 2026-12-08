import { Body, Controller, Get, Patch, Put, UseGuards } from "@nestjs/common";

import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { CandidateRoleGuard } from "../auth/guards/candidate-role.guard.js";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";

import { PreferencesService } from "./preferences.service.js";
import { UpsertPreferencesDto } from "./dto/upsert-preferences.dto.js";
import { UpdatePreferencesDto } from "./dto/update-preferences.dto.js";

@Controller("candidates/preferences")
@UseGuards(JwtAuthGuard, CandidateRoleGuard)
export class PreferencesController {
  constructor(private readonly preferencesService: PreferencesService) {}

  @Get()
  getPreferences(@CurrentUser() user: AuthenticatedUser) {
    return this.preferencesService.getPreferences(user);
  }

  @Put()
  upsertPreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpsertPreferencesDto,
  ) {
    return this.preferencesService.upsertPreferences(user, dto);
  }

  @Patch()
  updatePreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdatePreferencesDto,
  ) {
    return this.preferencesService.updatePreferences(user, dto);
  }
}
