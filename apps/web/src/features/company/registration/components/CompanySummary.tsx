import React from 'react';
import { Building2, Scale, FileText, CheckCircle2, ShieldCheck, UserCheck } from 'lucide-react';
import { CompanyRegistrationDraft } from '../types/company-registration.types';
import { useAppSelector } from '@/store/hooks';

interface CompanySummaryProps {
  draft: CompanyRegistrationDraft;
  currentStep: number;
  onNavigateStep?: (step: number) => void;
}

export const CompanySummary: React.FC<CompanySummaryProps> = ({
  draft,
  currentStep,
  onNavigateStep,
}) => {
  const user = useAppSelector((state) => state.auth.user);
  const { companyInfo, legalDetails, documents } = draft;

  return (
    <div className="space-y-4">
      {/* Admin Identity Card (Read-only from Identity Service) */}
      <div className="bg-[#141A24] border border-[#232C3D] rounded-xl p-4">
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#232C3D]/60">
          <div className="flex items-center gap-2 text-zinc-300 font-medium text-xs">
            <UserCheck className="w-4 h-4 text-emerald-400" />
            <span>Authenticated Administrator</span>
          </div>
          <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            Verified Account
          </span>
        </div>
        <div className="space-y-1 text-xs">
          <p className="text-white font-medium">
            {user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Company Administrator'}
          </p>
          <p className="text-zinc-400 font-mono text-[11px] truncate">
            {user?.email || 'admin@company.com'}
          </p>
        </div>
      </div>

      {/* Step 1: Company Info Card */}
      <div
        className={`bg-[#141A24] border rounded-xl p-4 transition-all ${
          currentStep === 1
            ? 'border-[#00D2FF]/40 shadow-sm shadow-[#00D2FF]/5'
            : 'border-[#232C3D]'
        }`}
      >
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#232C3D]/60">
          <div className="flex items-center gap-2 text-zinc-200 text-xs font-medium">
            <Building2 className="w-4 h-4 text-[#00D2FF]" />
            <span>1. Company Information</span>
          </div>
          {companyInfo.legalBusinessName ? (
            <span className="flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Filled</span>
            </span>
          ) : (
            <span className="text-[11px] text-zinc-500">Not provided</span>
          )}
        </div>

        {companyInfo.legalBusinessName ? (
          <div className="space-y-1.5 text-xs">
            <div>
              <span className="text-zinc-500 text-[11px] block">Legal Business Name</span>
              <span className="text-white font-medium">{companyInfo.legalBusinessName}</span>
            </div>
            {companyInfo.displayName && (
              <div>
                <span className="text-zinc-500 text-[11px] block">Display Name</span>
                <span className="text-zinc-300">{companyInfo.displayName}</span>
              </div>
            )}
            {companyInfo.website && (
              <div>
                <span className="text-zinc-500 text-[11px] block">Corporate Website</span>
                <span className="text-[#00D2FF] truncate block">{companyInfo.website}</span>
              </div>
            )}
            {companyInfo.companySize && (
              <div>
                <span className="text-zinc-500 text-[11px] block">Size & Sector</span>
                <span className="text-zinc-300">
                  {companyInfo.companySize} • {companyInfo.industrySector}
                </span>
              </div>
            )}
            {onNavigateStep && currentStep > 1 && (
              <button
                type="button"
                onClick={() => onNavigateStep(1)}
                className="mt-2 text-[11px] text-[#00D2FF] hover:underline block"
              >
                Edit Details
              </button>
            )}
          </div>
        ) : (
          <p className="text-xs text-zinc-500 italic">Complete basic company profile in Step 1</p>
        )}
      </div>

      {/* Step 2: Legal & Corporate Details Card */}
      <div
        className={`bg-[#141A24] border rounded-xl p-4 transition-all ${
          currentStep === 2
            ? 'border-[#00D2FF]/40 shadow-sm shadow-[#00D2FF]/5'
            : 'border-[#232C3D]'
        }`}
      >
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#232C3D]/60">
          <div className="flex items-center gap-2 text-zinc-200 text-xs font-medium">
            <Scale className="w-4 h-4 text-emerald-400" />
            <span>2. Legal & Corporate</span>
          </div>
          {(legalDetails as { cinOrLlpin?: string }).cinOrLlpin ||
          (legalDetails as { businessRegistrationNumber?: string }).businessRegistrationNumber ? (
            <span className="flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Filled</span>
            </span>
          ) : (
            <span className="text-[11px] text-zinc-500">Not provided</span>
          )}
        </div>

        {(legalDetails as { cinOrLlpin?: string }).cinOrLlpin ||
        (legalDetails as { businessRegistrationNumber?: string }).businessRegistrationNumber ? (
          <div className="space-y-1.5 text-xs">
            <div>
              <span className="text-zinc-500 text-[11px] block">Registration ID</span>
              <span className="text-white font-mono text-[11px]">
                {(legalDetails as { cinOrLlpin?: string }).cinOrLlpin ||
                  (legalDetails as { businessRegistrationNumber?: string })
                    .businessRegistrationNumber}
              </span>
            </div>
            <div>
              <span className="text-zinc-500 text-[11px] block">Jurisdiction</span>
              <span className="text-zinc-300">India</span>
            </div>
            {onNavigateStep && currentStep > 2 && (
              <button
                type="button"
                onClick={() => onNavigateStep(2)}
                className="mt-2 text-[11px] text-[#00D2FF] hover:underline block"
              >
                Edit Legal Details
              </button>
            )}
          </div>
        ) : (
          <p className="text-xs text-zinc-500 italic">Provide legal identifiers in Step 2</p>
        )}
      </div>

      {/* Step 3: Verification Documents Card */}
      <div
        className={`bg-[#141A24] border rounded-xl p-4 transition-all ${
          currentStep === 3
            ? 'border-[#00D2FF]/40 shadow-sm shadow-[#00D2FF]/5'
            : 'border-[#232C3D]'
        }`}
      >
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#232C3D]/60">
          <div className="flex items-center gap-2 text-zinc-200 text-xs font-medium">
            <FileText className="w-4 h-4 text-cyan-400" />
            <span>3. Verification Documents</span>
          </div>
          {documents.businessRegistrationCert ? (
            <span className="flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Attached</span>
            </span>
          ) : (
            <span className="text-[11px] text-zinc-500">Pending</span>
          )}
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-zinc-400">Business Certificate:</span>
            <span
              className={
                documents.businessRegistrationCert ? 'text-emerald-400 font-medium' : 'text-zinc-600'
              }
            >
              {documents.businessRegistrationCert ? 'Uploaded' : 'Required'}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-zinc-400">Address Proof:</span>
            <span
              className={
                documents.companyAddressProof ? 'text-emerald-400 font-medium' : 'text-zinc-600'
              }
            >
              {documents.companyAddressProof ? 'Uploaded' : 'Required'}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-zinc-400">Tax Certificate:</span>
            <span
              className={
                documents.taxRegistrationCert ? 'text-emerald-400 font-medium' : 'text-zinc-600'
              }
            >
              {documents.taxRegistrationCert ? 'Uploaded' : 'Optional'}
            </span>
          </div>
        </div>
      </div>

      {/* Security Note */}
      <div className="p-3 rounded-lg bg-[#0E131C] border border-[#1F2736] flex items-center gap-2.5 text-[11px] text-zinc-400">
        <ShieldCheck className="w-4 h-4 text-[#00D2FF] shrink-0" />
        <span>Enterprise 256-bit AES encryption applied to all submitted records.</span>
      </div>
    </div>
  );
};
