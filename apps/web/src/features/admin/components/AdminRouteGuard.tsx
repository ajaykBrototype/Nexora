import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAppSelector } from '@/store/hooks';
import { AccountType } from '@/features/auth/types/auth.types';

interface AdminRouteGuardProps {
  children: React.ReactNode;
}

/**
 * AdminRouteGuard:
 * Strict security guard for Super Admin protected routes.
 * Requirements:
 * 1. Authenticated user.
 * 2. accountType === 'SUPER_ADMIN'.
 *
 * Redirects:
 * - Unauthenticated users -> /admin/login (with return location).
 * - Authenticated non-admin users -> redirected to /admin/login or candidate/company post-auth targets.
 */
export const AdminRouteGuard: React.FC<AdminRouteGuardProps> = ({ children }) => {
  const location = useLocation();
  const { user, isAuthenticated, isLoading } = useAppSelector((state) => state.auth);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#07090E] flex flex-col items-center justify-center text-slate-400 font-mono text-xs gap-3">
        <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <span>Authenticating administrative credentials...</span>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  if (user.accountType !== AccountType.SUPER_ADMIN) {
    return <Navigate to="/admin/login" state={{ error: 'Administrative privileges required.' }} replace />;
  }

  return <>{children}</>;
};
