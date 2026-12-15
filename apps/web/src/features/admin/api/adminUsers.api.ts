import { apiClient } from '@/services/api/axios';

export type AdminUserStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

export interface AdminCandidateUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  accountType: 'CANDIDATE' | string;
  isActive: boolean;
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUsersListResponse {
  data: AdminCandidateUser[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ListAdminUsersParams {
  search?: string;
  status?: AdminUserStatusFilter;
  page?: number;
  limit?: number;
}

export const adminUsersApi = {
  async listCandidates(
    params: ListAdminUsersParams = {},
  ): Promise<AdminUsersListResponse> {
    const cleanParams: Record<string, string | number> = {};
    if (params.search?.trim()) cleanParams.search = params.search.trim();
    if (params.status) cleanParams.status = params.status;
    if (params.page) cleanParams.page = params.page;
    if (params.limit) cleanParams.limit = params.limit;

    const { data } = await apiClient.get<AdminUsersListResponse>('/admin/users', {
      params: cleanParams,
    });
    return data;
  },

  async deactivateCandidate(userId: string): Promise<AdminCandidateUser> {
    const { data } = await apiClient.patch<AdminCandidateUser>(
      `/admin/users/${userId}/deactivate`,
    );
    return data;
  },

  async activateCandidate(userId: string): Promise<AdminCandidateUser> {
    const { data } = await apiClient.patch<AdminCandidateUser>(
      `/admin/users/${userId}/activate`,
    );
    return data;
  },
};
