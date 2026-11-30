import { createBrowserRouter, Navigate } from 'react-router-dom';
import { LandingPage } from '@/features/landing';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { VerifyEmailPage } from '@/features/auth/pages/VerifyEmailPage';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { GoogleCallbackPage } from '@/features/auth/pages/GoogleCallbackPage';
import { CompanyRegisterPage } from '@/features/company/registration/pages/CompanyRegisterPage';
import { CompanyOnboardingPage } from '@/features/company/registration/pages/CompanyOnboardingPage';
import { CompanyPendingPage } from '@/features/company/registration/pages/CompanyPendingPage';
import { CompanyStatusPage } from '@/features/company/registration/pages/CompanyStatusPage';
import { CompanyDashboardPage } from '@/features/company/registration/pages/CompanyDashboardPage';

import {
  CandidateRouteGuard,
  CompanyRouteGuard,
  ApprovedCompanyGuard,
} from '@/features/auth/components/RouteGuards';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <LandingPage />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/auth/google/callback',
    element: <GoogleCallbackPage />,
  },
  {
    path: '/register',
    element: (
      <CandidateRouteGuard>
        <RegisterPage />
      </CandidateRouteGuard>
    ),
  },
  {
    path: '/company/register',
    element: <CompanyRegisterPage />,
  },
  {
    path: '/company/onboarding',
    element: (
      <CompanyRouteGuard>
        <CompanyOnboardingPage />
      </CompanyRouteGuard>
    ),
  },
  {
    path: '/company/pending-verification',
    element: (
      <CompanyRouteGuard>
        <CompanyPendingPage />
      </CompanyRouteGuard>
    ),
  },
  {
    path: '/company/registration-status',
    element: (
      <CompanyRouteGuard>
        <CompanyStatusPage />
      </CompanyRouteGuard>
    ),
  },
  {
    path: '/company/dashboard',
    element: (
      <ApprovedCompanyGuard>
        <CompanyDashboardPage />
      </ApprovedCompanyGuard>
    ),
  },
  {
    path: '/verify-email',
    element: <VerifyEmailPage />,
  },
  {
    path: '/company/verify-email',
    element: <VerifyEmailPage />,
  },
  {
    path: '/forgot-password',
    element: <ForgotPasswordPage />,
  },
  {
    path: '/reset-password',
    element: <ResetPasswordPage />,
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);
