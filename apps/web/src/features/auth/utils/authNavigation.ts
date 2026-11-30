import { AccountType, User } from '../types/auth.types';
import { companyRegistrationApi } from '@/features/company/registration/api/companyRegistration.api';
import { CompanyStatus } from '@/features/company/registration/types/company-registration.types';

/**
 * Determines the target route for an authenticated user based on:
 * 1. accountType (CANDIDATE vs COMPANY)
 * 2. Organization registration/approval status for COMPANY accounts
 *
 * NOTE ON BACKEND INTEGRATION:
 * The Organization Service backend is pending deployment. Status is currently read
 * from the client-side registration API abstraction. Once Organization Service endpoints
 * are live, this helper will fetch the verified status from the backend API.
 */
export const getPostAuthRedirect = (
  user: User | null | undefined,
  overrideStatus?: CompanyStatus,
): string => {
  if (!user) {
    return '/login';
  }

  if (user.accountType === AccountType.CANDIDATE) {
    return '/';
  }

  if (user.accountType === AccountType.COMPANY) {
    const status: CompanyStatus =
      overrideStatus || companyRegistrationApi.getDraft().status || 'DRAFT';

    switch (status) {
      case 'DRAFT':
        return '/company/onboarding';

      case 'PENDING_REVIEW':
        return '/company/pending-verification';

      case 'UNDER_REVIEW':
        return '/company/registration-status';

      case 'APPROVED':
        return '/company/dashboard';

      case 'REJECTED':
        return '/company/registration-status';

      case 'RESUBMISSION_REQUIRED':
        return '/company/onboarding';

      case 'SUSPENDED':
        return '/company/registration-status';

      default:
        return '/company/onboarding';
    }
  }

  return '/';
};
