import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export interface InternalApplicationResponse {
  id: string;
  organizationId: string;
  jobId: string;
  identityUserId: string;
  status: string;
  currentStageId: string | null;
  assignedRecruiterId: string | null;
}

const INELIGIBLE_SCHEDULING_STATUSES = new Set([
  "DRAFT",
  "REJECTED",
  "WITHDRAWN",
]);

@Injectable()
export class ApplicationClientService {
  private readonly baseUrl: string;

  constructor(private readonly config: ConfigService) {
    this.baseUrl = (
      this.config.get<string>("APPLICATION_SERVICE_URL") ??
      "http://localhost:3005"
    ).replace(/\/+$/, "");
  }

  async getInternalApplication(
    applicationId: string,
    organizationId: string,
  ): Promise<InternalApplicationResponse> {
    const secret = this.config.get<string>("INTERNAL_SERVICE_SECRET")?.trim();
    if (!secret) {
      throw new ServiceUnavailableException(
        "Internal service authentication is not configured",
      );
    }

    let response: Response;
    try {
      response = await fetch(
        `${this.baseUrl}/api/v1/applications/internal/${applicationId}?organizationId=${encodeURIComponent(organizationId)}`,
        {
          headers: {
            Accept: "application/json",
            "x-internal-service-secret": secret,
          },
          signal: AbortSignal.timeout(5000),
        },
      );
    } catch {
      throw new ServiceUnavailableException(
        "Application Service is currently unavailable",
      );
    }

    if (response.status === 404) {
      throw new NotFoundException("Application not found");
    }

    if (response.status === 401) {
      throw new UnauthorizedException(
        "Application Service internal authentication failed",
      );
    }

    if (response.status === 403) {
      throw new ForbiddenException("Access to application denied");
    }

    if (response.status >= 500) {
      throw new ServiceUnavailableException(
        "Application Service is currently unavailable",
      );
    }

    if (!response.ok) {
      throw new BadGatewayException(
        "Unable to retrieve application from Application Service",
      );
    }

    return (await response.json()) as InternalApplicationResponse;
  }

  async getAssignedApplicationIds(
    organizationId: string,
    recruiterId: string,
  ): Promise<string[]> {
    const secret = this.config.get<string>("INTERNAL_SERVICE_SECRET")?.trim();
    if (!secret) {
      throw new ServiceUnavailableException(
        "Internal service authentication is not configured",
      );
    }

    let response: Response;
    try {
      response = await fetch(
        `${this.baseUrl}/api/v1/applications/internal/recruiter/${recruiterId}/application-ids?organizationId=${encodeURIComponent(organizationId)}`,
        {
          headers: {
            Accept: "application/json",
            "x-internal-service-secret": secret,
          },
          signal: AbortSignal.timeout(5000),
        },
      );
    } catch {
      throw new ServiceUnavailableException(
        "Application Service is currently unavailable",
      );
    }

    if (response.status >= 500) {
      throw new ServiceUnavailableException(
        "Application Service is currently unavailable",
      );
    }

    if (!response.ok) {
      throw new BadGatewayException(
        "Unable to retrieve assigned applications from Application Service",
      );
    }

    return (await response.json()) as string[];
  }

  validateForScheduling(
    application: InternalApplicationResponse,
    user: { userId: string; accountType?: string },
    orgRole?: string,
  ): void {
    if (user.accountType === "CANDIDATE") {
      throw new ForbiddenException("Candidates cannot schedule interviews");
    }

    if (INELIGIBLE_SCHEDULING_STATUSES.has(application.status)) {
      throw new BadRequestException(
        `Cannot schedule interview for application with status '${application.status}'`,
      );
    }

    if (orgRole === "RECRUITER" && application.assignedRecruiterId !== user.userId) {
      throw new ForbiddenException(
        "You are not assigned to this application",
      );
    }
  }
}
