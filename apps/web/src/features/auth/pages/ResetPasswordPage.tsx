import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Lock, CheckCircle2, ShieldCheck, Mail, RotateCw } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { AuthLayout } from '../components/AuthLayout';
import { PasswordStrengthBar } from '../components/PasswordStrengthBar';
import { OtpInput } from '../components/OtpInput';
import { useOtpCountdown } from '../hooks/useOtpCountdown';
import { resetPasswordSchema, type ResetPasswordFormData } from '../schemas/auth.schema';
import { authApi } from '@/features/auth/api/auth.api';

export const ResetPasswordPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const initialEmail = (location.state as { email?: string })?.email || '';

  const [email, setEmail] = useState<string>(initialEmail);
  const [otp, setOtp] = useState<string>('');
  const [resetToken, setResetToken] = useState<string | null>(null);

  const [apiError, setApiError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isResending, setIsResending] = useState(false);

  const { canResend, startCooldown, formattedTime } = useOtpCountdown(60);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: '',
      confirmPassword: '',
    },
  });

  const passwordValue = watch('password');

  // Step 1: Verify OTP and acquire single-use resetToken
  const handleVerifyOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!email) {
      setApiError('Please enter your email address.');
      return;
    }
    if (otp.length !== 6) {
      setApiError('Please enter all 6 digits of your reset code.');
      return;
    }

    try {
      setApiError(null);
      setIsVerifyingOtp(true);

      const res = await authApi.verifyPasswordResetOtp({
        email,
        otp,
      });

      setResetToken(res.resetToken);
      setSuccessMessage('Code verified! Please create your new password.');
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'response' in err) {
        const axiosErr = err as { response?: { data?: { message?: string } } };
        setApiError(
          axiosErr.response?.data?.message || 'Invalid or expired verification code.',
        );
      } else {
        setApiError('Unable to connect to verification service.');
      }
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  // Resend OTP
  const handleResend = async () => {
    if (!canResend || isResending) return;
    if (!email) {
      setApiError('Please specify an email address.');
      return;
    }

    try {
      setApiError(null);
      setIsResending(true);
      const res = await authApi.forgotPassword({ email });
      setSuccessMessage(res.message);
      startCooldown();
      setOtp('');
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'response' in err) {
        const axiosErr = err as { response?: { data?: { message?: string } } };
        setApiError(axiosErr.response?.data?.message || 'Failed to resend code.');
      } else {
        setApiError('Could not reach server.');
      }
    } finally {
      setIsResending(false);
    }
  };

  // Step 2: Set New Password using acquired resetToken
  const onResetSubmit = async (data: ResetPasswordFormData) => {
    if (!resetToken) {
      setApiError('Verification token missing. Please verify your OTP code first.');
      return;
    }

    try {
      setApiError(null);
      setSuccessMessage(null);
      setIsResetting(true);

      const res = await authApi.resetPassword({
        resetToken,
        newPassword: data.password,
      });

      setSuccessMessage(res.message);
      setTimeout(() => {
        navigate('/login');
      }, 1800);
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'response' in err) {
        const axiosErr = err as { response?: { data?: { message?: string } } };
        setApiError(
          axiosErr.response?.data?.message || 'Unable to update password.',
        );
      } else {
        setApiError('Unable to connect to service.');
      }
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <AuthLayout variant="recovery">
      <div className="space-y-4">
        {/* Header Icon & Title */}
        <div className="space-y-2">
          <div className="w-10 h-10 rounded-xl bg-[#00F5A0]/10 border border-[#00F5A0]/30 flex items-center justify-center text-[#00F5A0] shadow-glow-emerald">
            {resetToken ? <Lock className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
          </div>

          <div className="space-y-0.5">
            <h2 className="text-xl xl:text-2xl font-bold tracking-tight text-white">
              {resetToken ? 'Choose a new password' : 'Enter reset code'}
            </h2>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {resetToken
                ? 'Create a strong password containing at least 8 characters.'
                : `Enter the 6-digit passcode dispatched to ${email || 'your email'}.`}
            </p>
          </div>
        </div>

        {/* Feedback Messages */}
        <FormError message={apiError} />

        {successMessage && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-[#00F5A0] shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Step 1: OTP Code Verification Form */}
        {!resetToken ? (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            {!initialEmail && (
              <Input
                label="Confirm Email"
                placeholder="engineer@domain.com"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                leftIcon={<Mail className="w-3.5 h-3.5" />}
              />
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-slate-300">
                  Reset Passcode
                </label>
                <span className="text-[10px] text-slate-500 font-mono">
                  Expires in 5 minutes
                </span>
              </div>

              <OtpInput
                value={otp}
                onChange={setOtp}
                hasError={Boolean(apiError)}
                disabled={isVerifyingOtp}
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full text-xs font-semibold h-10"
              isLoading={isVerifyingOtp}
              disabled={otp.length !== 6 || isVerifyingOtp}
              rightIcon={<ArrowRight className="w-3.5 h-3.5 ml-1" />}
            >
              Verify Code
            </Button>

            {/* Resend Cooldown Section */}
            <div className="p-3 rounded-xl bg-[#0d121f] border border-[#1f293d] flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-slate-400">
                <Mail className="w-3.5 h-3.5 text-slate-500" />
                <span className="text-[11px]">Didn't receive code?</span>
              </div>

              {canResend ? (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={isResending}
                  className="text-[#00F5A0] hover:text-[#00df90] font-semibold flex items-center gap-1 text-[11px] transition-colors focus:outline-none"
                >
                  <RotateCw className={`w-3 h-3 ${isResending ? 'animate-spin' : ''}`} />
                  <span>Resend</span>
                </button>
              ) : (
                <span className="font-mono text-slate-500 text-[10.5px]">
                  Resend in <span className="text-[#00F5A0] font-semibold">{formattedTime}</span>
                </span>
              )}
            </div>
          </form>
        ) : (
          /* Step 2: New Password Form */
          <form onSubmit={handleSubmit(onResetSubmit)} className="space-y-3">
            <div>
              <PasswordInput
                label="New Password"
                placeholder="Minimum 8 characters"
                autoComplete="new-password"
                leftIcon={<Lock className="w-3.5 h-3.5" />}
                error={errors.password?.message}
                {...register('password')}
              />
              <PasswordStrengthBar password={passwordValue} />
            </div>

            <PasswordInput
              label="Confirm New Password"
              placeholder="Repeat new password"
              autoComplete="new-password"
              leftIcon={<Lock className="w-3.5 h-3.5" />}
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />

            <Button
              type="submit"
              variant="primary"
              className="w-full text-xs font-semibold h-10 mt-1"
              isLoading={isResetting}
              rightIcon={<ArrowRight className="w-3.5 h-3.5 ml-1" />}
            >
              Update Password & Sign In
            </Button>
          </form>
        )}

        {/* Back Link */}
        <div className="text-center text-[11px] text-slate-400">
          Return to{' '}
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
