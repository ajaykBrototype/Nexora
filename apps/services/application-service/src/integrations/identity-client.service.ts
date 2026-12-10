import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export interface InternalIdentityUserItem {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

@Injectable()
export class IdentityClientService {
  private readonly baseUrl: string;

  constructor(private readonly config: ConfigService) {
    this.baseUrl = (
      this.config.get<string>("IDENTITY_SERVICE_URL") ??
      "http://localhost:3001"
    ).replace(/\/+$/, "");
  }

  async getUsersBatch(
    userIds: string[],
  ): Promise<InternalIdentityUserItem[]> {
    const uniqueIds = Array.from(new Set(userIds));
    if (uniqueIds.length === 0) {
      return [];
    }

    const internalSecret = this.config
      .get<string>("INTERNAL_SERVICE_SECRET")
      ?.trim();
    if (!internalSecret) {
      throw new ServiceUnavailableException(
        "Internal service authentication is not configured",
      );
    }

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/api/v1/internal/users/batch`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "x-internal-service-secret": internalSecret,
        },
        body: JSON.stringify({ userIds: uniqueIds }),
      });
    } catch {
      throw new ServiceUnavailableException(
        "Identity Service is currently unavailable",
      );
    }

    if (!response.ok) {
      throw new BadGatewayException(
        "Unable to retrieve user details from Identity Service",
      );
    }

    try {
      const data = (await response.json()) as {
        users?: InternalIdentityUserItem[];
      };
      return Array.isArray(data.users) ? data.users : [];
    } catch {
      throw new BadGatewayException(
        "Identity Service returned an invalid response",
      );
    }
  }
}
