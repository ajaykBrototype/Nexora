import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  XCircle,
  ShieldBan,
  ArrowRight,
  RotateCw,
  Building2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { companyRegistrationApi } from '../api/companyRegistration.api';
import { CompanyStatus } from '../types/company-registration.types';

export const CompanyStatusPage: React.FC = () => {
  const navigate = useNavigate();
  const [draft, setDraft] = React.useState(companyRegistrationApi.getDraft());

  React.useEffect(() => {
    void companyRegistrationApi.fetchMyOrganization().then((data) => {
      if (data) setDraft(data);
    });
  }, []);

  const status: CompanyStatus = draft.status || 'DRAFT';

  const renderStatusCard = () => {
    switch (status) {
      case 'APPROVED':
        return (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-white">Organization Verified & Approved</h2>
              <p className="text-xs text-zinc-400">
                Your company credentials have been formally approved by the Super Admin compliance team. Full recruiter platform access is now unlocked.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => navigate('/company/dashboard')}
              className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs px-6 py-2.5 rounded-lg flex items-center gap-2"
            >
              <span>Access Company Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        );

      case 'UNDER_REVIEW':
      case 'PENDING_REVIEW':
        return (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <Clock className="w-6 h-6 animate-pulse" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-white">
                {status === 'UNDER_REVIEW' ? 'Audit Currently in Progress' : 'Pending Super Admin Review'}
              </h2>
              <p className="text-xs text-zinc-400">
                Your corporate filings and verification documents are queued with our verification operations team. We ensure high-fidelity marketplace trust for all enterprise employers.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                onClick={() => navigate('/company/pending-verification')}
                className="bg-[#1A2333] hover:bg-[#232F45] text-zinc-200 text-xs px-5 py-2.5 rounded-lg"
              >
                View Detailed Review Pipeline
              </Button>
            </div>
          </div>
        );

      case 'RESUBMISSION_REQUIRED':
        return (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
              <RotateCw className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-white">Document Resubmission Requested</h2>
              <p className="text-xs text-zinc-400">
                The compliance reviewer requested an updated or clearer copy of your verification documents. Please review the notes and re-upload the requested files.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => navigate('/company/onboarding')}
              className="bg-gradient-to-r from-[#00D2FF] to-[#00F0FF] text-black font-semibold text-xs px-6 py-2.5 rounded-lg flex items-center gap-2"
            >
              <span>Update Submitted Documents</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        );

      case 'REJECTED':
        return (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400">
              <XCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-white">Organization Registration Declined</h2>
              <p className="text-xs text-zinc-400">
                Unfortunately, your application did not meet our verification standards or the legal credentials could not be validated.
              </p>
            </div>
            <p className="text-xs text-zinc-500">
              For compliance disputes or manual appeals, please contact{' '}
              <a href="mailto:compliance@nexora.io" className="text-[#00D2FF] hover:underline">
                compliance@nexora.io
              </a>
              .
            </p>
          </div>
        );

      case 'SUSPENDED':
        return (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400">
              <ShieldBan className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-white">Organization Account Suspended</h2>
              <p className="text-xs text-zinc-400">
                This enterprise organization account has been suspended by the platform administrator due to a policy or terms violation.
              </p>
            </div>
          </div>
        );

      case 'DRAFT':
      default:
        return (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <Building2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-white">Registration Incomplete (Draft)</h2>
              <p className="text-xs text-zinc-400">
                You have started organization registration but have not yet submitted your documents for review.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => navigate('/company/onboarding')}
              className="bg-gradient-to-r from-[#00D2FF] to-[#00F0FF] text-black font-semibold text-xs px-6 py-2.5 rounded-lg flex items-center gap-2"
            >
              <span>Resume Organization Onboarding</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0D14] text-zinc-100 flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-xl bg-[#121721] border border-[#212936] rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6 text-left">
        <div className="pb-4 border-b border-[#212936] flex items-center justify-between">
          <span className="text-xs font-mono uppercase tracking-wider text-zinc-400">
            Registration Lifecycle Tracker
          </span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#182130] text-[#00D2FF] border border-[#26354D]">
            STATUS: {status}
          </span>
        </div>

        {renderStatusCard()}

        <div className="pt-4 border-t border-[#212936] flex items-center justify-between text-xs text-zinc-500">
          <Link to="/" className="hover:text-zinc-300 transition-colors">
            ← Return to Homepage
          </Link>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="text-[#00D2FF] hover:underline"
          >
            Refresh Data
          </button>
        </div>
      </div>
    </div>
  );
};
