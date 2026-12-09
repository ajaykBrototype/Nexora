import { apiClient } from '@/services/api/axios';
import type {
  CandidatePreference,
  CandidateProfile,
  CandidateResume,
  CandidateSkill,
  Certification,
  Education,
  EmploymentType,
  Experience,
  InitiateResumeUploadResponse,
  ProficiencyLevel,
  ProfileCompletion,
  Project,
  WorkMode,
} from '../types/candidateProfile.types';

export const candidateProfileApi = {
  async getMyProfile(): Promise<CandidateProfile> {
    const { data } = await apiClient.get<CandidateProfile>('/candidates/profile/me');
    return data;
  },

  async createProfile(payload: {
    headline?: string;
    summary?: string;
    phone?: string;
    location?: string;
  }): Promise<CandidateProfile> {
    const { data } = await apiClient.post<CandidateProfile>('/candidates/profile', payload);
    return data;
  },

  async updateMyProfile(payload: {
    headline?: string;
    summary?: string;
    phone?: string;
    location?: string;
  }): Promise<CandidateProfile> {
    const { data } = await apiClient.patch<CandidateProfile>('/candidates/profile/me', payload);
    return data;
  },

  async getProfileCompletion(): Promise<ProfileCompletion> {
    const { data } = await apiClient.get<ProfileCompletion>('/candidates/profile/completion');
    return data;
  },

  async addSkill(payload: {
    name: string;
    proficiency?: ProficiencyLevel;
    yearsOfExperience?: number;
  }): Promise<CandidateSkill> {
    const { data } = await apiClient.post<CandidateSkill>('/candidates/skills', payload);
    return data;
  },

  async deleteSkill(skillId: string): Promise<void> {
    await apiClient.delete(`/candidates/skills/${skillId}`);
  },

  async addEducation(payload: {
    institution: string;
    degree: string;
    fieldOfStudy?: string;
    startDate?: string;
    endDate?: string;
    currentlyStudying?: boolean;
    grade?: string;
    description?: string;
  }): Promise<Education> {
    const { data } = await apiClient.post<Education>('/candidates/education', payload);
    return data;
  },

  async updateEducation(
    educationId: string,
    payload: {
      institution?: string;
      degree?: string;
      fieldOfStudy?: string | null;
      startDate?: string;
      endDate?: string;
      currentlyStudying?: boolean;
      grade?: string | null;
      description?: string | null;
    },
  ): Promise<Education> {
    const { data } = await apiClient.patch<Education>(
      `/candidates/education/${educationId}`,
      payload,
    );
    return data;
  },

  async deleteEducation(educationId: string): Promise<void> {
    await apiClient.delete(`/candidates/education/${educationId}`);
  },

  async addExperience(payload: {
    company: string;
    position: string;
    employmentType?: EmploymentType;
    location?: string;
    startDate: string;
    endDate?: string;
    currentlyWorking?: boolean;
    description?: string;
  }): Promise<Experience> {
    const { data } = await apiClient.post<Experience>('/candidates/experience', payload);
    return data;
  },

  async updateExperience(
    experienceId: string,
    payload: {
      company?: string;
      position?: string;
      employmentType?: EmploymentType;
      location?: string | null;
      startDate?: string;
      endDate?: string;
      currentlyWorking?: boolean;
      description?: string | null;
    },
  ): Promise<Experience> {
    const { data } = await apiClient.patch<Experience>(
      `/candidates/experience/${experienceId}`,
      payload,
    );
    return data;
  },

  async deleteExperience(experienceId: string): Promise<void> {
    await apiClient.delete(`/candidates/experience/${experienceId}`);
  },

  async addProject(payload: {
    title: string;
    description?: string;
    projectUrl?: string;
    repositoryUrl?: string;
    technologies?: string[];
    startDate?: string;
    endDate?: string;
  }): Promise<Project> {
    const { data } = await apiClient.post<Project>('/candidates/projects', payload);
    return data;
  },

  async updateProject(
    projectId: string,
    payload: {
      title?: string;
      description?: string | null;
      projectUrl?: string | null;
      repositoryUrl?: string | null;
      technologies?: string[];
      startDate?: string | null;
      endDate?: string | null;
    },
  ): Promise<Project> {
    const { data } = await apiClient.patch<Project>(`/candidates/projects/${projectId}`, payload);
    return data;
  },

  async deleteProject(projectId: string): Promise<void> {
    await apiClient.delete(`/candidates/projects/${projectId}`);
  },

  async addCertification(payload: {
    name: string;
    issuingOrganization: string;
    issueDate?: string;
    expiryDate?: string;
    credentialId?: string;
    credentialUrl?: string;
  }): Promise<Certification> {
    const { data } = await apiClient.post<Certification>('/candidates/certifications', payload);
    return data;
  },

  async updateCertification(
    certificationId: string,
    payload: {
      name?: string;
      issuingOrganization?: string;
      issueDate?: string | null;
      expiryDate?: string | null;
      credentialId?: string | null;
      credentialUrl?: string | null;
    },
  ): Promise<Certification> {
    const { data } = await apiClient.patch<Certification>(
      `/candidates/certifications/${certificationId}`,
      payload,
    );
    return data;
  },

  async deleteCertification(certificationId: string): Promise<void> {
    await apiClient.delete(`/candidates/certifications/${certificationId}`);
  },

  async upsertPreferences(payload: {
    desiredJobTitle?: string | null;
    preferredLocation?: string | null;
    workMode?: WorkMode;
    expectedSalaryMin?: number | null;
    expectedSalaryMax?: number | null;
    noticePeriodDays?: number | null;
    availableToWork?: boolean;
  }): Promise<CandidatePreference> {
    const { data } = await apiClient.put<CandidatePreference>('/candidates/preferences', payload);
    return data;
  },

  async initiateResumeUpload(payload: {
    fileName: string;
    mimeType: 'application/pdf';
    fileSize: number;
  }): Promise<InitiateResumeUploadResponse> {
    const { data } = await apiClient.post<InitiateResumeUploadResponse>(
      '/candidates/resumes/upload/initiate',
      payload,
    );
    return data;
  },

  async uploadToPresignedS3(
    uploadUrl: string,
    fields: Record<string, string>,
    file: File,
  ): Promise<void> {
    const formData = new FormData();
    Object.entries(fields).forEach(([key, value]) => {
      formData.append(key, value);
    });
    formData.append('file', file);

    let response: Response;
    try {
      response = await fetch(uploadUrl, {
        method: 'POST',
        body: formData,
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Network error';
      throw new Error(
  `S3 upload failed (${detail}). Verify S3 bucket CORS allows POST from ${window.location.origin}.`,
  { cause: err },
);
    }

    if (!response.ok) {
      throw new Error(`S3 upload failed with status ${response.status}`);
    }
  },

  async completeResumeUpload(sessionId: string): Promise<CandidateResume> {
    const { data } = await apiClient.post<CandidateResume>(
      `/candidates/resumes/upload/${sessionId}/complete`,
    );
    return data;
  },

  async getResumeDownloadUrl(
    resumeId: string,
  ): Promise<{ downloadUrl: string; expiresInSeconds: number }> {
    const { data } = await apiClient.get<{ downloadUrl: string; expiresInSeconds: number }>(
      `/candidates/resumes/${resumeId}/download`,
    );
    return data;
  },

  async setDefaultResume(resumeId: string): Promise<CandidateResume> {
    const { data } = await apiClient.patch<CandidateResume>(
      `/candidates/resumes/${resumeId}/default`,
    );
    return data;
  },

  async deleteResume(resumeId: string): Promise<void> {
    await apiClient.delete(`/candidates/resumes/${resumeId}`);
  },
};
