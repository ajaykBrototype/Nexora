import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Mail, Lock, User, Building2 } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { AuthLayout } from '@/features/auth/components/AuthLayout';
import { PasswordStrengthBar } from '@/features/auth/components/PasswordStrengthBar';
import { registerSchema, type RegisterFormData } from '@/features/auth/schemas/auth.schema';
import { AccountType } from '@/features/auth/types/auth.types';
import { authApi } from '@/features/auth/api/auth.api';
import { useAppSelector } from '@/store/hooks';

export const CompanyRegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already authenticated, redirect to onboarding profile if company
  React.useEffect(() => {
    if (isAuthenticated) {
      navigate('/company/onboarding', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      accountType: AccountType.COMPANY,
    },
  });

  const passwordValue = watch('password');

  const onSubmit = async (data: RegisterFormData) => {
    try {
      setApiError(null);
      setIsSubmitting(true);

      const parts = data.fullName.trim().split(/\s+/);
      const firstName = parts[0] || 'Admin';
      const lastName = parts.slice(1).join(' ') || 'User';

      // Call existing Identity Service registration with AccountType.COMPANY
      await authApi.register({
        firstName,
        lastName,
        email: data.email,
        password: data.password,
        accountType: AccountType.COMPANY,
      });

      // Navigate to email verification with return path back to company onboarding
      navigate('/company/verify-email', {
        state: {
          email: data.email,
          accountType: AccountType.COMPANY,
          redirectTo: '/company/onboarding',
        },
      });
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'response' in err) {
        const axiosErr = err as { response?: { data?: { message?: string } } };
        setApiError(
          axiosErr.response?.data?.message ||
            'Registration failed. Please verify your details.',
        );
      } else {
        setApiError('Unable to connect to authentication service.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout variant="register">
      <div className="space-y-3.5">
        {/* Header */}
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#00D2FF]/10 text-[#00D2FF] border border-[#00D2FF]/20 text-[10px] font-mono">
            <Building2 className="w-3 h-3" />
            <span>COMPANY ADMIN ONBOARDING</span>
          </div>
          <h2 className="text-xl xl:text-2xl font-bold tracking-tight text-white">
            Create Organization Admin
          </h2>
          <p className="text-[11px] text-slate-400">
            Set up your enterprise account to unlock verified tech talent hiring.
          </p>
        </div>

        {/* Switch back to Candidate */}
        <div className="p-2.5 rounded-xl bg-[#0b0f17] border border-[#1f293d] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-[#00F5A0]/10 text-[#00F5A0] flex items-center justify-center font-bold text-xs">
              C
            </div>
            <div className="text-[11px] text-slate-300">
              Looking for jobs instead?
            </div>
          </div>
          <Link
            to="/register"
            className="text-[11px] font-semibold text-[#00F5A0] hover:underline"
          >
            Candidate Portal →
          </Link>
        </div>

        {/* Form Error Alert */}
        <FormError message={apiError} />

        {/* Admin Registration Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-2.5">
          <Input
            label="Admin Legal Full Name *"
            placeholder="e.g. Elena Rostova"
            autoComplete="name"
            leftIcon={<User className="w-3.5 h-3.5" />}
            error={errors.fullName?.message}
            {...register('fullName')}
          />

          <Input
            label="Official Corporate Email *"
            placeholder="name@company.com"
            type="email"
            autoComplete="email"
            leftIcon={<Mail className="w-3.5 h-3.5" />}
            error={errors.email?.message}
            {...register('email')}
          />

          <div>
            <PasswordInput
              label="Corporate Password *"
              placeholder="Minimum 8 characters (uppercase, number & symbol)"
              autoComplete="new-password"
              leftIcon={<Lock className="w-3.5 h-3.5" />}
              error={errors.password?.message}
              {...register('password')}
            />
            <PasswordStrengthBar password={passwordValue} />
          </div>

          <PasswordInput
            label="Confirm Password *"
            placeholder="Repeat corporate password"
            autoComplete="new-password"
            leftIcon={<Lock className="w-3.5 h-3.5" />}
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          <Button
            type="submit"
            variant="primary"
            className="w-full text-xs font-semibold h-10 mt-1"
            isLoading={isSubmitting}
            rightIcon={<ArrowRight className="w-3.5 h-3.5 ml-1" />}
          >
            Continue to Email Verification
          </Button>
        </form>

        {/* Footer Link */}
        <div className="text-center text-[11px] text-slate-400 pt-0.5">
          Already registered your organization?{' '}
          <Link
            to="/login"
            className="text-[#00F5A0] hover:text-[#00df90] font-semibold hover:underline"
          >
            Sign in
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
};
