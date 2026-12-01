import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Building2 } from 'lucide-react';
import { CompanyProgress } from '../components/CompanyProgress';
import { CompanySummary } from '../components/CompanySummary';
import { CompanyInformationForm } from '../components/CompanyInformationForm';
import { CompanyLegalForm } from '../components/CompanyLegalForm';
import { CompanyDocumentsForm } from '../components/CompanyDocumentsForm';
import { CompanyReviewModal } from '../components/CompanyReviewModal';
import { companyRegistrationApi, getBlankDraft } from '../api/companyRegistration.api';
import {
  CompanyRegistrationDraft,
  CompanyInformation,
  CompanyLegalDetails,
  CompanyVerificationDocuments,
} from '../types/company-registration.types';
import { useAppSelector } from '@/store/hooks';
import { AccountType } from '@/features/auth/types/auth.types';

export const CompanyOnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const requestedStep = (location.state as { step?: number } | null)?.step;
  const { user, isAuthenticated } = useAppSelector((state) => state.auth);

  const [draft, setDraft] = useState<CompanyRegistrationDraft>(() => getBlankDraft());
  const [hasExistingOrganization, setHasExistingOrganization] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isReviewOpen, setIsReviewOpen] = useState(false);

  // Guard: if not authenticated or not a company account, redirect appropriately
  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: '/company/onboarding' } });
      return;
    }
    if (user && user.accountType !== AccountType.COMPANY) {
      navigate('/', { replace: true });
      return;
    }

    let cancelled = false;
    const loadOrganization = async () => {
      setIsLoading(true);
      setApiError(null);
      try {
        const loadedDraft = await companyRegistrationApi.fetchMyOrganization();
        if (cancelled) return;

        if (loadedDraft) {
          setHasExistingOrganization(true);
          setDraft(loadedDraft);
          setCurrentStep(requestedStep || loadedDraft.currentStep || 1);
          if (
            loadedDraft.status !== 'DRAFT' &&
            loadedDraft.status !== 'RESUBMISSION_REQUIRED'
          ) {
            navigate('/company/pending-verification', { replace: true });
          }
        } else {
          setHasExistingOrganization(false);
          const localDraft = companyRegistrationApi.getDraft();
          setDraft({ ...localDraft, status: 'DRAFT' });
          setCurrentStep(localDraft.currentStep || 1);
        }
      } catch (err) {
        if (cancelled) return;
        const msg = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string } | undefined)?.message ||
            err.message
          : 'Failed to load organization profile';
        setApiError(Array.isArray(msg) ? msg.join(', ') : msg);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadOrganization();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user, navigate]);

  const handleStep1Complete = async (info: CompanyInformation) => {
    setIsSaving(true);
    setApiError(null);
    try {
      const updated = await companyRegistrationApi.updateCompanyInfo(
        info,
        hasExistingOrganization,
      );
      setHasExistingOrganization(true);
      setDraft(updated);
      setCurrentStep(2);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string } | undefined)?.message ||
          err.message
        : 'Failed to save company information';
      setApiError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleStep2Complete = async (legal: CompanyLegalDetails) => {
    setIsSaving(true);
    setApiError(null);
    try {
      const updated = await companyRegistrationApi.updateLegalDetails(legal);
      setDraft(updated);
      setCurrentStep(3);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string } | undefined)?.message ||
          err.message
        : 'Failed to save legal details';
      setApiError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleStep3Complete = (docs: CompanyVerificationDocuments) => {
    const updated = companyRegistrationApi.getDraft();
    updated.documents = docs;
    setDraft(updated);
    setIsReviewOpen(true);
  };

  const handleFinalSubmit = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setApiError(null);
    try {
      await companyRegistrationApi.submitRegistration(true);
      navigate('/company/pending-verification', { replace: true });
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string } | undefined)?.message ||
          err.message
        : 'Failed to submit organization for verification';
      setApiError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0D14] text-zinc-100 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#1E2638]">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00D2FF]/10 text-[#00D2FF] border border-[#00D2FF]/20 text-xs font-mono">
              <Building2 className="w-3.5 h-3.5" />
              <span>ENTERPRISE TRUST ONBOARDING</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Register Your Organization
            </h1>
            <p className="text-xs text-zinc-400">
              Institutional-grade verification for talent acquisition and recruitment compliance.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-zinc-400 font-mono">
              Role: <strong className="text-white">Company Admin</strong>
            </span>
          </div>
        </div>

        {/* Step Progress Bar */}
        <CompanyProgress currentStep={currentStep} />

        {isSaving && (
          <div className="p-3 rounded-xl bg-[#00D2FF]/10 border border-[#00D2FF]/20 text-[#00D2FF] text-xs">
            Saving organization details...
          </div>
        )}

        {apiError && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
            {apiError}
          </div>
        )}

        {isLoading ? (
          <div className="bg-[#121721] border border-[#212936] rounded-2xl p-8 text-center text-sm text-zinc-400">
            Loading organization profile...
          </div>
        ) : (
        /* 2-Column Main Workspace */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Summary and Status Cards (4 cols) */}
          <div className="lg:col-span-4 order-2 lg:order-1">
            <CompanySummary
              draft={draft}
              currentStep={currentStep}
              onNavigateStep={(s) => setCurrentStep(s)}
            />
          </div>

          {/* Right Column: Active Step Form (8 cols) */}
          <div className="lg:col-span-8 order-1 lg:order-2 bg-[#121721] border border-[#212936] rounded-2xl p-6 sm:p-8 shadow-xl">
            {currentStep === 1 && (
              <CompanyInformationForm
                initialValues={draft.companyInfo}
                onNext={handleStep1Complete}
              />
            )}

            {currentStep === 2 && (
              <CompanyLegalForm
                initialValues={draft.legalDetails}
                onNext={handleStep2Complete}
                onBack={() => setCurrentStep(1)}
              />
            )}

            {currentStep === 3 && (
              <CompanyDocumentsForm
                initialDocuments={draft.documents}
                onNext={handleStep3Complete}
                onBack={() => setCurrentStep(2)}
              />
            )}
          </div>
        </div>
        )}
      </div>

      {/* Final Pre-Submission Review Modal */}
      <CompanyReviewModal
        isOpen={isReviewOpen}
        draft={draft}
        onClose={() => setIsReviewOpen(false)}
        onSubmit={handleFinalSubmit}
      />
    </div>
  );
};
