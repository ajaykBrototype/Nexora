import { apiClient } from '@/services/api/axios';
import type {
  AdminOrganizationStats,
  AdminListOrganizationsResponse,
  AdminOrganizationDetails,
  AdminListParams,
} from '../types/admin-organization.types';

const ORG_API_BASE =
  import.meta.env.VITE_ORGANIZATION_API_BASE_URL || 'http://localhost:3002/api/v1';

export const adminOrganizationApi = {
  /**
   * Get overall verification queue stats
   */
  getStats: async (): Promise<AdminOrganizationStats> => {
    const { data } = await apiClient.get<AdminOrganizationStats>(
      `${ORG_API_BASE}/admin/organizations/stats`,
    );
    return data;
  },

  /**
   * List organizations with pagination, search, and status filter
   */
  listOrganizations: async (
    params: AdminListParams = {},
  ): Promise<AdminListOrganizationsResponse> => {
    const { data } = await apiClient.get<AdminListOrganizationsResponse>(
      `${ORG_API_BASE}/admin/organizations`,
      { params },
    );
    return data;
  },

  /**
   * Get complete details of an organization including legal details, documents, and review history
   */
  getOrganizationDetails: async (id: string): Promise<AdminOrganizationDetails> => {
    const { data } = await apiClient.get<AdminOrganizationDetails>(
      `${ORG_API_BASE}/admin/organizations/${id}`,
    );
    return data;
  },

  /**
   * Transition an organization from PENDING_REVIEW to UNDER_REVIEW
   */
  startReview: async (id: string) => {
    const { data } = await apiClient.post(
      `${ORG_API_BASE}/admin/organizations/${id}/start-review`,
    );
    return data;
  },

  /**
   * Approve an organization
   */
  approveOrganization: async (id: string) => {
    const { data } = await apiClient.post(
      `${ORG_API_BASE}/admin/organizations/${id}/approve`,
    );
    return data;
  },

  /**
   * Reject an organization with reason
   */
  rejectOrganization: async (id: string, reason: string) => {
    const { data } = await apiClient.post(
      `${ORG_API_BASE}/admin/organizations/${id}/reject`,
      { reason },
    );
    return data;
  },

  /**
   * Request resubmission with feedback comments
   */
  requestResubmission: async (id: string, comments: string) => {
    const { data } = await apiClient.post(
      `${ORG_API_BASE}/admin/organizations/${id}/request-resubmission`,
      { comments },
    );
    return data;
  },

  /**
   * Get preview/download stream URL or trigger blob download
   */
  downloadDocument: async (organizationId: string, documentId: string, filename: string) => {
    const response = await apiClient.get(
      `${ORG_API_BASE}/admin/organizations/${organizationId}/documents/${documentId}`,
      { responseType: 'blob' },
    );

    const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = blobUrl;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);
  },

  /**
   * View document in new tab
   */
  viewDocument: async (organizationId: string, documentId: string) => {
    const response = await apiClient.get(
      `${ORG_API_BASE}/admin/organizations/${organizationId}/documents/${documentId}`,
      { responseType: 'blob' },
    );

    const contentType = response.headers['content-type'] ? String(response.headers['content-type']) : undefined;
    const blob = new Blob([response.data], { type: contentType });
    const blobUrl = window.URL.createObjectURL(blob);
    window.open(blobUrl, '_blank');
  },
};
