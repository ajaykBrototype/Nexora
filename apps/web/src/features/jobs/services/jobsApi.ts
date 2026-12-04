import { apiClient } from '@/services/api/axios';
import type {
  CreateJobPayload,
  JobCategory,
  JobRecord,
  ListJobsParams,
  ListJobsResponse,
} from '../types/job.types';

const JOB_API_BASE_URL =
  import.meta.env.VITE_JOB_API_BASE_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:3000/api/v1';

export const jobsApi = {
  async listPublicJobs(params: {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: string;
    employmentType?: string;
    workMode?: string;
    experienceLevel?: string;
    location?: string;
    sortBy?: 'newest' | 'oldest';
  } = {}): Promise<ListJobsResponse> {
    const cleanParams: Record<string, string | number> = {};
    if (params.page) cleanParams.page = params.page;
    if (params.limit) cleanParams.limit = params.limit;
    if (params.search?.trim()) cleanParams.search = params.search.trim();
    if (params.categoryId) cleanParams.categoryId = params.categoryId;
    if (params.employmentType) cleanParams.employmentType = params.employmentType;
    if (params.workMode) cleanParams.workMode = params.workMode;
    if (params.experienceLevel) cleanParams.experienceLevel = params.experienceLevel;
    if (params.location?.trim()) cleanParams.location = params.location.trim();
    if (params.sortBy) cleanParams.sortBy = params.sortBy;

    const { data } = await apiClient.get<ListJobsResponse>('/jobs/public', {
      baseURL: JOB_API_BASE_URL,
      params: cleanParams,
    });
    return data;
  },

  async getPublicJobById(jobId: string): Promise<JobRecord> {
    const { data } = await apiClient.get<JobRecord>(`/jobs/public/${jobId}`, {
      baseURL: JOB_API_BASE_URL,
    });
    return data;
  },

  async listJobs(params: ListJobsParams = {}): Promise<ListJobsResponse> {
    const cleanParams: Record<string, string | number> = {};
    if (params.page) cleanParams.page = params.page;
    if (params.limit) cleanParams.limit = params.limit;
    if (params.search?.trim()) cleanParams.search = params.search.trim();
    if (params.status) cleanParams.status = params.status;
    if (params.categoryId) cleanParams.categoryId = params.categoryId;
    if (params.employmentType) cleanParams.employmentType = params.employmentType;
    if (params.sortBy) cleanParams.sortBy = params.sortBy;

    const { data } = await apiClient.get<ListJobsResponse>('/jobs', {
      baseURL: JOB_API_BASE_URL,
      params: cleanParams,
    });
    return data;
  },

  async getJobById(jobId: string): Promise<JobRecord> {
    const { data } = await apiClient.get<JobRecord>(`/jobs/${jobId}`, {
      baseURL: JOB_API_BASE_URL,
    });
    return data;
  },

  async createJob(payload: CreateJobPayload): Promise<JobRecord> {
    const { data } = await apiClient.post<JobRecord>('/jobs', payload, {
      baseURL: JOB_API_BASE_URL,
    });
    return data;
  },

  async updateJob(
    jobId: string,
    payload: Partial<CreateJobPayload>,
  ): Promise<JobRecord> {
    const { data } = await apiClient.patch<JobRecord>(`/jobs/${jobId}`, payload, {
      baseURL: JOB_API_BASE_URL,
    });
    return data;
  },

  async publishJob(jobId: string): Promise<JobRecord> {
    const { data } = await apiClient.patch<JobRecord>(
      `/jobs/${jobId}/publish`,
      {},
      { baseURL: JOB_API_BASE_URL },
    );
    return data;
  },

  async pauseJob(jobId: string): Promise<JobRecord> {
    const { data } = await apiClient.patch<JobRecord>(
      `/jobs/${jobId}/pause`,
      {},
      { baseURL: JOB_API_BASE_URL },
    );
    return data;
  },

  async deleteJob(jobId: string): Promise<{ deleted: boolean; id: string }> {
    const { data } = await apiClient.delete<{ deleted: boolean; id: string }>(
      `/jobs/${jobId}`,
      { baseURL: JOB_API_BASE_URL },
    );
    return data;
  },

  async listCategories(): Promise<JobCategory[]> {
    const { data } = await apiClient.get<JobCategory[] | { data: JobCategory[] }>(
      '/categories',
      { baseURL: JOB_API_BASE_URL },
    );
    return Array.isArray(data) ? data : data.data || [];
  },
};
