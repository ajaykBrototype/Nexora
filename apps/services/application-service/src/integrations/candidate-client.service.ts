import {
  BadGatewayException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export interface CandidateProfileResponse {
  id: string;
  identityUserId: string;
  headline?: string | null;
  location?: string | null;
  phone?: string | null;
  professionalSummary?: string | null;
}

export interface CandidateResumeResponse {
  id: string;
  profileId: string;
  uploadSessionId: string;
  fileName: string;
  storageKey: string;
  storageVersionId: string;
  mimeType: string;
  fileSize: number;
  isDefault: boolean;
  uploadedAt: string;
}

@Injectable()
export class CandidateClientService {
  private readonly baseUrl: string;

  constructor(private readonly config: ConfigService) {
    this.baseUrl = (
      this.config.get<string>("CANDIDATE_SERVICE_URL") ??
      "http://localhost:3004"
    ).replace(/\/+$/, "");
  }

  private async request<T>(
    path: string,
    accessToken: string,
  ): Promise<T> {
    let response: Response;

    try {
      response = await fetch(`${this.baseUrl}/api/v1${path}`, {
        headers: {
          Authorization: accessToken.startsWith("Bearer ")
            ? accessToken
            : `Bearer ${accessToken}`,
          Accept: "application/json",
        },
      });
    } catch {
      throw new ServiceUnavailableException(
        "Candidate Service is currently unavailable",
      );
    }

    if (response.status === 401) {
      throw new UnauthorizedException(
        "Candidate authentication could not be verified",
      );
    }

    if (response.status === 403) {
      throw new ForbiddenException("Candidate access is not permitted");
    }

    if (response.status === 404) {
      throw new NotFoundException(
        "Candidate profile or requested resource was not found",
      );
    }

    if (!response.ok) {
      throw new BadGatewayException(
        "Unable to retrieve candidate information",
      );
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new BadGatewayException(
        "Candidate Service returned an invalid response",
      );
    }
  }

  getMyProfile(accessToken: string): Promise<CandidateProfileResponse> {
    return this.request<CandidateProfileResponse>(
      "/candidates/profile/me",
      accessToken,
    );
  }

  getMyResumes(accessToken: string): Promise<CandidateResumeResponse[]> {
    return this.request<CandidateResumeResponse[]>(
      "/candidates/resumes",
      accessToken,
    );
  }
}