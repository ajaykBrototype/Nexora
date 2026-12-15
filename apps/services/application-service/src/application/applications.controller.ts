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
import { AssignRecruiterDto } from "./dto/assign-recruiter.dto.js";
import { CreateApplicationDto } from "./dto/create-application.dto.js";
import { UpdateApplicationStatusDto } from "./dto/update-application-status.dto.js";
import { WithdrawApplicationDto } from "./dto/withdraw-application.dto.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { CandidateRoleGuard } from "../auth/guards/candidate-role.guard.js";
import { CompanyUserGuard } from "../auth/guards/company-user.guard.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";
import { UpdateApplicationDto } from "./dto/update-application.dto.js";

interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}

@Controller("applications")
@UseGuards(JwtAuthGuard)
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Post()
  @UseGuards(CandidateRoleGuard)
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
  @UseGuards(CandidateRoleGuard)
getMyApplications(@Req() request: AuthenticatedRequest) {
  return this.applicationsService.getMyApplications(
    request.user.userId,
  );
}

@Get("me/:applicationId")
@UseGuards(CandidateRoleGuard)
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
@UseGuards(CandidateRoleGuard)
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
@UseGuards(CandidateRoleGuard)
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

@Post(":applicationId/withdraw")
@UseGuards(CandidateRoleGuard)
withdrawApplication(
  @Req() request: AuthenticatedRequest,
  @Param("applicationId") applicationId: string,
  @Body() dto: WithdrawApplicationDto,
) {
  return this.applicationsService.withdrawApplication(
    request.user.userId,
    applicationId,
    dto?.note,
  );
}

@Get("job/:jobId")
@UseGuards(CompanyUserGuard)
getApplicationsForJob(
  @Req() request: AuthenticatedRequest,
  @Param("jobId") jobId: string,
) {
  return this.applicationsService.getApplicationsForJob(
    request.headers.authorization ?? "",
    jobId,
    request.user.userId,
  );
}

@Get(":applicationId/resume/download")
@UseGuards(CompanyUserGuard)
getApplicationResumeDownloadUrl(
  @Req() request: AuthenticatedRequest,
  @Param("applicationId") applicationId: string,
) {
  return this.applicationsService.getApplicationResumeDownloadUrl(
    request.headers.authorization ?? "",
    applicationId,
    request.user.userId,
  );
}

@Patch(":applicationId/status")
@UseGuards(CompanyUserGuard)
updateApplicationStatus(
  @Req() request: AuthenticatedRequest,
  @Param("applicationId") applicationId: string,
  @Body() dto: UpdateApplicationStatusDto,
) {
  return this.applicationsService.updateApplicationStatus(
    request.headers.authorization ?? "",
    request.user.userId,
    applicationId,
    dto,
  );
}

@Patch(":applicationId/assign-recruiter")
@UseGuards(CompanyUserGuard)
assignRecruiter(
  @Req() request: AuthenticatedRequest,
  @Param("applicationId") applicationId: string,
  @Body() dto: AssignRecruiterDto,
) {
  return this.applicationsService.assignRecruiter(
    request.headers.authorization ?? "",
    applicationId,
    dto.recruiterId ?? null,
  );
}

@Get(":applicationId")
@UseGuards(CompanyUserGuard)
getApplicationForRecruiter(
  @Req() request: AuthenticatedRequest,
  @Param("applicationId") applicationId: string,
) {
  return this.applicationsService.getApplicationForRecruiter(
    request.headers.authorization ?? "",
    applicationId,
    request.user.userId,
  );
}
}