import React, { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, RotateCw, ShieldCheck, Mail } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { AuthLayout } from '../components/AuthLayout';
import { OtpInput } from '../components/OtpInput';
import { useOtpCountdown } from '../hooks/useOtpCountdown';
import { authApi } from '@/features/auth/api/auth.api';
import { AccountType } from '../types/auth.types';

export const VerifyEmailPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const locationState = location.state as { email?: string; accountType?: string; redirectTo?: string } | undefined;
  const initialEmail = locationState?.email || '';
  const redirectTo = locationState?.redirectTo || '';
  const accountType = locationState?.accountType || '';

  const [email] = useState<string>(initialEmail);
  const [otp, setOtp] = useState<string>('');
  const [apiError, setApiError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);

  const { canResend, startCooldown, formattedTime } = useOtpCountdown(60);

  const handleVerify = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (otp.length !== 6) {
      setApiError('Please enter all 6 digits of your verification code.');
      return;
    }
    if (!email) {
      setApiError('Missing email address. Please return to registration.');
      return;
    }

    try {
      setApiError(null);
      setIsVerifying(true);

      const response = await authApi.verifyEmail({ email, otp });
      setSuccessMessage(response.message || 'Email verified successfully! Redirecting...');

      // Determine where the user goes after email verification
      const destination =
        redirectTo ||
        (accountType === AccountType.COMPANY ? '/company/onboarding' : '/');

      setTimeout(() => {
        navigate('/login', {
          state: {
            emailVerified: true,
            email,
            redirectTo: destination,
          },
        });
      }, 1500);
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'response' in err) {
        const axiosErr = err as { response?: { data?: { message?: string } } };
        setApiError(axiosErr.response?.data?.message || 'Invalid or expired OTP code.');
      } else {
        setApiError('Unable to connect to verification server.');
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (!canResend || isResending) return;
    if (!email) {
      setApiError('Email address is missing.');
      return;
    }

    try {
      setApiError(null);
      setIsResending(true);
      const res = await authApi.resendOtp({ email });
      setSuccessMessage(res.message || 'New 6-digit verification code sent.');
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

  return (
    <AuthLayout variant="verify">
      <div className="space-y-4">
        {/* Header Icon & Title */}
        <div className="space-y-2">
          <div className="w-10 h-10 rounded-xl bg-[#00F5A0]/10 border border-[#00F5A0]/30 flex items-center justify-center text-[#00F5A0] shadow-glow-emerald">
            <ShieldCheck className="w-5 h-5" />
          </div>

          <div className="space-y-0.5">
            <h2 className="text-xl xl:text-2xl font-bold tracking-tight text-white">
              Verify your email
            </h2>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              We've dispatched a secure 6-digit confirmation code to{' '}
              <span className="text-white font-medium">{email || 'your registered email'}</span>.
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

        {/* OTP Input Form */}
        <form onSubmit={handleVerify} className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label className="font-medium text-slate-300">
                Security Passcode
              </label>
              <span className="text-[10px] text-slate-500 font-mono">
                Expires in 5 minutes
              </span>
            </div>

            <OtpInput
              value={otp}
              onChange={setOtp}
              hasError={Boolean(apiError)}
              disabled={isVerifying}
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            className="w-full text-xs font-semibold h-10"
            isLoading={isVerifying}
            disabled={otp.length !== 6 || isVerifying}
            rightIcon={<ArrowRight className="w-3.5 h-3.5 ml-1" />}
          >
            Confirm & Verify Account
          </Button>
        </form>

        {/* Resend Cooldown Section */}
        <div className="p-3 rounded-xl bg-[#0d121f] border border-[#1f293d] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-slate-400">
            <Mail className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-[11px]">Didn't receive the email?</span>
          </div>

          {canResend ? (
            <button
              type="button"
              onClick={handleResend}
              disabled={isResending}
              className="text-[#00F5A0] hover:text-[#00df90] font-semibold flex items-center gap-1 text-[11px] transition-colors focus:outline-none"
            >
              <RotateCw className={`w-3 h-3 ${isResending ? 'animate-spin' : ''}`} />
              <span>Resend Code</span>
            </button>
          ) : (
            <span className="font-mono text-slate-500 text-[10.5px]">
              Resend in <span className="text-[#00F5A0] font-semibold">{formattedTime}</span>
            </span>
          )}
        </div>

        {/* Back Link */}
        <div className="text-center text-[11px] text-slate-400">
          Wrong email address?{' '}
          <Link
            to="/register"
            className="text-[#00F5A0] hover:text-[#00df90] font-semibold hover:underline"
          >
            Back to registration
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
};
