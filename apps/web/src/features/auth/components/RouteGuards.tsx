import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAppSelector } from '@/store/hooks';
import { AccountType } from '@/features/auth/types/auth.types';
import { getPostAuthRedirect, resolvePostAuthRedirect } from '@/features/auth/utils/authNavigation';
import { companyRegistrationApi } from '@/features/company/registration/api/companyRegistration.api';
import { CompanyStatus } from '@/features/company/registration/types/company-registration.types';

interface RouteGuardProps {
  children: React.ReactNode;
}

/**
 * CandidateRouteGuard:
 * Allows unauthenticated visitors or authenticated CANDIDATE users.
 * If an authenticated COMPANY user attempts to access candidate routes (e.g. root landing page),
 * it redirects them directly to their appropriate company stage.
 */
export const CandidateRouteGuard: React.FC<RouteGuardProps> = ({ children }) => {
  const { user, isAuthenticated, isLoading } = useAppSelector((state) => state.auth);
  const [companyTarget, setCompanyTarget] = React.useState<string | null>(null);
  const [isResolving, setIsResolving] = React.useState(false);
  const [resolveError, setResolveError] = React.useState(false);

  const isCompany = isAuthenticated && user?.accountType === AccountType.COMPANY;

  React.useEffect(() => {
    if (!isCompany || !user) return;
    let cancelled = false;

    const resolve = async () => {
      setIsResolving(true);
      setResolveError(false);
      try {
        const target = await resolvePostAuthRedirect(user);
        if (!cancelled) {
          setCompanyTarget(target);
        }
      } catch {
        if (!cancelled) {
          setResolveError(true);
        }
      } finally {
        if (!cancelled) {
          setIsResolving(false);
        }
      }
    };

    void resolve();
    return () => {
      cancelled = true;
    };
  }, [isCompany, user]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0A0D14] flex items-center justify-center text-zinc-400 font-mono text-xs">
        Authenticating session...
      </div>
    );
  }

  if (isAuthenticated && user?.accountType === AccountType.SUPER_ADMIN) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  if (isCompany) {
    if (resolveError) {
      return (
        <div className="min-h-screen bg-[#0A0D14] flex flex-col items-center justify-center gap-4 text-zinc-400">
          <p className="text-sm">Unable to verify your organization status.</p>
          <button
            onClick={() => window.location.reload()}
            className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black"
          >
            Retry
          </button>
        </div>
      );
    }

    if (isResolving || !companyTarget) {
      return (
        <div className="min-h-screen bg-[#0A0D14] flex items-center justify-center text-zinc-400 font-mono text-xs">
          Redirecting to your organization workspace...
        </div>
      );
    }

    return <Navigate to={companyTarget} replace />;
  }

  return <>{children}</>;
};

/**
 * CompanyRouteGuard:
 * Requires authentication and AccountType.COMPANY.
 * CANDIDATE users are deflected to '/'.
 * Unauthenticated visitors are redirected to '/login'.
 */
export const CompanyRouteGuard: React.FC<RouteGuardProps> = ({ children }) => {
  const location = useLocation();
  const { user, isAuthenticated, isLoading } = useAppSelector((state) => state.auth);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0A0D14] flex items-center justify-center text-zinc-400 font-mono text-xs">
        Authenticating organization credentials...
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (user.accountType !== AccountType.COMPANY) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

/**
 * ApprovedCompanyGuard:
 * Strictest guard for the Company Dashboard.
 * Requires:
 * 1. Authenticated
 * 2. AccountType.COMPANY
 * 3. Organization status === 'APPROVED'
 *
 * If organization is in DRAFT, PENDING_REVIEW, UNDER_REVIEW, REJECTED, RESUBMISSION_REQUIRED, or SUSPENDED,
 * access is strictly denied and redirected to the appropriate pending or status screen.
 */

export const ApprovedCompanyGuard: React.FC<RouteGuardProps> = ({ children }) => {
  const location = useLocation();
  const { user, isAuthenticated, isLoading } = useAppSelector((state) => state.auth);

  const [isChecking, setIsChecking] = React.useState(true);
  const [organizationStatus, setOrganizationStatus] =
    React.useState<CompanyStatus | null>(null);
  const [hasError, setHasError] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;

    const checkOrganization = async () => {
      if (!isAuthenticated || user?.accountType !== AccountType.COMPANY) {
        setIsChecking(false);
        return;
      }

      try {
        setIsChecking(true);
        setHasError(false);

        const status =
          await companyRegistrationApi.fetchMyOrganizationStatus();

        if (!cancelled) {
          setOrganizationStatus(status);
        }
      } catch {
        if (!cancelled) {
          setHasError(true);
        }
      } finally {
        if (!cancelled) {
          setIsChecking(false);
        }
      }
    };

    if (!isLoading) {
      void checkOrganization();
    }

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, isLoading, user?.accountType]);

  if (isLoading || isChecking) {
    return (
      <div className="min-h-screen bg-[#0A0D14] flex items-center justify-center text-zinc-400 font-mono text-xs">
        Checking enterprise verification status...
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (user.accountType !== AccountType.COMPANY) {
    return <Navigate to="/" replace />;
  }

  if (hasError || !organizationStatus) {
    return (
      <div className="min-h-screen bg-[#0A0D14] flex flex-col items-center justify-center gap-4 text-zinc-400">
        <p>Unable to verify your company status.</p>
        <button
          onClick={() => window.location.reload()}
          className="rounded-lg bg-white px-4 py-2 text-black"
        >
          Retry
        </button>
      </div>
    );
  }

  if (organizationStatus !== 'APPROVED') {
    return (
      <Navigate
        to={getPostAuthRedirect(user, organizationStatus)}
        replace
      />
    );
  }

  return <>{children}</>;
};
