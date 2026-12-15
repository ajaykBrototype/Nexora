import {
  BadGatewayException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export interface OrganizationMeResponse {
  id: string;
  membership?: {
    role?: string;
    isActive?: boolean;
  };
}

@Injectable()
export class OrganizationClientService {
  private readonly baseUrl: string;

  constructor(private readonly config: ConfigService) {
    this.baseUrl = (
      this.config.get<string>("ORGANIZATION_SERVICE_URL") ??
      "http://localhost:3002"
    ).replace(/\/+$/, "");
  }

  async getMyOrganization(
    accessToken: string,
  ): Promise<OrganizationMeResponse> {
    if (!accessToken.trim()) {
      throw new UnauthorizedException(
        "Organization authentication could not be verified",
      );
    }

    let response: Response;

    try {
      response = await fetch(`${this.baseUrl}/api/v1/organizations/me`, {
        headers: {
          Authorization: accessToken.startsWith("Bearer ")
            ? accessToken
            : `Bearer ${accessToken}`,
          Accept: "application/json",
        },
      });
    } catch {
      throw new ServiceUnavailableException(
        "Organization Service is currently unavailable",
      );
    }

    if (response.status === 401) {
      throw new UnauthorizedException(
        "Organization authentication could not be verified",
      );
    }

    if (response.status === 403) {
      throw new ForbiddenException(
        "Recruiter does not belong to an active organization",
      );
    }

    if (response.status === 404) {
      throw new NotFoundException(
        "Organization membership was not found for this recruiter",
      );
    }

    if (!response.ok) {
      throw new BadGatewayException(
        "Unable to retrieve organization details",
      );
    }

    let data: OrganizationMeResponse;
    try {
      data = (await response.json()) as OrganizationMeResponse;
    } catch {
      throw new BadGatewayException(
        "Organization Service returned an invalid response",
      );
    }

    if (!data?.id) {
      throw new NotFoundException(
        "Organization membership was not found for this recruiter",
      );
    }

    return data;
  }

  async validateMembers(
    organizationId: string,
    userIds: string[],
  ): Promise<{ validUserIds: string[]; invalidUserIds: string[] }> {
    const secret = this.config.get<string>("INTERNAL_SERVICE_SECRET")?.trim();
    if (!secret) {
      throw new ServiceUnavailableException(
        "Internal service authentication is not configured",
      );
    }

    let response: Response;
    try {
      response = await fetch(
        `${this.baseUrl}/api/v1/internal/organizations/${organizationId}/members/validate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "x-internal-service-secret": secret,
          },
          body: JSON.stringify({ userIds }),
          signal: AbortSignal.timeout(5000),
        },
      );
    } catch {
      throw new ServiceUnavailableException(
        "Organization Service is currently unavailable",
      );
    }

    if (!response.ok) {
      throw new BadGatewayException(
        "Unable to validate interviewer organization membership",
      );
    }

    return (await response.json()) as {
      validUserIds: string[];
      invalidUserIds: string[];
    };
  }
}
