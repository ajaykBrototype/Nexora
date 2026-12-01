export type CompanyStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'RESUBMISSION_REQUIRED'
  | 'SUSPENDED';

export type CountryCode = 'IN' | 'US' | 'OTHER';

export interface CompanyInformation {
  legalBusinessName: string;
  displayName: string;
  website: string;
  companySize: string;
  industrySector: string;
  logoUrl?: string;
  logoFileName?: string;
}

export interface LegalDetailsIndia {
  country?: 'IN';
  cinOrLlpin: string;
  gstin?: string;
  dateOfIncorporation: string;
  legalEntityType: string;
  registeredOfficeAddress: string;
  state: string;
  city: string;
  pinCode: string;
  complianceEmail: string;
  corporatePhone: string;
}

export type CompanyLegalDetails = LegalDetailsIndia;

export type DocumentReviewStatus =
  | 'UPLOADED_PENDING_REVIEW'
  | 'VERIFIED'
  | 'REJECTED'
  | 'RESUBMISSION_REQUIRED';

export interface UploadedDocumentMeta {
  id: string;
  name: string;
  size: number;
  type: string;
  uploadedAt: string;
  status: DocumentReviewStatus;
  fileUrl?: string;
}

export interface CompanyVerificationDocuments {
  businessRegistrationCert: UploadedDocumentMeta | null;
  taxRegistrationCert: UploadedDocumentMeta | null;
  companyAddressProof: UploadedDocumentMeta | null;
  authorizedSignatoryDoc: UploadedDocumentMeta | null;
}

export interface CompanyRegistrationDraft {
  companyInfo: CompanyInformation;
  legalDetails: CompanyLegalDetails;
  documents: CompanyVerificationDocuments;
  status: CompanyStatus;
  currentStep: number;
  submittedAt?: string;
  confirmedAuthorized?: boolean;
  latestReview?: {
    decision: string;
    remarks: string | null;
    reviewedAt: string;
  } | null;
}
