
import {
  BadGatewayException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export type ScreeningQuestionType =
  | "TEXT"
  | "SINGLE_CHOICE"
  | "MULTIPLE_CHOICE"
  | "YES_NO"
  | "NUMBER";

export interface JobScreeningOption {
  id: string;
  label: string;
  sortOrder: number;
}

export interface JobScreeningQuestion {
  id: string;
  question: string;
  type: ScreeningQuestionType;
  isRequired: boolean;
  sortOrder: number;
  options: JobScreeningOption[];
}

export interface JobHiringStage {
  id: string;
  name: string;
  sortOrder: number;
  isActive?: boolean;
}

export interface JobDetails {
  id: string;
  organizationId: string;
  status: "PUBLISHED";
  allowApplications: boolean;
  applicationDeadline: string | null;
  maxApplications: number | null;
  hiringStages: JobHiringStage[];
  screeningQuestions: JobScreeningQuestion[];
}

@Injectable()
export class JobClientService {
  private readonly baseUrl: string;

  constructor(private readonly config: ConfigService) {
    this.baseUrl = (
      this.config.get<string>("JOB_SERVICE_URL") ??
      "http://localhost:3003"
    ).replace(/\/+$/, "");
  }

  async getPublicJob(jobId: string): Promise<JobDetails> {
    let response: Response;

    try {
      response = await fetch(
        `${this.baseUrl}/api/v1/jobs/public/${encodeURIComponent(jobId)}`,
      );
    } catch {
      throw new ServiceUnavailableException(
        "Job Service is currently unavailable",
      );
    }

    if (response.status === 404) {
      throw new NotFoundException(
        "Job does not exist or is no longer accepting applications",
      );
    }

    if (!response.ok) {
      throw new BadGatewayException(
        "Unable to retrieve job details from Job Service",
      );
    }

    try {
      return (await response.json()) as JobDetails;
    } catch {
      throw new BadGatewayException(
        "Job Service returned an invalid response",
      );
    }
  }
}
