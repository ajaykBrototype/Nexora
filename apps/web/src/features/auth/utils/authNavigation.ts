import axios from 'axios';
import { AccountType, User } from '../types/auth.types';
import { companyRegistrationApi } from '@/features/company/registration/api/companyRegistration.api';
import { CompanyStatus } from '@/features/company/registration/types/company-registration.types';

/**
 * Maps an authoritative CompanyStatus to its corresponding company route.
 */
export const getCompanyRouteForStatus = (status: CompanyStatus): string => {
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
      return '/company/pending-verification';
    case 'SUSPENDED':
      return '/company/registration-status';
    default:
      return '/company/onboarding';
  }
};

/**
 * Synchronous redirect helper when status is already known (e.g. from ApprovedCompanyGuard).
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

  if (user.accountType === AccountType.SUPER_ADMIN) {
    return '/admin/dashboard';
  }

  if (user.accountType === AccountType.COMPANY) {
    const status: CompanyStatus = overrideStatus || 'DRAFT';
    return getCompanyRouteForStatus(status);
  }

  return '/';
};

/**
 * Authoritative async redirect resolver.
 * For COMPANY users, fetches the live organization status from the Organization Service
 * instead of relying on sessionStorage or localStorage.
 */
export const resolvePostAuthRedirect = async (
  user: User | null | undefined,
): Promise<string> => {
  if (!user) {
    return '/login';
  }

  if (user.accountType === AccountType.CANDIDATE) {
    return '/';
  }

  if (user.accountType === AccountType.SUPER_ADMIN) {
    return '/admin/dashboard';
  }

  if (user.accountType === AccountType.COMPANY) {
    try {
      const status = await companyRegistrationApi.fetchMyOrganizationStatus();
      return getCompanyRouteForStatus(status);
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        // User has not created an organization yet
        return '/company/onboarding';
      }
      throw err;
    }
  }

  return '/';
};
