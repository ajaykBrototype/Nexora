import { apiClient } from '@/services/api/axios';

export type ApplicationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'SHORTLISTED'
  | 'INTERVIEW'
  | 'OFFERED'
  | 'REJECTED'
  | 'WITHDRAWN';

export interface ApplicationAnswerPayload {
  questionId: string;
  answerText?: string;
  selectedOptionIds?: string[];
}

export interface ApplicationAnswerResponse {
  id: string;
  applicationId: string;
  questionId: string;
  answerText?: string | null;
  selectedOptionIds: string[];
}

export interface CreateApplicationDraftPayload {
  jobId: string;
  resumeId?: string;
  coverLetter?: string;
  answers?: ApplicationAnswerPayload[];
}

export interface UpdateApplicationDraftPayload {
  resumeId?: string;
  coverLetter?: string;
  answers?: ApplicationAnswerPayload[];
}

export interface ApplicationDraftResponse {
  id: string;
  jobId: string;
  organizationId?: string;
  candidateProfileId: string;
  resumeId?: string | null;
  resumeFileName?: string | null;
  coverLetter?: string | null;
  status: ApplicationStatus | string;
  submittedAt?: string | null;
  withdrawnAt?: string | null;
  createdAt: string;
  updatedAt: string;
  answers?: ApplicationAnswerResponse[];
}

export const applicationsApi = {
  async getMyApplications(): Promise<ApplicationDraftResponse[]> {
    const { data } = await apiClient.get<ApplicationDraftResponse[]>(
      '/applications/me',
    );
    return data;
  },

  async getMyApplication(
    applicationId: string,
  ): Promise<ApplicationDraftResponse> {
    const { data } = await apiClient.get<ApplicationDraftResponse>(
      `/applications/me/${applicationId}`,
    );
    return data;
  },
  async createDraft(
    payload: CreateApplicationDraftPayload,
  ): Promise<ApplicationDraftResponse> {
    const { data } = await apiClient.post<ApplicationDraftResponse>(
      '/applications',
      payload,
    );
    return data;
  },

  async updateDraft(
    applicationId: string,
    payload: UpdateApplicationDraftPayload,
  ): Promise<ApplicationDraftResponse> {
    const { data } = await apiClient.patch<ApplicationDraftResponse>(
      `/applications/${applicationId}`,
      payload,
    );
    return data;
  },

  async submitApplication(
    applicationId: string,
  ): Promise<ApplicationDraftResponse> {
    const { data } = await apiClient.post<ApplicationDraftResponse>(
      `/applications/${applicationId}/submit`,
    );
    return data;
  },

  async withdrawApplication(
    applicationId: string,
    note?: string,
  ): Promise<ApplicationDraftResponse> {
    const { data } = await apiClient.post<ApplicationDraftResponse>(
      `/applications/${applicationId}/withdraw`,
      note?.trim() ? { note: note.trim() } : {},
    );
    return data;
  },
};
