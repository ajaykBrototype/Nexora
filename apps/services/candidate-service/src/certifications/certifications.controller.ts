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

import { CertificationsService } from "./certifications.service.js";
import { CreateCertificationDto } from "./dto/create-certification.dto.js";
import { UpdateCertificationDto } from "./dto/update-certification.dto.js";

@Controller("candidates/certifications")
@UseGuards(JwtAuthGuard, CandidateRoleGuard)
export class CertificationsController {
  constructor(private readonly certificationsService: CertificationsService) {}

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCertificationDto,
  ) {
    return this.certificationsService.create(user, dto);
  }

  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.certificationsService.findAll(user);
  }

  @Get(":certificationId")
  findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param("certificationId", ParseUUIDPipe) certificationId: string,
  ) {
    return this.certificationsService.findOne(user, certificationId);
  }

  @Patch(":certificationId")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("certificationId", ParseUUIDPipe) certificationId: string,
    @Body() dto: UpdateCertificationDto,
  ) {
    return this.certificationsService.update(user, certificationId, dto);
  }

  @Delete(":certificationId")
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param("certificationId", ParseUUIDPipe) certificationId: string,
  ) {
    return this.certificationsService.remove(user, certificationId);
  }
}
