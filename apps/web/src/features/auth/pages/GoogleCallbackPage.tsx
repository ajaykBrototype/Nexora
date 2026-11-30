import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { authApi } from '@/features/auth/api/auth.api';
import { useAppDispatch } from '@/store/hooks';
import { setCredentials } from '@/features/auth/authSlice';
import { AuthLayout } from '@/features/auth/components/AuthLayout';
import { FormError } from '@/components/ui/FormError';

export const GoogleCallbackPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [error, setError] = useState<string | null>(null);
  const exchangedRef = useRef(false);

  useEffect(() => {
    const code = searchParams.get('code');

    if (!code) {
      setError('Missing Google authentication code.');
      setTimeout(() => navigate('/login', { replace: true }), 2500);
      return;
    }

    // Prevent double execution in React StrictMode
    if (exchangedRef.current) {
      return;
    }
    exchangedRef.current = true;

    const exchangeCode = async () => {
      try {
        const response = await authApi.exchangeGoogleLogin(code);

        dispatch(
          setCredentials({
            user: response.user,
            accessToken: response.accessToken,
            refreshToken: response.refreshToken,
          }),
        );

        navigate('/', { replace: true });
      } catch (err: unknown) {
        if (err && typeof err === 'object' && 'response' in err) {
          const axiosErr = err as { response?: { data?: { message?: string } } };
          setError(
            axiosErr.response?.data?.message ||
              'Failed to complete Google login. Redirecting...',
          );
        } else {
          setError('Authentication server error. Redirecting to login...');
        }

        setTimeout(() => navigate('/login', { replace: true }), 3000);
      }
    };

    exchangeCode();
  }, [searchParams, navigate, dispatch]);

  return (
    <AuthLayout variant="login">
      <div className="flex flex-col items-center justify-center space-y-4 py-8">
        {!error ? (
          <>
            <Loader2 className="w-8 h-8 text-[#00F5A0] animate-spin" />
            <h3 className="text-lg font-semibold text-white">
              Authenticating with Google...
            </h3>
            <p className="text-xs text-slate-400">
              Please wait while we complete your secure sign-in.
            </p>
          </>
        ) : (
          <div className="w-full space-y-3">
            <FormError message={error} />
            <p className="text-xs text-center text-slate-400">
              Redirecting you back to login...
            </p>
          </div>
        )}
      </div>
    </AuthLayout>
  );
};
