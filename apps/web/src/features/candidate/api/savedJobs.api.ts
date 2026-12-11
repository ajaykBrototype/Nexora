import { apiClient } from '@/services/api/axios';

export interface SavedJobRecord {
  id: string;
  jobId: string;
  createdAt: string;
}

export const savedJobsApi = {
  async listSavedJobs(): Promise<SavedJobRecord[]> {
    const { data } = await apiClient.get<SavedJobRecord[]>('/candidates/saved-jobs');
    return data;
  },

  async saveJob(jobId: string): Promise<SavedJobRecord> {
    const { data } = await apiClient.post<SavedJobRecord>(
      `/candidates/saved-jobs/${jobId}`,
    );
    return data;
  },

  async removeSavedJob(jobId: string): Promise<{ deleted: boolean; jobId: string }> {
    const { data } = await apiClient.delete<{ deleted: boolean; jobId: string }>(
      `/candidates/saved-jobs/${jobId}`,
    );
    return data;
  },
};
