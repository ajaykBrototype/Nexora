import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import {
  AlertCircle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Mail,
  XCircle,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logoutUser } from '@/features/auth/authSlice';
import { authApi } from '@/features/auth/api/auth.api';
import {
  companyTeamApi,
  type RecruiterInvitationDetails,
} from '../api/companyTeam.api';

function extractError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const msg = err.response?.data?.message;
    if (Array.isArray(msg)) return msg.join(', ');
    if (typeof msg === 'string') return msg;
    return err.message;
  }
  return err instanceof Error ? err.message : 'Something went wrong';
}

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const RecruiterInvitationPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token')?.trim() ?? '';

  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const currentUser = useAppSelector((state) => state.auth.user);

  const [details, setDetails] = useState<RecruiterInvitationDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<'accept' | 'decline' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [acceptedOrg, setAcceptedOrg] = useState<string | null>(null);
  const [declined, setDeclined] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    let active = true;
    if (!token) {
      setError('Invitation token is missing from the URL.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    companyTeamApi
      .getInvitationDetails(token)
      .then((res) => {
        if (active) setDetails(res);
      })
      .catch((err) => {
        if (active) setError(extractError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const returnPath = `/company/invitations/accept?token=${encodeURIComponent(token)}`;

  const handleAccept = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: returnPath } });
      return;
    }

    setActionBusy('accept');
    setActionError(null);
    try {
      const res = await companyTeamApi.acceptInvitation(token);
      setAcceptedOrg(res.organizationName);
      setTimeout(() => {
        navigate('/company/dashboard', { replace: true });
      }, 1500);
    } catch (err) {
      setActionError(extractError(err));
    } finally {
      setActionBusy(null);
    }
  };

  const handleSetPasswordAndAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setActionError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setActionError('Passwords do not match.');
      return;
    }

    setActionBusy('accept');
    setActionError(null);
    try {
      await companyTeamApi.acceptInvitationWithPassword(token, password);
      navigate('/login', {
        replace: true,
        state: {
          message: 'Account created and invitation accepted! Please sign in with your email and password.',
        },
      });
    } catch (err) {
      setActionError(extractError(err));
    } finally {
      setActionBusy(null);
    }
  };

  const handleDecline = async () => {
    setActionBusy('decline');
    setActionError(null);
    try {
      await companyTeamApi.declineInvitation(token);
      setDeclined(true);
    } catch (err) {
      setActionError(extractError(err));
    } finally {
      setActionBusy(null);
    }
  };

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      PENDING: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      ACCEPTED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      DECLINED: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
      REVOKED: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      EXPIRED: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    };
    return map[status] ?? 'bg-slate-500/15 text-slate-300 border-slate-500/30';
  };

  return (
    <div className="min-h-screen bg-[#10141D] text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#171D27] border border-slate-800/80 rounded-2xl p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center gap-2.5 mb-6">
          <div className="w-9 h-9 rounded-xl bg-[#10B981] text-[#0A0D14] flex items-center justify-center font-extrabold text-sm">
            N
          </div>
          <div>
            <h1 className="text-base font-bold text-white leading-none">
              Nexora <span className="text-[#10B981] font-mono text-xs">.os</span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">Recruiter Team Invitation</p>
          </div>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-400">
            <Loader2 className="w-7 h-7 animate-spin text-[#10B981]" />
            <p className="text-sm">Validating invitation...</p>
          </div>
        ) : error ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-400">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Invalid Invitation</h2>
              <p className="text-sm text-slate-400 mt-1">{error}</p>
            </div>
            <Link
              to="/"
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white transition-colors"
            >
              Return Home
            </Link>
          </div>
        ) : acceptedOrg ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Invitation Accepted</h2>
              <p className="text-sm text-slate-400 mt-1">
                You have joined <span className="text-white font-medium">{acceptedOrg}</span> as a Recruiter. Redirecting to your workspace...
              </p>
            </div>
          </div>
        ) : declined ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-slate-500/15 border border-slate-500/30 flex items-center justify-center mx-auto text-slate-300">
              <XCircle className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Invitation Declined</h2>
              <p className="text-sm text-slate-400 mt-1">
                You have declined the recruiter invitation from{' '}
                <span className="text-white font-medium">{details?.organizationName}</span>.
              </p>
            </div>
            <Link
              to="/"
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white transition-colors"
            >
              Return Home
            </Link>
          </div>
        ) : details ? (
          <div className="space-y-6">
            <div className="bg-[#10141D] border border-slate-800/80 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-400">Organization</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${statusBadge(details.status)}`}
                >
                  {details.status}
                </span>
              </div>
              <div className="flex items-center gap-2.5 text-white font-semibold text-base">
                <Building2 className="w-4 h-4 text-[#10B981] shrink-0" />
                <span>{details.organizationName}</span>
              </div>
              <div className="pt-2 border-t border-slate-800/80 space-y-2 text-xs text-slate-300">
                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Invited email: {details.email}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CalendarClock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Expires: {formatDate(details.expiresAt)}</span>
                </div>
              </div>
            </div>

            {actionError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{actionError}</span>
              </div>
            )}

            {details.status !== 'PENDING' ? (
              <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/60 text-xs text-slate-300 text-center">
                This invitation is <span className="font-semibold text-white">{details.status.toLowerCase()}</span> and can no longer be accepted or declined.
              </div>
            ) : !isAuthenticated ? (
              showPasswordForm ? (
                <form onSubmit={handleSetPasswordAndAccept} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Set Password (min 8 characters)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full px-3 py-2 rounded-xl bg-[#10141D] border border-slate-700/80 text-xs text-white focus:outline-none focus:border-[#10B981]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full px-3 py-2 rounded-xl bg-[#10141D] border border-slate-700/80 text-xs text-white focus:outline-none focus:border-[#10B981]"
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={actionBusy !== null}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0A0D14] font-semibold text-xs transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {actionBusy === 'accept' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Set Password &amp; Continue to Login
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy !== null}
                      onClick={() => {
                        setShowPasswordForm(false);
                        setActionError(null);
                      }}
                      className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors"
                    >
                      Back
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400 text-center pt-1">
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => navigate('/login', { state: { from: returnPath } })}
                      className="text-[#10B981] hover:underline font-medium"
                    >
                      Sign in instead
                    </button>
                  </p>
                </form>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      disabled={actionBusy !== null}
                      onClick={() => setShowPasswordForm(true)}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0A0D14] font-semibold text-xs transition-colors"
                    >
                      Accept Invitation
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy !== null}
                      onClick={handleDecline}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs transition-colors disabled:opacity-50"
                    >
                      {actionBusy === 'decline' ? 'Declining...' : 'Decline Invitation'}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400 text-center">
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => navigate('/login', { state: { from: returnPath } })}
                      className="text-[#10B981] hover:underline font-medium"
                    >
                      Sign in to Accept
                    </button>
                  </p>
                </div>
              )
            ) : (
              <div className="space-y-3">
                {currentUser?.email &&
                  currentUser.email.toLowerCase() !== details.email.toLowerCase() && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 space-y-2">
                      <p>
                        You are signed in as <span className="font-semibold">{currentUser.email}</span>, which differs from the invited email <span className="font-semibold">{details.email}</span>.
                      </p>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await authApi.logout();
                          } catch {
                            // proceed with local logout
                          } finally {
                            dispatch(logoutUser());
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-semibold transition-colors"
                      >
                        Sign out &amp; Switch Account
                      </button>
                    </div>
                  )}
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    disabled={actionBusy !== null}
                    onClick={handleAccept}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0A0D14] font-semibold text-xs transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {actionBusy === 'accept' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Accept Invitation
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy !== null}
                    onClick={handleDecline}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {actionBusy === 'decline' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Decline
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};
