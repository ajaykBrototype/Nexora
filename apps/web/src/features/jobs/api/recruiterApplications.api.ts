import { apiClient } from '@/services/api/axios';

export type RecruiterApplicationStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'SHORTLISTED'
  | 'INTERVIEW'
  | 'OFFERED'
  | 'REJECTED'
  | 'WITHDRAWN';

export interface RecruiterCandidateSkill {
  id: string;
  name: string;
  proficiency?: string | null;
  yearsOfExperience?: number | null;
}

export interface RecruiterCandidateExperience {
  id: string;
  company: string;
  jobTitle: string;
  employmentType?: string | null;
  location?: string | null;
  startDate: string;
  endDate?: string | null;
  isCurrent: boolean;
  description?: string | null;
}

export interface RecruiterCandidateEducation {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  grade?: string | null;
  description?: string | null;
}

export interface RecruiterCandidateCertification {
  id: string;
  name: string;
  issuingOrganization: string;
  issueDate?: string | null;
  expiryDate?: string | null;
  credentialId?: string | null;
  credentialUrl?: string | null;
}

export interface RecruiterJobApplicationItem {
  id: string;
  jobId: string;
  organizationId: string;
  candidateProfileId: string;
  identityUserId: string;
  resumeFileName?: string | null;
  assignedRecruiterId?: string | null;
  status: RecruiterApplicationStatus | string;
  submittedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  headline?: string | null;
  location?: string | null;
  professionalSummary?: string | null;
  skills: RecruiterCandidateSkill[];
  experience: RecruiterCandidateExperience[];
  education: RecruiterCandidateEducation[];
  certifications: RecruiterCandidateCertification[];
}

export interface RecruiterApplicationAnswer {
  id: string;
  applicationId: string;
  questionId: string;
  answerText?: string | null;
  selectedOptionIds: string[];
}

export interface RecruiterApplicationStatusHistoryItem {
  id: string;
  applicationId: string;
  fromStatus?: string | null;
  toStatus: string;
  fromStageId?: string | null;
  toStageId?: string | null;
  changedByUserId: string;
  note?: string | null;
  createdAt: string;
}

export interface RecruiterApplicationDetail extends RecruiterJobApplicationItem {
  resumeId?: string | null;
  coverLetter?: string | null;
  currentStageId?: string | null;
  withdrawnAt?: string | null;
  answers: RecruiterApplicationAnswer[];
  statusHistory: RecruiterApplicationStatusHistoryItem[];
}

export interface RecruiterResumeDownloadResponse {
  downloadUrl: string;
  expiresAt: string;
  fileName: string;
}

export interface UpdateApplicationStatusPayload {
  status: RecruiterApplicationStatus;
  stageId?: string;
  note?: string;
}

export interface UpdateApplicationStatusResponse {
  id: string;
  status: RecruiterApplicationStatus | string;
  currentStageId: string | null;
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

  async assignRecruiter(
    applicationId: string,
    recruiterId: string | null,
  ): Promise<{ id: string; assignedRecruiterId: string | null }> {
    const { data } = await apiClient.patch<{
      id: string;
      assignedRecruiterId: string | null;
    }>(`/applications/${applicationId}/assign-recruiter`, { recruiterId });
    return data;
  },

  async updateApplicationStatus(
    applicationId: string,
    payload: UpdateApplicationStatusPayload,
  ): Promise<UpdateApplicationStatusResponse> {
    const { data } = await apiClient.patch<UpdateApplicationStatusResponse>(
      `/applications/${applicationId}/status`,
      payload,
    );
    return data;
  },

  async getApplicationById(
    applicationId: string,
  ): Promise<RecruiterApplicationDetail> {
    const { data } = await apiClient.get<RecruiterApplicationDetail>(
      `/applications/${applicationId}`,
    );
    return data;
  },

  async getApplicationResumeDownloadUrl(
    applicationId: string,
  ): Promise<RecruiterResumeDownloadResponse> {
    const { data } = await apiClient.get<RecruiterResumeDownloadResponse>(
      `/applications/${applicationId}/resume/download`,
    );
    return data;
  },
};
