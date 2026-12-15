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
import { JobsManagementPage } from '@/features/jobs/pages/JobsManagementPage';
import { CreateJobPage } from '@/features/jobs/pages/CreateJobPage';
import { RecruiterApplicationsOverviewPage } from '@/features/jobs/pages/RecruiterApplicationsOverviewPage';
import { RecruiterJobApplicationsPage } from '@/features/jobs/pages/RecruiterJobApplicationsPage';
import { RecruiterApplicationDetailPage } from '@/features/jobs/pages/RecruiterApplicationDetailPage';
import { CompanyTeamPage } from '@/features/company/team/pages/CompanyTeamPage';
import { RecruiterInvitationPage } from '@/features/company/team/pages/RecruiterInvitationPage';
import { JobDetailsPage } from '@/features/jobs/pages/JobDetailsPage';
import { CandidateDashboardPage } from '@/features/candidate/pages/CandidateDashboardPage';
import { CandidateJobDetailsPage } from '@/features/candidate/pages/CandidateJobDetailsPage';
import { CandidateProfilePage } from '@/features/candidate/pages/CandidateProfilePage';
import { CandidateApplyPage } from '@/features/candidate/pages/CandidateApplyPage';
import { CandidateApplicationsPage } from '@/features/candidate/pages/CandidateApplicationsPage';
import { CandidateSavedJobsPage } from '@/features/candidate/pages/CandidateSavedJobsPage';

import {
  CandidateRouteGuard,
  CompanyRouteGuard,
  ApprovedCompanyGuard,
} from '@/features/auth/components/RouteGuards';
import { AdminRouteGuard } from '@/features/admin/components/AdminRouteGuard';
import { AdminLoginPage } from '@/features/admin/pages/AdminLoginPage';
import { AdminDashboardPage } from '@/features/admin/pages/AdminDashboardPage';
import { VerificationDashboardPage } from '@/features/admin/pages/VerificationDashboardPage';
import { AdminCategoriesPage } from '@/features/admin/pages/AdminCategoriesPage';
import { AdminUsersPage } from '@/features/admin/pages/AdminUsersPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <CandidateRouteGuard>
        <LandingPage />
      </CandidateRouteGuard>
    ),
  },
  {
    path: '/admin/login',
    element: <AdminLoginPage />,
  },
  {
    path: '/admin/dashboard',
    element: (
      <AdminRouteGuard>
        <AdminDashboardPage />
      </AdminRouteGuard>
    ),
  },
  {
    path: '/admin/verification',
    element: (
      <AdminRouteGuard>
        <VerificationDashboardPage />
      </AdminRouteGuard>
    ),
  },
  {
    path: '/admin/categories',
    element: (
      <AdminRouteGuard>
        <AdminCategoriesPage />
      </AdminRouteGuard>
    ),
  },
  {
    path: '/admin/users',
    element: (
      <AdminRouteGuard>
        <AdminUsersPage />
      </AdminRouteGuard>
    ),
  },
  {
    path: '/admin/organizations',
    element: (
      <AdminRouteGuard>
        <VerificationDashboardPage />
      </AdminRouteGuard>
    ),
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
    path: '/company/jobs',
    element: (
      <ApprovedCompanyGuard>
        <JobsManagementPage />
      </ApprovedCompanyGuard>
    ),
  },
  {
    path: '/company/applications',
    element: (
      <CompanyRouteGuard>
        <RecruiterApplicationsOverviewPage />
      </CompanyRouteGuard>
    ),
  },
  {
    path: '/company/applications/job/:jobId',
    element: (
      <CompanyRouteGuard>
        <RecruiterJobApplicationsPage />
      </CompanyRouteGuard>
    ),
  },
  {
    path: '/company/applications/:applicationId',
    element: (
      <CompanyRouteGuard>
        <RecruiterApplicationDetailPage />
      </CompanyRouteGuard>
    ),
  },
  {
    path: '/company/invitations/accept',
    element: <RecruiterInvitationPage />,
  },
  {
    path: '/company/team',
    element: (
      <CompanyRouteGuard>
        <CompanyTeamPage />
      </CompanyRouteGuard>
    ),
  },
  {
    path: '/company/jobs/create',
    element: (
      <ApprovedCompanyGuard>
        <CreateJobPage />
      </ApprovedCompanyGuard>
    ),
  },
  {
    path: '/company/jobs/:jobId',
    element: (
      <ApprovedCompanyGuard>
        <JobDetailsPage />
      </ApprovedCompanyGuard>
    ),
  },
  {
    path: '/company/jobs/:jobId/edit',
    element: (
      <ApprovedCompanyGuard>
        <CreateJobPage />
      </ApprovedCompanyGuard>
    ),
  },
  {
    path: '/candidate/dashboard',
    element: (
      <CandidateRouteGuard>
        <CandidateDashboardPage />
      </CandidateRouteGuard>
    ),
  },
  {
    path: '/candidate/jobs/:jobId',
    element: (
      <CandidateRouteGuard>
        <CandidateJobDetailsPage />
      </CandidateRouteGuard>
    ),
  },
  {
    path: '/candidate/jobs/:jobId/apply',
    element: (
      <CandidateRouteGuard>
        <CandidateApplyPage />
      </CandidateRouteGuard>
    ),
  },
  {
    path: '/candidate/applications',
    element: (
      <CandidateRouteGuard>
        <CandidateApplicationsPage />
      </CandidateRouteGuard>
    ),
  },
  {
    path: '/candidate/saved-jobs',
    element: (
      <CandidateRouteGuard>
        <CandidateSavedJobsPage />
      </CandidateRouteGuard>
    ),
  },
  {
    path: '/candidate/profile',
    element: (
      <CandidateRouteGuard>
        <CandidateProfilePage />
      </CandidateRouteGuard>
    ),
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);
