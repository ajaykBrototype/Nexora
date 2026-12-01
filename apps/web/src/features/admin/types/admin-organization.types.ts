export type OrganizationStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'RESUBMISSION_REQUIRED'
  | 'SUSPENDED';

export type OrganizationDocumentType =
  | 'BUSINESS_REGISTRATION_CERTIFICATE'
  | 'TAX_REGISTRATION_CERTIFICATE'
  | 'COMPANY_ADDRESS_PROOF'
  | 'AUTHORIZED_SIGNATORY_DOCUMENT';

export interface AdminOrganizationListItem {
  id: string;
  legalName: string | null;
  displayName: string | null;
  website: string | null;
  status: OrganizationStatus;
  companySize: string | null;
  industry: string | null;
  countryCode: string | null;
  entityType: string | null;
  registrationNumber: string | null;
  ownerId: string | null;
  documentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOrganizationStats {
  total: number;
  pendingReview: number;
  underReview: number;
  approved: number;
  rejected: number;
  resubmissionRequired: number;
  draft: number;
}

export interface AdminOrganizationDocument {
  id: string;
  documentType: OrganizationDocumentType;
  status: string;
  originalName: string;
  mimeType: string;
  fileSize: string;
  uploadedBy: string;
  rejectionReason: string | null;
  createdAt: string;
}

export interface AdminOrganizationReview {
  id: string;
  decision: string;
  remarks: string | null;
  reviewerId: string;
  reviewedAt: string;
}

export interface AdminOrganizationDetails {
  id: string;
  legalName: string | null;
  displayName: string | null;
  website: string | null;
  logoUrl: string | null;
  companySize: string | null;
  industry: string | null;
  status: OrganizationStatus;
  createdAt: string;
  updatedAt: string;
  legalDetails: {
    id: string;
    countryCode: string;
    entityType: string;
    registrationNumber: string | null;
    cin: string | null;
    llpin: string | null;
    gstin: string | null;
    taxIdentifier: string | null;
    incorporationDate: string | null;
    registeredAddressLine1: string | null;
    registeredAddressLine2: string | null;
    city: string | null;
    stateProvince: string | null;
    postalCode: string | null;
  } | null;
  documents: AdminOrganizationDocument[];
  reviews: AdminOrganizationReview[];
  members: Array<{
    id: string;
    identityUserId: string;
    role: string;
  }>;
}

export interface AdminListOrganizationsResponse {
  data: AdminOrganizationListItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface AdminListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
}
