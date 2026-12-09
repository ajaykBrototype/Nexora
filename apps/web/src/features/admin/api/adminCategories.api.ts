import { apiClient } from '@/services/api/axios';

export interface AdminJobCategory {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export const adminCategoriesApi = {
  async getAllAdmin(): Promise<AdminJobCategory[]> {
    const { data } = await apiClient.get<AdminJobCategory[]>('/categories/admin');
    return data;
  },

  async create(payload: {
    name: string;
    slug: string;
    description?: string;
  }): Promise<AdminJobCategory> {
    const { data } = await apiClient.post<AdminJobCategory>('/categories', payload);
    return data;
  },

  async update(
    id: string,
    payload: {
      name?: string;
      slug?: string;
      description?: string;
    },
  ): Promise<AdminJobCategory> {
    const { data } = await apiClient.patch<AdminJobCategory>(`/categories/${id}`, payload);
    return data;
  },

  async activate(id: string): Promise<AdminJobCategory> {
    const { data } = await apiClient.patch<AdminJobCategory>(`/categories/${id}/activate`);
    return data;
  },

  async deactivate(id: string): Promise<AdminJobCategory> {
    const { data } = await apiClient.patch<AdminJobCategory>(`/categories/${id}/deactivate`);
    return data;
  },
};
