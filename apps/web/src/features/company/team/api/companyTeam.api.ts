import { apiClient } from '@/services/api/axios';

export type TeamMemberStatus = 'ACTIVE' | 'SUSPENDED';
export type TeamMemberRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'RECRUITER';

export interface CompanyTeamMember {
  id: string;
  identityUserId: string;
  name: string;
  email: string;
  role: TeamMemberRole | string;
  status: TeamMemberStatus | string;
  joinedAt: string;
}

export type TeamInvitationStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'REVOKED'
  | 'EXPIRED';

export interface CompanyTeamInvitation {
  id: string;
  name: string;
  email: string;
  status: TeamInvitationStatus | string;
  invitedAt: string;
  expiresAt: string;
}

export interface InviteRecruiterPayload {
  name: string;
  email: string;
}

export const companyTeamApi = {
  async listMembers(): Promise<CompanyTeamMember[]> {
    const { data } = await apiClient.get<CompanyTeamMember[]>(
      '/organizations/team/members',
    );
    return data;
  },

  async listInvitations(): Promise<CompanyTeamInvitation[]> {
    const { data } = await apiClient.get<CompanyTeamInvitation[]>(
      '/organizations/team/invitations',
    );
    return data;
  },

  async inviteRecruiter(
    payload: InviteRecruiterPayload,
  ): Promise<CompanyTeamInvitation> {
    const { data } = await apiClient.post<CompanyTeamInvitation>(
      '/organizations/team/invitations',
      payload,
    );
    return data;
  },

  async resendInvitation(invitationId: string): Promise<CompanyTeamInvitation> {
    const { data } = await apiClient.post<CompanyTeamInvitation>(
      `/organizations/team/invitations/${invitationId}/resend`,
    );
    return data;
  },

  async revokeInvitation(invitationId: string): Promise<void> {
    await apiClient.delete(`/organizations/team/invitations/${invitationId}`);
  },

  async suspendMember(memberId: string): Promise<CompanyTeamMember> {
    const { data } = await apiClient.patch<CompanyTeamMember>(
      `/organizations/team/members/${memberId}/suspend`,
    );
    return data;
  },

  async reactivateMember(memberId: string): Promise<CompanyTeamMember> {
    const { data } = await apiClient.patch<CompanyTeamMember>(
      `/organizations/team/members/${memberId}/reactivate`,
    );
    return data;
  },

  async removeMember(memberId: string): Promise<void> {
    await apiClient.delete(`/organizations/team/members/${memberId}`);
  },
};
