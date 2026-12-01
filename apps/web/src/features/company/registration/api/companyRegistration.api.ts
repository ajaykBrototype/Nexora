import axios from 'axios';
import { apiClient } from '@/services/api/axios';
import {
  CompanyInformation,
  CompanyLegalDetails,
  CompanyVerificationDocuments,
  CompanyRegistrationDraft,
  UploadedDocumentMeta,
  CompanyStatus,
} from '../types/company-registration.types';

const ORG_API_BASE_URL =
  import.meta.env.VITE_ORGANIZATION_API_BASE_URL || 'http://localhost:3002/api/v1';

const DRAFT_STORAGE_KEY = 'nexora_company_onboarding_draft';

const ENTITY_TYPE_MAP: Record<string, string> = {
  'Private Limited Company (Pvt Ltd)': 'PRIVATE_LIMITED',
  'Public Limited Company': 'PUBLIC_LIMITED',
  'Limited Liability Partnership (LLP)': 'LLP',
  'Partnership Firm': 'PARTNERSHIP',
  'Sole Proprietorship': 'SOLE_PROPRIETORSHIP',
  Corporation: 'CORPORATION',
  'Non-Profit / NGO': 'NON_PROFIT',
  PRIVATE_LIMITED: 'PRIVATE_LIMITED',
  PUBLIC_LIMITED: 'PUBLIC_LIMITED',
  LLP: 'LLP',
  PARTNERSHIP: 'PARTNERSHIP',
  SOLE_PROPRIETORSHIP: 'SOLE_PROPRIETORSHIP',
  CORPORATION: 'CORPORATION',
  NON_PROFIT: 'NON_PROFIT',
  OTHER: 'OTHER',
};

const REVERSE_ENTITY_TYPE_MAP: Record<string, string> = {
  PRIVATE_LIMITED: 'Private Limited Company (Pvt Ltd)',
  PUBLIC_LIMITED: 'Public Limited Company',
  LLP: 'Limited Liability Partnership (LLP)',
  PARTNERSHIP: 'Partnership Firm',
  SOLE_PROPRIETORSHIP: 'Sole Proprietorship',
  CORPORATION: 'Corporation',
  NON_PROFIT: 'Non-Profit / NGO',
  OTHER: 'Other',
};

interface BackendLegalDetail {
  countryCode: string;
  entityType: string;
  registrationNumber?: string | null;
  cin?: string | null;
  llpin?: string | null;
  gstin?: string | null;
  taxIdentifier?: string | null;
  incorporationDate?: string | null;
  registeredAddressLine1?: string | null;
  city?: string | null;
  stateProvince?: string | null;
  postalCode?: string | null;
}

interface BackendOrganization {
  id: string;
  legalName: string | null;
  displayName: string | null;
  website: string | null;
  companySize: string | null;
  industry: string | null;
  logoUrl: string | null;
  status: CompanyStatus;
  legalDetails?: BackendLegalDetail | null;
  latestReview?: {
    decision: string;
    remarks: string | null;
    reviewedAt: string;
  } | null;
  updatedAt?: string;
  createdAt?: string;
}

const DOC_TYPE_TO_BACKEND: Record<keyof CompanyVerificationDocuments, string> = {
  businessRegistrationCert: 'BUSINESS_REGISTRATION_CERTIFICATE',
  taxRegistrationCert: 'TAX_REGISTRATION_CERTIFICATE',
  companyAddressProof: 'COMPANY_ADDRESS_PROOF',
  authorizedSignatoryDoc: 'AUTHORIZED_SIGNATORY_DOCUMENT',
};

const BACKEND_TO_DOC_TYPE: Record<string, keyof CompanyVerificationDocuments> = {
  BUSINESS_REGISTRATION_CERTIFICATE: 'businessRegistrationCert',
  TAX_REGISTRATION_CERTIFICATE: 'taxRegistrationCert',
  COMPANY_ADDRESS_PROOF: 'companyAddressProof',
  AUTHORIZED_SIGNATORY_DOCUMENT: 'authorizedSignatoryDoc',
};

interface BackendDocument {
  id: string;
  documentType: string;
  status: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
}

export const getBlankDraft = (): CompanyRegistrationDraft => ({
  companyInfo: {
    legalBusinessName: '',
    displayName: '',
    website: '',
    companySize: '',
    industrySector: '',
    logoUrl: '',
    logoFileName: '',
  },
  legalDetails: {
    country: 'IN',
    cinOrLlpin: '',
    gstin: '',
    dateOfIncorporation: '',
    legalEntityType: '',
    registeredOfficeAddress: '',
    state: '',
    city: '',
    pinCode: '',
    complianceEmail: '',
    corporatePhone: '',
  },
  documents: {
    businessRegistrationCert: null,
    taxRegistrationCert: null,
    companyAddressProof: null,
    authorizedSignatoryDoc: null,
  },
  status: 'DRAFT',
  currentStep: 1,
  confirmedAuthorized: false,
});

function mapBackendOrgToDraft(
  org: BackendOrganization,
  existingDraft: CompanyRegistrationDraft,
): CompanyRegistrationDraft {
  const legal = org.legalDetails;
  const incorporationDate = legal?.incorporationDate
    ? String(legal.incorporationDate).slice(0, 10)
    : '';

  return {
    ...existingDraft,
    status: org.status,
    submittedAt: org.updatedAt || existingDraft.submittedAt,
    latestReview: org.latestReview || null,
    companyInfo: {
      ...existingDraft.companyInfo,
      legalBusinessName: org.legalName ?? '',
      displayName: org.displayName ?? '',
      website: org.website ?? '',
      companySize: org.companySize ?? '',
      industrySector: org.industry ?? '',
      logoUrl: org.logoUrl ?? '',
    },
    legalDetails: legal
      ? {
          ...existingDraft.legalDetails,
          country: 'IN',
          legalEntityType:
            REVERSE_ENTITY_TYPE_MAP[legal.entityType] || legal.entityType || '',
          cinOrLlpin:
            legal.registrationNumber || legal.cin || legal.llpin || '',
          gstin: legal.gstin ?? '',
          dateOfIncorporation: incorporationDate,
          registeredOfficeAddress: legal.registeredAddressLine1 ?? '',
          state: legal.stateProvince ?? '',
          city: legal.city ?? '',
          pinCode: legal.postalCode ?? '',
        }
      : existingDraft.legalDetails,
    currentStep: legal ? Math.max(existingDraft.currentStep, 3) : Math.max(existingDraft.currentStep, 2),
  };
}

export const companyRegistrationApi = {
  getDraft(): CompanyRegistrationDraft {
    try {
      const data = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {
      console.warn('Failed to read draft from sessionStorage', e);
    }
    return getBlankDraft();
  },

  saveDraft(draft: CompanyRegistrationDraft): void {
    try {
      sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch (e) {
      console.warn('Failed to save draft to sessionStorage', e);
    }
  },

  clearDraft(): void {
    try {
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch (e) {
      console.warn('Failed to clear draft from sessionStorage', e);
    }
  },

  setCurrentStep(step: number): void {
    const draft = this.getDraft();
    draft.currentStep = step;
    this.saveDraft(draft);
  },

  async fetchMyOrganizationStatus(): Promise<CompanyStatus> {
  const response = await apiClient.get<BackendOrganization>(
    '/organizations/me',
    {
      baseURL: ORG_API_BASE_URL,
    },
  );

  return response.data.status;
},

  async fetchMyOrganization(): Promise<CompanyRegistrationDraft | null> {
    try {
      const response = await apiClient.get<BackendOrganization>('/organizations/me', {
        baseURL: ORG_API_BASE_URL,
      });
      const draft = mapBackendOrgToDraft(response.data, this.getDraft());

      try {
        const docsResponse = await apiClient.get<BackendDocument[]>(
          '/organizations/me/documents',
          { baseURL: ORG_API_BASE_URL },
        );
        const mappedDocs: CompanyVerificationDocuments = {
          businessRegistrationCert: null,
          taxRegistrationCert: null,
          companyAddressProof: null,
          authorizedSignatoryDoc: null,
        };
        for (const doc of docsResponse.data) {
          const key = BACKEND_TO_DOC_TYPE[doc.documentType];
          if (key) {
            mappedDocs[key] = {
              id: doc.id,
              name: doc.originalName,
              size: doc.fileSize,
              type: doc.mimeType,
              uploadedAt: doc.createdAt,
              status:
                doc.status === 'APPROVED'
                  ? 'VERIFIED'
                  : doc.status === 'REJECTED'
                    ? 'REJECTED'
                    : doc.status === 'REPLACEMENT_REQUIRED'
                      ? 'RESUBMISSION_REQUIRED'
                      : 'UPLOADED_PENDING_REVIEW',
            };
          }
        }
        draft.documents = mappedDocs;
      } catch {
        // Keep existing docs if list fails
      }

      this.saveDraft(draft);
      return draft;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        return null;
      }
      throw error;
    }
  },

  async updateCompanyInfo(
    info: CompanyInformation,
    hasExistingOrganization: boolean,
  ): Promise<CompanyRegistrationDraft> {
    const rawWebsite = info.website?.trim();
    const normalizedWebsite = rawWebsite
      ? /^https?:\/\//i.test(rawWebsite)
        ? rawWebsite
        : `https://${rawWebsite}`
      : undefined;

    const payload = {
      legalName: info.legalBusinessName.trim(),
      ...(info.displayName?.trim() ? { displayName: info.displayName.trim() } : {}),
      ...(normalizedWebsite ? { website: normalizedWebsite } : {}),
      ...(info.companySize?.trim() ? { companySize: info.companySize.trim() } : {}),
      ...(info.industrySector?.trim() ? { industry: info.industrySector.trim() } : {}),
    };

    const response = hasExistingOrganization
      ? await apiClient.patch<BackendOrganization>('/organizations/me/profile', payload, {
          baseURL: ORG_API_BASE_URL,
        })
      : await apiClient.post<BackendOrganization>('/organizations', payload, {
          baseURL: ORG_API_BASE_URL,
        });

    const draft = this.getDraft();
    draft.companyInfo = {
      ...info,
      legalBusinessName: response.data.legalName ?? info.legalBusinessName,
      displayName: response.data.displayName ?? info.displayName,
      website: response.data.website ?? info.website,
      companySize: response.data.companySize ?? info.companySize,
      industrySector: response.data.industry ?? info.industrySector,
    };
    draft.status = response.data.status;
    draft.currentStep = Math.max(draft.currentStep, 2);
    this.saveDraft(draft);
    return draft;
  },

  async updateLegalDetails(legal: CompanyLegalDetails): Promise<CompanyRegistrationDraft> {
    const entityType = ENTITY_TYPE_MAP[legal.legalEntityType] || 'OTHER';
    const regNumber = legal.cinOrLlpin.trim();

    const payload = {
      countryCode: (legal.country || 'IN').toUpperCase(),
      entityType,
      ...(regNumber ? { registrationNumber: regNumber } : {}),
      ...(entityType === 'LLP' && regNumber ? { llpin: regNumber } : {}),
      ...((entityType === 'PRIVATE_LIMITED' || entityType === 'PUBLIC_LIMITED') && regNumber
        ? { cin: regNumber }
        : {}),
      ...(legal.gstin?.trim() ? { gstin: legal.gstin.trim() } : {}),
      ...(legal.dateOfIncorporation
        ? { incorporationDate: legal.dateOfIncorporation }
        : {}),
      ...(legal.registeredOfficeAddress?.trim()
        ? { registeredAddressLine1: legal.registeredOfficeAddress.trim() }
        : {}),
      ...(legal.state?.trim() ? { stateProvince: legal.state.trim() } : {}),
      ...(legal.city?.trim() ? { city: legal.city.trim() } : {}),
      ...(legal.pinCode?.trim() ? { postalCode: legal.pinCode.trim() } : {}),
    };

    await apiClient.patch('/organizations/me/legal-details', payload, {
      baseURL: ORG_API_BASE_URL,
    });

    const draft = this.getDraft();
    draft.legalDetails = legal;
    draft.currentStep = Math.max(draft.currentStep, 3);
    this.saveDraft(draft);
    return draft;
  },

  async uploadDocument(
    docType: keyof CompanyVerificationDocuments,
    file: File,
  ): Promise<UploadedDocumentMeta> {
    const formData = new FormData();
    formData.append('documentType', DOC_TYPE_TO_BACKEND[docType]);
    formData.append('file', file);

    const response = await apiClient.post<BackendDocument>(
      '/organizations/me/documents',
      formData,
      {
        baseURL: ORG_API_BASE_URL,
        headers: { 'Content-Type': 'multipart/form-data' },
      },
    );

    const meta: UploadedDocumentMeta = {
      id: response.data.id,
      name: response.data.originalName,
      size: response.data.fileSize,
      type: response.data.mimeType,
      uploadedAt: response.data.createdAt,
      status: 'UPLOADED_PENDING_REVIEW',
    };

    const draft = this.getDraft();
    draft.documents[docType] = meta;
    this.saveDraft(draft);
    return meta;
  },

  async removeDocument(docType: keyof CompanyVerificationDocuments): Promise<{ success: boolean }> {
    const draft = this.getDraft();
    const existing = draft.documents[docType];
    if (existing?.id) {
      await apiClient.delete(`/organizations/me/documents/${existing.id}`, {
        baseURL: ORG_API_BASE_URL,
      });
    }
    draft.documents[docType] = null;
    this.saveDraft(draft);
    return { success: true };
  },

  async submitRegistration(confirmedAuthorized: boolean): Promise<{
    success: boolean;
    status: CompanyStatus;
    submittedAt: string;
  }> {
    const response = await apiClient.post<{
      id: string;
      status: CompanyStatus;
      submittedAt: string;
    }>('/organizations/me/submit', undefined, {
      baseURL: ORG_API_BASE_URL,
    });

    const draft = this.getDraft();
    draft.status = response.data.status;
    draft.submittedAt = response.data.submittedAt;
    draft.confirmedAuthorized = confirmedAuthorized;
    this.saveDraft(draft);
    return {
      success: true,
      status: response.data.status,
      submittedAt: response.data.submittedAt,
    };
  },
};
