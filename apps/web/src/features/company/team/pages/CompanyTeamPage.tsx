import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import {
  CheckCircle2,
  Loader2,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { JobsLayout } from '@/features/jobs/components/JobsLayout';
import { apiClient } from '@/services/api/axios';
import {
  companyTeamApi,
  type CompanyTeamInvitation,
  type CompanyTeamMember,
} from '../api/companyTeam.api';

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function extractError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const msg = err.response?.data?.message;
    if (Array.isArray(msg)) return msg.join(', ');
    if (typeof msg === 'string') return msg;
    return err.message;
  }
  return err instanceof Error ? err.message : 'Something went wrong';
}

type ConfirmAction =
  | { type: 'suspend'; member: CompanyTeamMember }
  | { type: 'reactivate'; member: CompanyTeamMember }
  | { type: 'remove'; member: CompanyTeamMember }
  | { type: 'revoke'; invitation: CompanyTeamInvitation };

export const CompanyTeamPage: React.FC = () => {
  const [membershipRole, setMembershipRole] = useState<string | null>(null);
  const [checkingRole, setCheckingRole] = useState(true);

  const [members, setMembers] = useState<CompanyTeamMember[]>([]);
  const [invitations, setInvitations] = useState<CompanyTeamInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Invite Modal State
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);

  // Confirmation Modal State
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

  const loadTeam = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [membersData, invitationsData] = await Promise.all([
        companyTeamApi.listMembers(),
        companyTeamApi.listInvitations(),
      ]);
      setMembers(membersData);
      setInvitations(invitationsData);
    } catch (err) {
      setError(extractError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setCheckingRole(true);
    apiClient
      .get<{ membership?: { role?: string } }>('/organizations/me')
      .then((res) => {
        if (cancelled) return;
        const role = res.data?.membership?.role ?? null;
        setMembershipRole(role);
        if (role === 'OWNER') {
          void loadTeam();
        } else {
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(extractError(err));
          setLoading(false);
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingRole(false);
      });

    return () => {
      cancelled = true;
    };
  }, [loadTeam]);

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inviting) return;

    const trimmedName = inviteName.trim();
    const trimmedEmail = inviteEmail.trim();
    if (!trimmedName) {
      setInviteError('Full name is required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setInviteError('Please enter a valid email address.');
      return;
    }

    setInviting(true);
    setInviteError(null);
    setSuccess(null);
    try {
      await companyTeamApi.inviteRecruiter({
        name: trimmedName,
        email: trimmedEmail,
      });
      setInviteOpen(false);
      setInviteName('');
      setInviteEmail('');
      setSuccess(`Invitation sent to ${trimmedEmail}.`);
      await loadTeam();
    } catch (err) {
      setInviteError(extractError(err));
    } finally {
      setInviting(false);
    }
  };

  const handleResend = async (inv: CompanyTeamInvitation) => {
    if (busyId) return;
    setBusyId(inv.id);
    setError(null);
    setSuccess(null);
    try {
      await companyTeamApi.resendInvitation(inv.id);
      setSuccess(`Invitation resent to ${inv.email}.`);
      await loadTeam();
    } catch (err) {
      setError(extractError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirm = async () => {
    if (!confirmAction || busyId) return;
    const action = confirmAction;
    setConfirmAction(null);
    setError(null);
    setSuccess(null);

    const targetId =
      action.type === 'revoke' ? action.invitation.id : action.member.id;
    setBusyId(targetId);

    try {
      if (action.type === 'suspend') {
        await companyTeamApi.suspendMember(action.member.id);
        setSuccess(`${action.member.name} has been suspended.`);
      } else if (action.type === 'reactivate') {
        await companyTeamApi.reactivateMember(action.member.id);
        setSuccess(`${action.member.name} has been reactivated.`);
      } else if (action.type === 'remove') {
        await companyTeamApi.removeMember(action.member.id);
        setSuccess(`${action.member.name} has been removed from the team.`);
      } else if (action.type === 'revoke') {
        await companyTeamApi.revokeInvitation(action.invitation.id);
        setSuccess(`Invitation for ${action.invitation.email} has been revoked.`);
      }
      await loadTeam();
    } catch (err) {
      setError(extractError(err));
    } finally {
      setBusyId(null);
    }
  };

  const activeCount = members.filter((m) => m.status === 'ACTIVE').length;
  const suspendedCount = members.filter((m) => m.status === 'SUSPENDED').length;
  const pendingInvites = invitations.filter((i) => i.status === 'PENDING');

  if (checkingRole) {
    return (
      <JobsLayout>
        <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-[#10B981]" />
          Verifying organization permissions...
        </div>
      </JobsLayout>
    );
  }

  if (membershipRole !== 'OWNER') {
    return (
      <JobsLayout>
        <div className="max-w-2xl mx-auto p-6 rounded-2xl bg-[#1B222D] border border-red-500/30 text-center space-y-2">
          <ShieldAlert className="w-8 h-8 text-red-400 mx-auto" />
          <h1 className="text-lg font-bold text-white">Access Restricted</h1>
          <p className="text-sm text-slate-400">
            Only the Company Admin (OWNER) can access Team Management.
          </p>
        </div>
      </JobsLayout>
    );
  }

  return (
    <JobsLayout>
      <div className="max-w-6xl mx-auto space-y-6 pb-12">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Team Management</h1>
            <p className="text-sm text-slate-400">
              Manage your company's recruiters and invitations.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void loadTeam()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B222D] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                setInviteError(null);
                setInviteOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0A0D14] text-xs font-bold transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Invite Recruiter
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80">
            <p className="text-xs text-slate-400">Total Recruiters</p>
            <p className="text-2xl font-bold text-white mt-1">{members.length}</p>
          </div>
          <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80">
            <p className="text-xs text-slate-400">Active Recruiters</p>
            <p className="text-2xl font-bold text-[#10B981] mt-1">{activeCount}</p>
          </div>
          <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80">
            <p className="text-xs text-slate-400">Pending Invitations</p>
            <p className="text-2xl font-bold text-amber-300 mt-1">
              {pendingInvites.length}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80">
            <p className="text-xs text-slate-400">Suspended Recruiters</p>
            <p className="text-2xl font-bold text-red-400 mt-1">{suspendedCount}</p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300 flex items-center justify-between gap-4">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadTeam()}
              className="px-3 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-xs font-semibold text-red-200"
            >
              Retry
            </button>
          </div>
        )}

        {success && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Recruiter Table */}
        <section className="rounded-2xl bg-[#1B222D] border border-slate-800/80 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">Recruiters</h2>
          </div>
          {loading ? (
            <div className="flex items-center justify-center py-14 text-slate-400 gap-2 text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-[#10B981]" />
              Loading team members...
            </div>
          ) : members.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-500 mx-auto" />
              <p className="text-sm font-medium text-slate-200">
                No recruiters added yet.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#10141D]/60 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-4">Recruiter</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Joined</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {members.map((member) => {
                    const isBusy = busyId === member.id;
                    const isActive = member.status === 'ACTIVE';
                    return (
                      <tr key={member.id} className="hover:bg-slate-800/30">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-white">{member.name}</div>
                          <div className="text-xs text-slate-400">{member.email}</div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-300">
                          {member.role}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              isActive
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : 'bg-red-500/15 text-red-300 border-red-500/30'
                            }`}
                          >
                            {member.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-400">
                          {formatDate(member.joinedAt)}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            {isActive ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  setConfirmAction({ type: 'suspend', member })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#10141D] hover:bg-amber-500/10 border border-slate-700 text-xs font-semibold text-amber-300 disabled:opacity-50"
                              >
                                <ShieldAlert className="w-3.5 h-3.5" />
                                Suspend
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  setConfirmAction({ type: 'reactivate', member })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#10141D] hover:bg-emerald-500/10 border border-slate-700 text-xs font-semibold text-[#10B981] disabled:opacity-50"
                              >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                Reactivate
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                setConfirmAction({ type: 'remove', member })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#10141D] hover:bg-red-500/10 border border-slate-700 text-xs font-semibold text-red-400 disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Pending Invitations */}
        <section className="rounded-2xl bg-[#1B222D] border border-slate-800/80 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800/80">
            <h2 className="text-sm font-bold text-white">Pending Invitations</h2>
          </div>
          {pendingInvites.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No pending invitations.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {pendingInvites.map((inv) => {
                const isBusy = busyId === inv.id;
                return (
                  <div
                    key={inv.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white">
                          {inv.name}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold">
                          {inv.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5 text-slate-500" />
                          {inv.email}
                        </span>
                        <span>Invited: {formatDate(inv.invitedAt)}</span>
                        <span>Expires: {formatDate(inv.expiresAt)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleResend(inv)}
                        className="px-3 py-1.5 rounded-xl bg-[#10141D] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 disabled:opacity-50"
                      >
                        Resend
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          setConfirmAction({ type: 'revoke', invitation: inv })
                        }
                        className="px-3 py-1.5 rounded-xl bg-[#10141D] hover:bg-red-500/10 border border-slate-700 text-xs font-semibold text-red-400 disabled:opacity-50"
                      >
                        Revoke
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Invite Recruiter Modal */}
      {inviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#1B222D] border border-slate-800 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Invite Recruiter</h2>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {inviteError && (
              <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-3 py-2 text-xs text-red-300">
                {inviteError}
              </div>
            )}
            <form onSubmit={handleInviteSubmit} noValidate className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="e.g. Priya Nair"
                  className="w-full rounded-xl bg-[#10141D] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#10B981]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="e.g. priya@company.com"
                  className="w-full rounded-xl bg-[#10141D] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#10B981]"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={inviting}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0A0D14] text-xs font-bold disabled:opacity-50"
                >
                  {inviting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {inviting ? 'Sending...' : 'Send Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#1B222D] border border-slate-800 shadow-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-white">Confirm Action</h2>
            <p className="text-sm text-slate-300">
              {confirmAction.type === 'suspend' &&
                `Suspend ${confirmAction.member.name}? They will lose access until reactivated.`}
              {confirmAction.type === 'reactivate' &&
                `Reactivate ${confirmAction.member.name}?`}
              {confirmAction.type === 'remove' &&
                `Remove ${confirmAction.member.name} from your organization?`}
              {confirmAction.type === 'revoke' &&
                `Revoke the invitation for ${confirmAction.invitation.email}?`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirm()}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white ${
                  confirmAction.type === 'reactivate'
                    ? 'bg-[#10B981] text-[#0A0D14] hover:bg-[#059669]'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </JobsLayout>
  );
};
