import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { CompanyDocumentUpload } from './CompanyDocumentUpload';
import {
  CompanyVerificationDocuments,
} from '../types/company-registration.types';
import { companyRegistrationApi } from '../api/companyRegistration.api';

interface CompanyDocumentsFormProps {
  initialDocuments: CompanyVerificationDocuments;
  onNext: (docs: CompanyVerificationDocuments) => void;
  onBack: () => void;
}

interface DocumentErrors {
  businessRegistrationCert?: string;
  companyAddressProof?: string;
}

export const CompanyDocumentsForm: React.FC<CompanyDocumentsFormProps> = ({
  initialDocuments,
  onNext,
  onBack,
}) => {
  const [documents, setDocuments] = useState<CompanyVerificationDocuments>(initialDocuments);
  const [errors, setErrors] = useState<DocumentErrors>({});

  const handleUpload = async (docType: keyof CompanyVerificationDocuments, file: File) => {
    setErrors((prev) => ({
      ...prev,
      [docType]: undefined,
    }));
    const meta = await companyRegistrationApi.uploadDocument(docType, file);
    setDocuments((prev) => ({
      ...prev,
      [docType]: meta,
    }));
  };

  const handleRemove = async (docType: keyof CompanyVerificationDocuments) => {
    await companyRegistrationApi.removeDocument(docType);
    setDocuments((prev) => ({
      ...prev,
      [docType]: null,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: DocumentErrors = {};

    if (!documents.businessRegistrationCert) {
      newErrors.businessRegistrationCert = 'Please upload your official Business Registration Certificate.';
    }
    if (!documents.companyAddressProof) {
      newErrors.companyAddressProof = 'Please upload a valid Company Address Proof document.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    onNext(documents);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-1">
        <h3 className="text-lg font-semibold text-white">3. Company Verification Documents</h3>
        <p className="text-xs text-zinc-400">
          Upload statutory credentials to verify your business identity and unlock enterprise hiring capabilities.
        </p>
      </div>

      <div className="space-y-4">
        <CompanyDocumentUpload
          label="Business Registration Certificate"
          description="State Certificate of Incorporation, Registry Filing, or Articles of Association."
          required
          document={documents.businessRegistrationCert}
          error={errors.businessRegistrationCert}
          onUpload={(f) => handleUpload('businessRegistrationCert', f)}
          onRemove={() => handleRemove('businessRegistrationCert')}
        />

        <CompanyDocumentUpload
          label="Tax Registration Certificate"
          description="IRS EIN Confirmation Letter, GST Certificate, or National Tax ID record."
          document={documents.taxRegistrationCert}
          onUpload={(f) => handleUpload('taxRegistrationCert', f)}
          onRemove={() => handleRemove('taxRegistrationCert')}
        />

        <CompanyDocumentUpload
          label="Company Address Proof"
          description="Official utility bill, lease agreement, or active commercial bank statement."
          required
          document={documents.companyAddressProof}
          error={errors.companyAddressProof}
          onUpload={(f) => handleUpload('companyAddressProof', f)}
          onRemove={() => handleRemove('companyAddressProof')}
        />

        <CompanyDocumentUpload
          label="Authorized Signatory Document"
          description="Board resolution or Power of Attorney confirming authority to act for the organization."
          document={documents.authorizedSignatoryDoc}
          onUpload={(f) => handleUpload('authorizedSignatoryDoc', f)}
          onRemove={() => handleRemove('authorizedSignatoryDoc')}
        />
      </div>

      {/* Security Banner */}
      <div className="p-3.5 rounded-xl bg-[#101622] border border-[#1C2638] flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        <div className="space-y-0.5 text-xs">
          <p className="text-zinc-200 font-medium">Enterprise Document Security</p>
          <p className="text-zinc-400 text-[11px]">
            All submitted credentials are encrypted at rest with AES-256 and reviewed exclusively by Super Admin compliance officers. Documents will never be publicly exposed.
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="pt-4 flex items-center justify-between">
        <Button
          type="button"
          onClick={onBack}
          variant="outline"
          className="border-[#283244] text-zinc-300 hover:bg-[#1A2230] text-xs px-5 py-2.5 rounded-lg flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Legal Details</span>
        </Button>

        <Button
          type="submit"
          className="bg-gradient-to-r from-[#00D2FF] to-[#00F0FF] hover:opacity-90 text-black font-semibold text-xs px-6 py-2.5 rounded-lg flex items-center gap-2"
        >
          <span>Review & Submit Organization</span>
          <CheckCircle2 className="w-4 h-4" />
        </Button>
      </div>
    </form>
  );
};
