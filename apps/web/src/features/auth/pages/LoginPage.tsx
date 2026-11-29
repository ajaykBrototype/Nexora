import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Mail, Lock } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { AuthLayout } from '../components/AuthLayout';
import { SocialAuthButtons } from '../components/SocialAuthButtons';
import { loginSchema, type LoginFormData } from '../schemas/auth.schema';
import { authApi } from '@/features/auth/api/auth.api';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setCredentials } from '../authSlice';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already authenticated, navigating back to /login redirects immediately to /
  React.useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, navigate]);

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

      // Save credentials in Redux memory
      dispatch(
        setCredentials({
          user: response.user,
          accessToken: response.accessToken,
          refreshToken: response.refreshToken,
        }),
      );

      // Navigate replacing history entry so browser back button does not return to login
      navigate('/', { replace: true });
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'response' in err) {
        const axiosErr = err as { response?: { data?: { message?: string } } };
        const msg = axiosErr.response?.data?.message || 'Invalid email or password';

        if (msg.toLowerCase().includes('verify your email')) {
          setApiError(msg);
          setTimeout(() => {
            navigate('/verify-email', { state: { email: data.email } });
          }, 1500);
          return;
        }

        setApiError(msg);
      } else {
        setApiError('Unable to connect to authentication service. Please check if the backend is running.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout variant="login">
      <div className="space-y-4">
        {/* Header */}
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 mb-1.5">
            <div className="w-5 h-5 rounded-md bg-gradient-to-tr from-[#00F5A0] to-[#00D2FF] p-[1px] flex items-center justify-center">
              <div className="w-full h-full bg-[#0b0f17] rounded-[5px] flex items-center justify-center">
                <span className="font-extrabold text-[#00F5A0] text-[10px]">N</span>
              </div>
            </div>
            <span className="text-xs font-bold tracking-tight text-white flex items-center">
              Nexora <span className="text-[#00F5A0] ml-1 font-mono text-[9px]">.os</span>
            </span>
          </div>

          <h2 className="text-xl xl:text-2xl font-bold tracking-tight text-white">
            Welcome back
          </h2>
          <p className="text-[11px] text-slate-400">
            Enter your credentials to access your verified talent dashboard.
          </p>
        </div>

        {/* Social SSO Buttons */}
        <SocialAuthButtons
          mode="login"
          onGoogleClick={() => {
            const apiBase =
              import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api/v1';
            window.location.href = `${apiBase}/auth/google`;
          }}
        />

        {/* Divider */}
        <div className="relative flex items-center justify-center my-2">
          <div className="border-t border-[#1f293d] w-full" />
          <span className="bg-[#111726] px-2.5 text-[9px] font-mono tracking-wider text-slate-500 uppercase absolute">
            OR CONTINUE WITH EMAIL
          </span>
        </div>

        {/* Form Error Alert */}
        <FormError message={apiError} />

        {/* Login Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <Input
            label="Work Email Address"
            placeholder="engineer@domain.com"
            type="email"
            autoComplete="email"
            leftIcon={<Mail className="w-3.5 h-3.5" />}
            error={errors.email?.message}
            {...register('email')}
          />

          <PasswordInput
            label="Secure Password"
            placeholder="••••••••••••"
            autoComplete="current-password"
            leftIcon={<Lock className="w-3.5 h-3.5" />}
            error={errors.password?.message}
            {...register('password')}
          />

          <div className="flex items-center justify-between text-[11px] pt-0.5">
            <Link
              to="/forgot-password"
              className="text-[#00F5A0] hover:text-[#00df90] hover:underline font-medium"
            >
              Forgot password?
            </Link>
          </div>

          <Button
            type="submit"
            variant="primary"
            className="w-full text-xs font-semibold h-10 mt-1"
            isLoading={isSubmitting}
            rightIcon={<ArrowRight className="w-3.5 h-3.5 ml-1" />}
          >
            Sign In to Nexora
          </Button>
        </form>

        {/* Footer Link */}
        <div className="text-center text-[11px] text-slate-400 pt-0.5">
          Don't have a verified profile yet?{' '}
          <Link
            to="/register"
            className="text-[#00F5A0] hover:text-[#00df90] font-semibold hover:underline"
          >
            Register
          </Link>
        </div>

        {/* Security Trust Badges */}
        <div className="flex items-center justify-center gap-2.5 pt-1 text-[9.5px] text-slate-500">
          <span>🛡️ SOC-2 Type II</span>
          <span>•</span>
          <span>🔒 256-bit TLS</span>
          <span>•</span>
          <span>✨ Zero Spam</span>
        </div>
      </div>
    </AuthLayout>
  );
};
