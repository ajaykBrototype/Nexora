import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  ShieldCheck,
  Building2,
  FileText,
  AlertTriangle,
  LogOut,
  RefreshCw,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Edit3,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { companyRegistrationApi } from '../api/companyRegistration.api';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logoutUser } from '@/features/auth/authSlice';
import type { CompanyRegistrationDraft, CompanyStatus } from '../types/company-registration.types';

export const CompanyPendingPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);

  const [draft, setDraft] = useState<CompanyRegistrationDraft>(companyRegistrationApi.getDraft());
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const syncStatus = useCallback(async (showRefreshingState = false) => {
    if (showRefreshingState) setIsRefreshing(true);
    setFetchError(null);

    try {
      const liveData = await companyRegistrationApi.fetchMyOrganization();
      if (liveData) {
        setDraft(liveData);
      }
    } catch {
      setFetchError('Unable to synchronize status with server. Retrying on demand.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    syncStatus();
  }, [syncStatus]);

  const handleLogout = () => {
    dispatch(logoutUser());
    navigate('/login');
  };

  const status: CompanyStatus = draft.status || 'PENDING_REVIEW';

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0A0D14] text-zinc-400 flex flex-col items-center justify-center font-mono text-xs gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#00D2FF]" />
        <span>Synchronizing verification status with compliance registry...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0D14] text-zinc-100 flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-2xl bg-[#121721] border border-[#212936] rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6 text-left">
        {/* Error notification if sync failed */}
        {fetchError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center justify-between">
            <span>{fetchError}</span>
            <button onClick={() => syncStatus(true)} className="underline font-semibold ml-2">
              Retry
            </button>
          </div>
        )}

        {/* 1. Status === APPROVED */}
        {status === 'APPROVED' && (
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#212936]">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-mono">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>ORGANIZATION VERIFICATION APPROVED</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-white">
                  Welcome to Nexora Enterprise
                </h1>
              </div>
              <Building2 className="w-8 h-8 text-emerald-400 shrink-0" />
            </div>

            <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20 space-y-2 text-xs">
              <p className="text-emerald-300 font-medium">
                Your company registration has been thoroughly audited and approved by the Super Admin compliance team.
              </p>
              <p className="text-zinc-400">
                Institutional talent matching, direct messaging with verified engineers, and recruitment pipeline tools are now unlocked.
              </p>
            </div>

            {/* Quick Summary */}
            <div className="p-4 rounded-xl bg-[#0E131C] border border-[#1E2638] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-500">Legal Entity</span>
                <span className="font-semibold text-white">{draft.companyInfo.legalBusinessName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Admin Account</span>
                <span className="text-zinc-300 font-mono">{user?.email}</span>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={handleLogout}
                className="border-[#283244] text-zinc-300 hover:bg-[#1A2230] text-xs px-4 py-2 flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </Button>

              <Button
                type="button"
                onClick={() => navigate('/company/dashboard')}
                className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs px-6 py-2.5 rounded-lg flex items-center gap-2 shadow-lg shadow-emerald-500/20"
              >
                <span>Launch Company Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {/* 2. Status === REJECTED */}
        {status === 'REJECTED' && (
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#212936]">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 text-xs font-mono">
                  <XCircle className="w-3.5 h-3.5" />
                  <span>APPLICATION REJECTED</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-white">
                  Verification Declined
                </h1>
              </div>
              <XCircle className="w-8 h-8 text-rose-400 shrink-0" />
            </div>

            <div className="p-4 rounded-xl bg-rose-500/5 border border-rose-500/20 space-y-2 text-xs">
              <span className="text-rose-400 font-semibold block uppercase tracking-wider text-[11px]">
                Reason from Compliance Reviewer
              </span>
              <p className="text-zinc-200 leading-relaxed font-sans text-sm bg-[#0E131C] p-3 rounded-lg border border-rose-500/10">
                {draft.latestReview?.remarks ||
                  'The submitted documentation could not be authenticated against statutory corporate registries.'}
              </p>
              {draft.latestReview?.reviewedAt && (
                <p className="text-[10px] text-zinc-500 font-mono">
                  Decision Date: {new Date(draft.latestReview.reviewedAt).toLocaleString()}
                </p>
              )}
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              If you believe this determination was reached in error, please contact compliance operations at{' '}
              <a href="mailto:compliance@nexora.io" className="text-[#00D2FF] hover:underline">
                compliance@nexora.io
              </a>{' '}
              with your formal certificate of incorporation.
            </p>

            <div className="pt-2 flex items-center justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={handleLogout}
                className="border-[#283244] text-zinc-300 hover:bg-[#1A2230] text-xs px-4 py-2 flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </Button>

              <Button
                type="button"
                onClick={() => syncStatus(true)}
                isLoading={isRefreshing}
                className="bg-[#1A2333] hover:bg-[#232F45] text-zinc-200 text-xs px-4 py-2 rounded-lg flex items-center gap-2"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh Status</span>
              </Button>
            </div>
          </div>
        )}

        {/* 3. Status === RESUBMISSION_REQUIRED */}
        {status === 'RESUBMISSION_REQUIRED' && (
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#212936]">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-mono">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>ACTION REQUIRED: RESUBMISSION REQUESTED</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-white">
                  Compliance Feedback & Requested Updates
                </h1>
              </div>
              <AlertTriangle className="w-8 h-8 text-amber-400 shrink-0" />
            </div>

            {/* Note box */}
            <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 space-y-2 text-xs">
              <span className="text-amber-400 font-semibold block uppercase tracking-wider text-[11px]">
                Reviewer Instructions
              </span>
              <p className="text-zinc-200 leading-relaxed font-sans text-sm bg-[#0E131C] p-3 rounded-lg border border-amber-500/10">
                {draft.latestReview?.remarks ||
                  'Please update and clarify your submitted documents and legal registration identifiers.'}
              </p>
              {draft.latestReview?.reviewedAt && (
                <p className="text-[10px] text-zinc-500 font-mono">
                  Feedback Date: {new Date(draft.latestReview.reviewedAt).toLocaleString()}
                </p>
              )}
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              Your organization profile has been unlocked for corrections. Update your business information, upload replacement documents, and submit your application back into the compliance queue.
            </p>

            {/* Action Buttons to edit specific sections */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  navigate('/company/onboarding', { state: { step: 1 } });
                }}
                className="border-[#283244] text-zinc-200 hover:bg-[#1A2230] text-xs py-2 flex items-center justify-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#00D2FF]" />
                <span>Edit Profile</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  navigate('/company/onboarding', { state: { step: 2 } });
                }}
                className="border-[#283244] text-zinc-200 hover:bg-[#1A2230] text-xs py-2 flex items-center justify-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#00D2FF]" />
                <span>Edit Legal Info</span>
              </Button>

              <Button
                type="button"
                onClick={() => {
                  navigate('/company/onboarding', { state: { step: 3 } });
                }}
                className="bg-gradient-to-r from-[#00D2FF] to-[#00F0FF] text-black font-semibold text-xs py-2 rounded-lg flex items-center justify-center gap-1.5 shadow-md shadow-[#00D2FF]/20"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Update Documents</span>
              </Button>
            </div>

            <div className="pt-4 border-t border-[#212936] flex items-center justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={handleLogout}
                className="border-[#283244] text-zinc-300 hover:bg-[#1A2230] text-xs px-4 py-2 flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </Button>

              <Button
                type="button"
                onClick={() => syncStatus(true)}
                isLoading={isRefreshing}
                className="bg-[#1A2333] hover:bg-[#232F45] text-zinc-200 text-xs px-4 py-2 rounded-lg flex items-center gap-2"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh Status</span>
              </Button>
            </div>
          </div>
        )}

        {/* 4. Status === PENDING_REVIEW or UNDER_REVIEW */}
        {(status === 'PENDING_REVIEW' || status === 'UNDER_REVIEW' || status === 'DRAFT') && (
          <div className="space-y-6">
            {/* Status Badge & Header */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#212936]">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-mono">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {status === 'UNDER_REVIEW'
                      ? 'COMPLIANCE AUDIT CURRENTLY IN PROGRESS'
                      : 'SUPER ADMIN VERIFICATION IN PROGRESS'}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-white">
                  {status === 'UNDER_REVIEW'
                    ? 'Active Compliance Review'
                    : 'Application Under Compliance Review'}
                </h1>
              </div>
              <Building2 className="w-8 h-8 text-[#00D2FF] shrink-0" />
            </div>

            {/* Company Summary Snapshot */}
            <div className="p-4 rounded-xl bg-[#0E131C] border border-[#1E2638] space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-zinc-500 block text-[11px]">Organization Name</span>
                  <span className="text-white font-medium text-sm">
                    {draft.companyInfo.legalBusinessName || 'Registered Enterprise'}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block text-[11px]">Submitted By (Admin)</span>
                  <span className="text-zinc-300 font-mono">
                    {user?.email || 'admin@company.com'}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#1C2433]">
                <div>
                  <span className="text-zinc-500 block text-[11px]">Last Updated</span>
                  <span className="text-zinc-400 font-mono">
                    {draft.submittedAt ? new Date(draft.submittedAt).toLocaleString() : 'Recently'}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block text-[11px]">Turnaround SLA</span>
                  <span className="text-emerald-400 font-medium">Standard 24-48 Business Hours</span>
                </div>
              </div>
            </div>

            {/* Progress Pipeline */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider font-mono">
                Verification Pipeline
              </h3>
              <div className="space-y-2">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-[#151D2A] border border-emerald-500/30">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="text-xs">
                    <p className="text-zinc-200 font-medium">Admin Identity & Work Email</p>
                    <p className="text-emerald-400 text-[11px]">OTP Authenticated</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-lg bg-[#151D2A] border border-amber-500/30">
                  <Clock className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
                  <div className="text-xs">
                    <p className="text-zinc-200 font-medium">Corporate Registration & Document Audit</p>
                    <p className="text-amber-400 text-[11px]">
                      {status === 'UNDER_REVIEW'
                        ? 'Claimed by Super Administrator — Active Audit in Progress'
                        : 'In Queue with Super Admin Compliance Team'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-lg bg-[#0E131C] border border-[#1C2536] opacity-60">
                  <FileText className="w-4 h-4 text-zinc-500 shrink-0" />
                  <div className="text-xs">
                    <p className="text-zinc-400 font-medium">Enterprise Workspace Activation</p>
                    <p className="text-zinc-500 text-[11px]">Pending Super Admin Approval</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Restrictions Notice */}
            <div className="p-3.5 rounded-xl bg-amber-500/5 border border-amber-500/20 flex items-start gap-3 text-xs text-amber-300/90">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Recruitment pipelines, candidate messaging, and job posting tools remain locked until institutional approval is granted.
              </p>
            </div>

            {/* Actions */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleLogout}
                className="w-full sm:w-auto border-[#283244] text-zinc-300 hover:bg-[#1A2230] text-xs px-4 py-2 flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out Securely</span>
              </Button>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Button
                  type="button"
                  onClick={() => syncStatus(true)}
                  isLoading={isRefreshing}
                  className="w-full sm:w-auto bg-[#1A2333] hover:bg-[#232F45] text-zinc-200 text-xs px-4 py-2 rounded-lg flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh Status</span>
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
