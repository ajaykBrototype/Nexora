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
        },
      );
    } catch {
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
}
