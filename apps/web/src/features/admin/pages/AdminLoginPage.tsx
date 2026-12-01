import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useLocation } from 'react-router-dom';
import { ShieldAlert, ArrowRight, Mail, Lock, ShieldCheck } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { loginSchema, type LoginFormData } from '@/features/auth/schemas/auth.schema';
import { authApi } from '@/features/auth/api/auth.api';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setCredentials, logoutUser } from '@/features/auth/authSlice';
import { AccountType } from '@/features/auth/types/auth.types';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const locationState = location.state as { from?: string; error?: string } | undefined;
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);

  const [apiError, setApiError] = useState<string | null>(locationState?.error || null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already authenticated as SUPER_ADMIN, redirect straight to dashboard
  React.useEffect(() => {
    if (isAuthenticated && user?.accountType === AccountType.SUPER_ADMIN) {
      const target = locationState?.from || '/admin/dashboard';
      navigate(target, { replace: true });
    }
  }, [isAuthenticated, user, locationState, navigate]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: LoginFormData) => {
    try {
      setApiError(null);
      setIsSubmitting(true);

      const response = await authApi.login({
        email: data.email,
        password: data.password,
      });

      // Strict Super Admin Verification
      if (response.user.accountType !== AccountType.SUPER_ADMIN) {
        // Clear any stored or Redux auth state immediately
        dispatch(logoutUser());

        // Safely invalidate backend session using the returned access token
        try {
          await authApi.logout();
        } catch {
          // Ignore logout error if session cleanup fails
        }

        setApiError(
          'Access denied: This portal is strictly restricted to Nexora Super Administrators.',
        );
        return;
      }

      // Valid Super Admin: Store credentials in Redux and localStorage
      dispatch(
        setCredentials({
          user: response.user,
          accessToken: response.accessToken,
          refreshToken: response.refreshToken,
        }),
      );

      const target = locationState?.from || '/admin/dashboard';
      navigate(target, { replace: true });
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'response' in err) {
        const axiosErr = err as { response?: { data?: { message?: string } } };
        const msg = axiosErr.response?.data?.message || 'Invalid administrator credentials.';
        setApiError(msg);
      } else {
        setApiError('Unable to connect to authentication gateway. Please check service connectivity.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F0F4F8] flex items-center justify-center p-4 relative overflow-hidden font-sans">
      {/* Background subtle accents */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-blue-100/60 blur-[100px] rounded-full pointer-events-none" />

      {/* Admin Card */}
      <div className="w-full max-w-[440px] rounded-2xl bg-white border border-slate-200/90 shadow-xl shadow-slate-200/50 p-6 sm:p-8 relative z-10">
        {/* Header */}
        <div className="space-y-3 mb-6 text-center">
          <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-blue-50 border border-blue-100 shadow-sm mb-1 text-blue-600">
            <ShieldAlert className="w-7 h-7" />
          </div>

          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200/60 text-[10px] font-mono font-semibold text-blue-700 mb-2">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
              NEXORA GOVERNANCE & CONTROL
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Super Admin Console
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Authorized personnel only. All access attempts are audited and logged.
            </p>
          </div>
        </div>

        {/* Form Error Alert */}
        <FormError message={apiError} />

        {/* Login Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-4">
          <Input
            label="Administrator Email"
            placeholder="admin@nexora.internal"
            type="email"
            autoComplete="username"
            leftIcon={<Mail className="w-3.5 h-3.5 text-slate-400" />}
            error={errors.email?.message}
            {...register('email')}
          />

          <PasswordInput
            label="Root Password"
            placeholder="••••••••••••"
            autoComplete="current-password"
            leftIcon={<Lock className="w-3.5 h-3.5 text-slate-400" />}
            error={errors.password?.message}
            {...register('password')}
          />

          <Button
            type="submit"
            variant="primary"
            className="w-full text-xs font-semibold h-11 mt-2 bg-blue-600 hover:bg-blue-700 text-white border-0 shadow-md shadow-blue-500/25"
            isLoading={isSubmitting}
            rightIcon={<ArrowRight className="w-3.5 h-3.5 ml-1" />}
          >
            Authenticate Administrator
          </Button>
        </form>

        {/* Security Notice */}
        <div className="mt-8 pt-4 border-t border-slate-100 text-center space-y-2">
          <p className="text-[10px] text-slate-400 font-mono tracking-wider uppercase">
            SECURE ENCLAVE • ZERO TRUST ARCHITECTURE
          </p>
          <p className="text-[9.5px] text-slate-400">
            Unlawful access attempts are monitored and will be reported to security operations.
          </p>
        </div>
      </div>
    </div>
  );
};
