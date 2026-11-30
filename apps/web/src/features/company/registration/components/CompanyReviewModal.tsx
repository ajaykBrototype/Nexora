import React, { useState } from 'react';
import { X, ShieldCheck, FileText, Building2, Scale, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { CompanyRegistrationDraft } from '../types/company-registration.types';
import { useAppSelector } from '@/store/hooks';

interface CompanyReviewModalProps {
  isOpen: boolean;
  draft: CompanyRegistrationDraft;
  onClose: () => void;
  onSubmit: () => Promise<void>;
}

export const CompanyReviewModal: React.FC<CompanyReviewModalProps> = ({
  isOpen,
  draft,
  onClose,
  onSubmit,
}) => {
  const [confirmed, setConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const user = useAppSelector((state) => state.auth.user);
  const { companyInfo, legalDetails, documents } = draft;

  if (!isOpen) return null;

  const handleFinalSubmit = async () => {
    if (!confirmed) {
      setSubmitError('You must confirm your authorization and declaration.');
      return;
    }

    try {
      setSubmitError(null);
      setIsSubmitting(true);
      await onSubmit();
    } catch (err) {
      setSubmitError('Failed to submit application. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#121722] border border-[#232D3F] rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl text-left my-8">
        {/* Header */}
        <div className="p-5 border-b border-[#232D3F] flex items-center justify-between">
          <div className="space-y-0.5">
            <h3 className="text-base font-semibold text-white">
              Review Organization Profile & Verification Dossier
            </h3>
            <p className="text-xs text-zinc-400">
              Please double-check all information before submitting for Super Admin verification.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1A2333] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 text-xs">
          {/* Admin Info */}
          <div className="p-4 rounded-xl bg-[#151D2A] border border-[#222E42] space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-zinc-200">Registered Administrator</span>
              <span className="text-[10px] uppercase font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                Verified Account
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-zinc-300">
              <div>
                <span className="text-zinc-500 text-[11px] block">Full Name</span>
                <span>{user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Admin'}</span>
              </div>
              <div>
                <span className="text-zinc-500 text-[11px] block">Official Email</span>
                <span className="font-mono">{user?.email || 'admin@company.com'}</span>
              </div>
            </div>
          </div>

          {/* Company Info */}
          <div className="p-4 rounded-xl bg-[#151D2A] border border-[#222E42] space-y-3">
            <div className="flex items-center gap-2 font-semibold text-zinc-200">
              <Building2 className="w-4 h-4 text-[#00D2FF]" />
              <span>Company Information</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <div>
                <span className="text-zinc-500 text-[11px] block">Legal Name</span>
                <span className="text-white font-medium">{companyInfo.legalBusinessName || '-'}</span>
              </div>
              <div>
                <span className="text-zinc-500 text-[11px] block">Display Name</span>
                <span className="text-zinc-300">{companyInfo.displayName || '-'}</span>
              </div>
              <div>
                <span className="text-zinc-500 text-[11px] block">Corporate Website</span>
                <span className="text-[#00D2FF] truncate block">{companyInfo.website || '-'}</span>
              </div>
              <div>
                <span className="text-zinc-500 text-[11px] block">Company Size</span>
                <span className="text-zinc-300">{companyInfo.companySize || '-'}</span>
              </div>
              <div>
                <span className="text-zinc-500 text-[11px] block">Industry Sector</span>
                <span className="text-zinc-300">{companyInfo.industrySector || '-'}</span>
              </div>
            </div>
          </div>

          {/* Legal Details */}
          <div className="p-4 rounded-xl bg-[#151D2A] border border-[#222E42] space-y-3">
            <div className="flex items-center gap-2 font-semibold text-zinc-200">
              <Scale className="w-4 h-4 text-emerald-400" />
              <span>Legal & Corporate Credentials</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <div>
                <span className="text-zinc-500 text-[11px] block">Jurisdiction</span>
                <span className="text-zinc-300">India</span>
              </div>
              <div>
                <span className="text-zinc-500 text-[11px] block">Entity Structure</span>
                <span className="text-zinc-300">{legalDetails.legalEntityType || '-'}</span>
              </div>
              <div>
                <span className="text-zinc-500 text-[11px] block">Registration ID / CIN</span>
                <span className="text-white font-mono">
                  {(legalDetails as any).cinOrLlpin || (legalDetails as any).businessRegistrationNumber || '-'}
                </span>
              </div>
              <div>
                <span className="text-zinc-500 text-[11px] block">Compliance Email</span>
                <span className="text-zinc-300">{legalDetails.complianceEmail || '-'}</span>
              </div>
              <div>
                <span className="text-zinc-500 text-[11px] block">Corporate Phone</span>
                <span className="text-zinc-300">{legalDetails.corporatePhone || '-'}</span>
              </div>
              <div>
                <span className="text-zinc-500 text-[11px] block">Incorporation Date</span>
                <span className="text-zinc-300">{legalDetails.dateOfIncorporation || '-'}</span>
              </div>
            </div>
          </div>

          {/* Verification Documents */}
          <div className="p-4 rounded-xl bg-[#151D2A] border border-[#222E42] space-y-3">
            <div className="flex items-center gap-2 font-semibold text-zinc-200">
              <FileText className="w-4 h-4 text-cyan-400" />
              <span>Uploaded Verification Documents</span>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#0E131C] border border-[#1E2738]">
                <span className="text-zinc-300">Business Registration Certificate</span>
                <span className="text-emerald-400 font-mono text-[11px]">
                  {documents.businessRegistrationCert?.name || 'Missing'}
                </span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#0E131C] border border-[#1E2738]">
                <span className="text-zinc-300">Company Address Proof</span>
                <span className="text-emerald-400 font-mono text-[11px]">
                  {documents.companyAddressProof?.name || 'Missing'}
                </span>
              </div>
              {documents.taxRegistrationCert && (
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#0E131C] border border-[#1E2738]">
                  <span className="text-zinc-300">Tax Registration Certificate</span>
                  <span className="text-zinc-400 font-mono text-[11px]">
                    {documents.taxRegistrationCert.name}
                  </span>
                </div>
              )}
              {documents.authorizedSignatoryDoc && (
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#0E131C] border border-[#1E2738]">
                  <span className="text-zinc-300">Authorized Signatory Document</span>
                  <span className="text-zinc-400 font-mono text-[11px]">
                    {documents.authorizedSignatoryDoc.name}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Legal Declaration Checkbox */}
          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#101622] border border-[#232F45] cursor-pointer hover:border-[#00D2FF]/40 transition-colors">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 rounded border-zinc-700 text-[#00D2FF] focus:ring-[#00D2FF]"
            />
            <span className="text-xs text-zinc-300 leading-relaxed">
              I solemnly affirm that the information and legal documents submitted are authentic, current, and accurate. I confirm that I am duly authorized to register and represent{' '}
              <strong className="text-white">
                {companyInfo.legalBusinessName || 'this organization'}
              </strong>{' '}
              on Nexora.
            </span>
          </label>

          {submitError && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#232D3F] flex items-center justify-between bg-[#0E131C] rounded-b-2xl">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="border-[#283244] text-zinc-300 hover:bg-[#1A2230] text-xs px-4 py-2"
          >
            Go Back & Edit
          </Button>

          <Button
            type="button"
            onClick={handleFinalSubmit}
            disabled={!confirmed || isSubmitting}
            className="bg-gradient-to-r from-[#00D2FF] to-[#00F0FF] hover:opacity-90 text-black font-semibold text-xs px-6 py-2.5 rounded-lg flex items-center gap-2 shadow-lg shadow-[#00D2FF]/10 disabled:opacity-50"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{isSubmitting ? 'Submitting Application...' : 'Submit Organization for Verification'}</span>
          </Button>
        </div>
      </div>
    </div>
  );
};
