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

export interface InternalCandidateProfileItem {
  candidateProfileId: string;
  headline: string | null;
  location: string | null;
  professionalSummary: string | null;
  skills: Array<{
    id: string;
    skillName: string;
    proficiencyLevel?: string | null;
    yearsOfExperience?: number | null;
  }>;
  experience: Array<{
    id: string;
    companyName: string;
    jobTitle: string;
    employmentType?: string | null;
    location?: string | null;
    startDate: string;
    endDate?: string | null;
    currentlyWorking: boolean;
    description?: string | null;
  }>;
  education: Array<{
    id: string;
    institution: string;
    degree: string;
    fieldOfStudy?: string | null;
    startDate: string;
    endDate?: string | null;
    currentlyStudying: boolean;
    grade?: string | null;
    description?: string | null;
  }>;
  certifications: Array<{
    id: string;
    name: string;
    issuingOrganization: string;
    issueDate: string;
    expirationDate?: string | null;
    credentialId?: string | null;
    credentialUrl?: string | null;
  }>;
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

  async getProfilesBatch(
    candidateProfileIds: string[],
  ): Promise<InternalCandidateProfileItem[]> {
    const uniqueIds = Array.from(new Set(candidateProfileIds));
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
      response = await fetch(
        `${this.baseUrl}/api/v1/internal/candidates/profiles/batch`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "x-internal-service-secret": internalSecret,
          },
          body: JSON.stringify({ candidateProfileIds: uniqueIds }),
        },
      );
    } catch {
      throw new ServiceUnavailableException(
        "Candidate Service is currently unavailable",
      );
    }

    if (!response.ok) {
      throw new BadGatewayException(
        "Unable to retrieve candidate profiles from Candidate Service",
      );
    }

    try {
      const data = (await response.json()) as {
        profiles?: InternalCandidateProfileItem[];
      };
      return Array.isArray(data.profiles) ? data.profiles : [];
    } catch {
      throw new BadGatewayException(
        "Candidate Service returned an invalid response",
      );
    }
  }

  async generateInternalDownloadUrl(
    storageKey: string,
    storageVersionId: string,
  ): Promise<{ downloadUrl: string; expiresAt: string }> {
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
      response = await fetch(
        `${this.baseUrl}/api/v1/internal/resumes/generate-download-url`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "x-internal-service-secret": internalSecret,
          },
          body: JSON.stringify({ storageKey, storageVersionId }),
        },
      );
    } catch {
      throw new ServiceUnavailableException(
        "Candidate Service is currently unavailable",
      );
    }

    if (!response.ok) {
      throw new BadGatewayException(
        "Unable to generate resume download URL from Candidate Service",
      );
    }

    try {
      const data = (await response.json()) as {
        downloadUrl?: string;
        expiresAt?: string;
      };
      if (!data.downloadUrl || !data.expiresAt) {
        throw new Error("Missing downloadUrl or expiresAt");
      }
      return {
        downloadUrl: data.downloadUrl,
        expiresAt: data.expiresAt,
      };
    } catch {
      throw new BadGatewayException(
        "Candidate Service returned an invalid download URL response",
      );
    }
  }
}