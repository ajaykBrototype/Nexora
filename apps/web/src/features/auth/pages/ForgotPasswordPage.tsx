import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Mail, KeyRound, CheckCircle2 } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { AuthLayout } from '../components/AuthLayout';
import { forgotPasswordSchema, type ForgotPasswordFormData } from '../schemas/auth.schema';
import { authApi } from '@/features/auth/api/auth.api';

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [apiError, setApiError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: '',
    },
  });

  const onSubmit = async (data: ForgotPasswordFormData) => {
    try {
      setApiError(null);
      setSuccessMessage(null);
      setIsSubmitting(true);

      const res = await authApi.forgotPassword({ email: data.email });
      setSuccessMessage(res.message);

      // Transition to reset-password page carrying the email
      setTimeout(() => {
        navigate('/reset-password', {
          state: { email: data.email },
        });
      }, 1500);
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'response' in err) {
        const axiosErr = err as { response?: { data?: { message?: string } } };
        setApiError(
          axiosErr.response?.data?.message || 'Unable to process recovery request.',
        );
      } else {
        setApiError('Unable to connect to recovery server.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout variant="recovery">
      <div className="space-y-4">
        {/* Header Icon & Title */}
        <div className="space-y-2">
          <div className="w-10 h-10 rounded-xl bg-[#00D2FF]/10 border border-[#00D2FF]/30 flex items-center justify-center text-[#00D2FF] shadow-glow-cyan">
            <KeyRound className="w-5 h-5" />
          </div>

          <div className="space-y-0.5">
            <h2 className="text-xl xl:text-2xl font-bold tracking-tight text-white">
              Reset your password
            </h2>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Enter your account email. We'll send a 6-digit verification code to reset your password.
            </p>
          </div>
        </div>

        {/* Form Error Alert */}
        <FormError message={apiError} />

        {successMessage && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-[#00F5A0] shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Forgot Password Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <Input
            label="Work or Personal Email"
            placeholder="engineer@domain.com"
            type="email"
            autoComplete="email"
            leftIcon={<Mail className="w-3.5 h-3.5" />}
            error={errors.email?.message}
            {...register('email')}
          />

          <Button
            type="submit"
            variant="primary"
            className="w-full text-xs font-semibold h-10"
            isLoading={isSubmitting}
            rightIcon={<ArrowRight className="w-3.5 h-3.5 ml-1" />}
          >
            Send Verification Code
          </Button>
        </form>

        {/* Back Link */}
        <div className="text-center text-[11px] text-slate-400">
          Remember your credentials?{' '}
          <Link
            to="/login"
            className="text-[#00F5A0] hover:text-[#00df90] font-semibold hover:underline"
          >
            Return to login
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
};
