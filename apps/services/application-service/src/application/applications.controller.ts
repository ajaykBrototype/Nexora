import {
  Body,
  Controller,
  Post,
  Get,
  Patch,
  Param,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { ApplicationsService } from "./applications.service.js";
import { CreateApplicationDto } from "./dto/create-application.dto.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { CandidateRoleGuard } from "../auth/guards/candidate-role.guard.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";
import { UpdateApplicationDto } from "./dto/update-application.dto.js";

interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}

@Controller("applications")
@UseGuards(JwtAuthGuard, CandidateRoleGuard)
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Post()
  createDraft(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateApplicationDto,
  ) {
    const authorization = request.headers.authorization;

    return this.applicationsService.createDraft(
      request.user.userId,
      authorization ?? "",
      dto,
    );
  }

  @Get("me")
getMyApplications(@Req() request: AuthenticatedRequest) {
  return this.applicationsService.getMyApplications(
    request.user.userId,
  );
}

@Get("me/:applicationId")
getMyApplication(
  @Req() request: AuthenticatedRequest,
  @Param("applicationId") applicationId: string,
) {
  return this.applicationsService.getMyApplication(
    request.user.userId,
    applicationId,
  );
}

@Patch(":applicationId")
updateDraft(
  @Req() request: AuthenticatedRequest,
  @Param("applicationId") applicationId: string,
  @Body() dto: UpdateApplicationDto,
) {
  return this.applicationsService.updateDraft(
    request.user.userId,
    request.headers.authorization ?? "",
    applicationId,
    dto,
  );
}

@Post(":applicationId/submit")
submitApplication(
  @Req() request: AuthenticatedRequest,
  @Param("applicationId") applicationId: string,
) {
  return this.applicationsService.submitApplication(
    request.user.userId,
    request.headers.authorization ?? "",
    applicationId,
  );
}
}