import {
  Controller,
  Get,
  Headers,
  Param,
  Query,
  UnauthorizedException,
} from "@nestjs/common";
import { ApplicationsService } from "./applications.service.js";

@Controller("applications/internal")
export class InternalApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Get("recruiter/:recruiterId/job-ids")
  getAssignedJobIdsForRecruiter(
    @Param("recruiterId") recruiterId: string,
    @Query("organizationId") organizationId: string,
    @Headers("x-internal-service-secret") secret?: string,
  ) {
    const expected = process.env.INTERNAL_SERVICE_SECRET?.trim();
    if (!expected || !secret || secret.trim() !== expected) {
      throw new UnauthorizedException("Invalid internal service secret");
    }
    return this.applicationsService.getAssignedJobIdsForRecruiter(
      organizationId,
      recruiterId,
    );
  }

  @Get("recruiter/:recruiterId/application-ids")
  getAssignedApplicationIdsForRecruiter(
    @Param("recruiterId") recruiterId: string,
    @Query("organizationId") organizationId: string,
    @Headers("x-internal-service-secret") secret?: string,
  ) {
    const expected = process.env.INTERNAL_SERVICE_SECRET?.trim();
    if (!expected || !secret || secret.trim() !== expected) {
      throw new UnauthorizedException("Invalid internal service secret");
    }
    return this.applicationsService.getAssignedApplicationIdsForRecruiter(
      organizationId,
      recruiterId,
    );
  }

  @Get(":applicationId")
  getInternalApplication(
    @Param("applicationId") applicationId: string,
    @Query("organizationId") organizationId: string,
    @Headers("x-internal-service-secret") secret?: string,
  ) {
    const expected = process.env.INTERNAL_SERVICE_SECRET?.trim();
    if (!expected || !secret || secret.trim() !== expected) {
      throw new UnauthorizedException("Invalid internal service secret");
    }
    return this.applicationsService.getInternalApplication(
      applicationId,
      organizationId,
    );
  }
}
