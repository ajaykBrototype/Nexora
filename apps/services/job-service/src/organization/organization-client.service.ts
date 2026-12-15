
import {
  BadGatewayException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

interface OrganizationAccessResponse {
  id: string;
  status: string;
  membership: {
    role: string;
    isActive: boolean;
  };
}

@Injectable()
export class OrganizationClientService {
  async getMyOrganization(
    accessToken: string,
  ): Promise<OrganizationAccessResponse> {
    const baseUrl = process.env.ORGANIZATION_SERVICE_URL;

    if (!baseUrl) {
      throw new Error('ORGANIZATION_SERVICE_URL is not configured');
    }

    let response: Response;

    try {
      response = await fetch(`${baseUrl}/api/v1/organizations/me`, {
        method: 'GET',
        headers: {
          Authorization: accessToken,
          'Content-Type': 'application/json',
        },
      });
    } catch {
      throw new BadGatewayException(
        'Unable to connect to Organization Service',
      );
    }

    if (response.status === 401) {
      throw new UnauthorizedException(
        'Organization authorization failed',
      );
    }

    if (!response.ok) {
      throw new ForbiddenException(
        'Unable to verify organization membership',
      );
    }

    const organization =
      (await response.json()) as OrganizationAccessResponse;

    if (
      !organization.id ||
      !['OWNER', 'ADMIN', 'RECRUITER'].includes(
        organization.membership?.role ?? '',
      ) ||
      organization.membership?.isActive !== true ||
      organization.status !== 'APPROVED'
    ) {
      throw new ForbiddenException(
        'Only an active member of an approved organization can access jobs',
      );
    }

    return organization;
  }

  async getAssignedJobIds(
    organizationId: string,
    recruiterId: string,
  ): Promise<string[]> {
    const baseUrl = (
      process.env.APPLICATION_SERVICE_URL ?? 'http://localhost:3005'
    ).replace(/\/+$/, '');
    const secret = process.env.INTERNAL_SERVICE_SECRET?.trim();
    if (!secret) {
      throw new BadGatewayException(
        'Internal service authentication is not configured',
      );
    }

    const res = await fetch(
      `${baseUrl}/api/v1/applications/internal/recruiter/${recruiterId}/job-ids?organizationId=${encodeURIComponent(organizationId)}`,
      {
        headers: {
          Accept: 'application/json',
          'x-internal-service-secret': secret,
        },
        signal: AbortSignal.timeout(5000),
      },
    );

    if (!res.ok) {
      throw new BadGatewayException(
        'Unable to verify recruiter job assignments',
      );
    }

    return (await res.json()) as string[];
  }
}
