import React, { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Mail, Lock, User } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { AuthLayout } from '../components/AuthLayout';
import { RoleSelector } from '../components/RoleSelector';
import { SocialAuthButtons } from '../components/SocialAuthButtons';
import { PasswordStrengthBar } from '../components/PasswordStrengthBar';
import { registerSchema, type RegisterFormData } from '../schemas/auth.schema';
import { AccountType } from '../types/auth.types';
import { useAppSelector } from '@/store/hooks';
import { authApi } from '@/features/auth/api/auth.api';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already authenticated, navigating back to /register redirects to /
  React.useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      accountType: AccountType.CANDIDATE,
    },
  });

  const passwordValue = watch('password');

  const onSubmit = async (data: RegisterFormData) => {
    try {
      setApiError(null);
      setIsSubmitting(true);

      const parts = data.fullName.trim().split(/\s+/);
      const firstName = parts[0] || '';
      const lastName = parts.slice(1).join(' ') || parts[0] || '';

      await authApi.register({
        firstName,
        lastName,
        email: data.email,
        password: data.password,
        accountType: data.accountType,
      });

      navigate('/verify-email', {
        state: { email: data.email },
      });
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'response' in err) {
        const axiosErr = err as { response?: { data?: { message?: string } } };
        setApiError(axiosErr.response?.data?.message || 'Registration failed. Please try again.');
      } else {
        setApiError('Unable to connect to service. Please check if the backend is running.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout variant="register">
      <div className="space-y-3">
        {/* Header */}
        <div className="space-y-0.5">
          <h2 className="text-xl xl:text-2xl font-bold tracking-tight text-white">
            Create your Nexora account
          </h2>
          <p className="text-[11px] text-slate-400">
            Choose your role to get matched with high-impact opportunities
          </p>
        </div>

        {/* Role Selector */}
        <Controller
          name="accountType"
          control={control}
          render={({ field }) => (
            <RoleSelector value={field.value} onChange={field.onChange} />
          )}
        />

        {/* Social SSO Button */}
        <SocialAuthButtons
          mode="register"
          onGoogleClick={() => {
            const apiBase =
              import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api/v1';
            window.location.href = `${apiBase}/auth/google`;
          }}
        />

        {/* Divider */}
        <div className="relative flex items-center justify-center my-1">
          <div className="border-t border-[#1f293d] w-full" />
          <span className="bg-[#111726] px-2.5 text-[9px] font-mono tracking-wider text-slate-500 uppercase absolute">
            OR REGISTER WITH WORK EMAIL
          </span>
        </div>

        {/* Form Error Alert */}
        <FormError message={apiError} />

        {/* Registration Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-2.5">
          <Input
            label="Full Name"
            placeholder="e.g. Alex Thorne"
            autoComplete="name"
            leftIcon={<User className="w-3.5 h-3.5" />}
            error={errors.fullName?.message}
            {...register('fullName')}
          />

          <Input
            label="Email Address"
            placeholder="alex@company.com or personal email"
            type="email"
            autoComplete="email"
            leftIcon={<Mail className="w-3.5 h-3.5" />}
            error={errors.email?.message}
            {...register('email')}
          />

          <div>
            <PasswordInput
              label="Password"
              placeholder="e.g. Distributed Systems, ML Infrastructure, Lead"
              autoComplete="new-password"
              leftIcon={<Lock className="w-3.5 h-3.5" />}
              error={errors.password?.message}
              {...register('password')}
            />
            <PasswordStrengthBar password={passwordValue} />
          </div>

          <PasswordInput
            label="Confirm Password"
            placeholder="Minimum 8 characters"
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
            Complete Registration
          </Button>
        </form>

        {/* Footer Link */}
        <div className="text-center text-[11px] text-slate-400 pt-0.5">
          Already have an account?{' '}
          <Link
            to="/login"
            className="text-[#00F5A0] hover:text-[#00df90] font-semibold hover:underline"
          >
            Log in →
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
};
