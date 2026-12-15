import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface SendRecruiterInviteEmailParams {
  email: string;
  name: string;
  organizationName: string;
  inviteUrl: string;
}

@Injectable()
export class TeamEmailClient {
  private readonly baseUrl: string;

  constructor(private readonly configService: ConfigService) {
    this.baseUrl = (
      this.configService.get<string>('IDENTITY_SERVICE_URL') ??
      'http://localhost:3001'
    ).replace(/\/+$/, '');
  }

  async sendRecruiterInvitationEmail(
    params: SendRecruiterInviteEmailParams,
  ): Promise<void> {
    const internalSecret = this.configService
      .get<string>('INTERNAL_SERVICE_SECRET')
      ?.trim();

    if (!internalSecret) {
      throw new ServiceUnavailableException(
        'Internal service authentication is not configured for invitation emails',
      );
    }

    let response: Response;
    try {
      response = await fetch(
        `${this.baseUrl}/api/v1/internal/users/send-recruiter-invite`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'x-internal-service-secret': internalSecret,
          },
          body: JSON.stringify(params),
          signal: AbortSignal.timeout(5000),
        },
      );
    } catch (err) {
      if (err instanceof Error && err.name === 'TimeoutError') {
        throw new ServiceUnavailableException(
          'Identity Service timed out while sending recruiter invitation email',
        );
      }
      throw new ServiceUnavailableException(
        'Identity Service is currently unavailable',
      );
    }

    if (!response.ok) {
      throw new BadGatewayException(
        'Unable to send recruiter invitation email via Identity Service',
      );
    }
  }

  async notifyAdminOfInvitationResponse(params: {
    invitedByIdentityUserId: string;
    recruiterName: string;
    recruiterEmail: string;
    organizationName: string;
    decision: 'ACCEPTED' | 'DECLINED';
  }): Promise<void> {
    const internalSecret = this.configService
      .get<string>('INTERNAL_SERVICE_SECRET')
      ?.trim();

    if (!internalSecret) {
      return;
    }

    const usersRes = await fetch(
      `${this.baseUrl}/api/v1/internal/users/batch`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-internal-service-secret': internalSecret,
        },
        body: JSON.stringify({ userIds: [params.invitedByIdentityUserId] }),
        signal: AbortSignal.timeout(5000),
      },
    );

    if (!usersRes.ok) {
      return;
    }

    const data = (await usersRes.json()) as
      | Array<{ id: string; email: string; firstName?: string }>
      | { users?: Array<{ id: string; email: string; firstName?: string }> };
    const users = Array.isArray(data) ? data : (data?.users ?? []);
    const admin = users[0];
    if (!admin?.email) {
      return;
    }

    await fetch(`${this.baseUrl}/api/v1/internal/users/send-recruiter-response`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'x-internal-service-secret': internalSecret,
      },
      body: JSON.stringify({
        adminEmail: admin.email,
        recruiterName: params.recruiterName,
        recruiterEmail: params.recruiterEmail,
        organizationName: params.organizationName,
        decision: params.decision,
      }),
      signal: AbortSignal.timeout(5000),
    });
  }

  async getUsersBatch(
    userIds: string[],
  ): Promise<
    Array<{
      id: string;
      email: string;
      firstName?: string | null;
      lastName?: string | null;
    }>
  > {
    if (userIds.length === 0) return [];
    const internalSecret = this.configService
      .get<string>('INTERNAL_SERVICE_SECRET')
      ?.trim();
    if (!internalSecret) return [];

    try {
      const res = await fetch(`${this.baseUrl}/api/v1/internal/users/batch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-internal-service-secret': internalSecret,
        },
        body: JSON.stringify({ userIds }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return [];
      const data = (await res.json()) as
        | Array<{
            id: string;
            email: string;
            firstName?: string | null;
            lastName?: string | null;
          }>
        | {
            users?: Array<{
              id: string;
              email: string;
              firstName?: string | null;
              lastName?: string | null;
            }>;
          };
      return Array.isArray(data) ? data : (data?.users ?? []);
    } catch {
      return [];
    }
  }

  async createRecruiterUser(params: {
    email: string;
    name: string;
    password: string;
  }): Promise<{ id: string; email: string }> {
    const internalSecret = this.configService
      .get<string>('INTERNAL_SERVICE_SECRET')
      ?.trim();

    if (!internalSecret) {
      throw new ServiceUnavailableException(
        'Internal service authentication is not configured',
      );
    }

    let response: Response;
    try {
      response = await fetch(
        `${this.baseUrl}/api/v1/internal/users/create-recruiter`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'x-internal-service-secret': internalSecret,
          },
          body: JSON.stringify(params),
          signal: AbortSignal.timeout(5000),
        },
      );
    } catch (err) {
      if (err instanceof Error && err.name === 'TimeoutError') {
        throw new ServiceUnavailableException(
          'Identity Service timed out while creating recruiter account',
        );
      }
      throw new ServiceUnavailableException(
        'Identity Service is currently unavailable',
      );
    }

    if (response.status === 409) {
      throw new BadGatewayException(
        'An account with this email already exists. Please sign in instead.',
      );
    }

    if (!response.ok) {
      throw new BadGatewayException(
        'Unable to create recruiter account via Identity Service',
      );
    }

    return (await response.json()) as { id: string; email: string };
  }
}
