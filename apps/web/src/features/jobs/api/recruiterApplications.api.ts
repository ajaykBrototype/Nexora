import { apiClient } from '@/services/api/axios';

export type RecruiterApplicationStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'SHORTLISTED'
  | 'INTERVIEW'
  | 'OFFERED'
  | 'REJECTED'
  | 'WITHDRAWN';

export interface RecruiterJobApplicationItem {
  id: string;
  jobId: string;
  organizationId: string;
  candidateProfileId: string;
  identityUserId: string;
  resumeFileName?: string | null;
  status: RecruiterApplicationStatus | string;
  submittedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export const recruiterApplicationsApi = {
  async getApplicationsForJob(
    jobId: string,
  ): Promise<RecruiterJobApplicationItem[]> {
    const { data } = await apiClient.get<RecruiterJobApplicationItem[]>(
      `/applications/job/${jobId}`,
    );
    return data;
  },
};
