import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Clock,
  ShieldCheck,
  Building2,
  FileText,
  AlertTriangle,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { companyRegistrationApi } from '../api/companyRegistration.api';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logoutUser } from '@/features/auth/authSlice';

export const CompanyPendingPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const draft = companyRegistrationApi.getDraft();

  const handleLogout = () => {
    dispatch(logoutUser());
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#0A0D14] text-zinc-100 flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-2xl bg-[#121721] border border-[#212936] rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6 text-left">
        {/* Status Badge & Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#212936]">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-mono">
              <Clock className="w-3.5 h-3.5" />
              <span>SUPER ADMIN VERIFICATION IN PROGRESS</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              Application Under Compliance Review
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
              <span className="text-zinc-500 block text-[11px]">Submission Timestamp</span>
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
                <p className="text-amber-400 text-[11px]">In Queue with Super Admin Compliance Team</p>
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
            Recruitment pipelines, candidate messaging, and job posting tools remain locked until institutional approval is granted. You will receive an email update once verified.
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
            <Link
              to="/company/registration-status"
              className="w-full sm:w-auto text-center px-4 py-2 text-xs font-medium text-[#00D2FF] hover:underline"
            >
              Check Detailed Status
            </Link>
            <Button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full sm:w-auto bg-[#1A2333] hover:bg-[#232F45] text-zinc-200 text-xs px-4 py-2 rounded-lg flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Status</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
