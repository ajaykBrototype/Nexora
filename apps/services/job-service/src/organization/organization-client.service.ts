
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
      organization.membership?.role !== 'OWNER' ||
      organization.membership?.isActive !== true ||
      organization.status !== 'APPROVED'
    ) {
      throw new ForbiddenException(
        'Only an active Owner of an approved organization can create jobs',
      );
    }

    return organization;
  }
}
