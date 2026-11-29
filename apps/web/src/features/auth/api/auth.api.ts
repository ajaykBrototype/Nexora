import { apiClient } from '@/services/api/axios';
import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
  VerifyEmailRequest,
  VerifyEmailResponse,
  ResendOtpRequest,
  ResendOtpResponse,
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  VerifyPasswordResetOtpRequest,
  VerifyPasswordResetOtpResponse,
  ResetPasswordRequest,
  ResetPasswordResponse,
} from '../types/auth.types';

export const authApi = {
  // Existing backend: POST /auth/login
  login: async (payload: LoginRequest): Promise<LoginResponse> => {
    const { data } = await apiClient.post<LoginResponse>('/auth/login', payload);
    return data;
  },

  // Existing backend: POST /auth/register
  register: async (payload: RegisterRequest): Promise<RegisterResponse> => {
    const { data } = await apiClient.post<RegisterResponse>('/auth/register', payload);
    return data;
  },

  // Existing backend: POST /auth/verify-email
  verifyEmail: async (payload: VerifyEmailRequest): Promise<VerifyEmailResponse> => {
    const { data } = await apiClient.post<VerifyEmailResponse>('/auth/verify-email', payload);
    return data;
  },

  // Existing backend: POST /auth/resend-otp
  resendOtp: async (payload: ResendOtpRequest): Promise<ResendOtpResponse> => {
    const { data } = await apiClient.post<ResendOtpResponse>('/auth/resend-otp', payload);
    return data;
  },

  // Existing backend: GET /auth/me
  getProfile: async () => {
    const { data } = await apiClient.get('/auth/me');
    return data;
  },

  // Existing backend: POST /auth/logout
  logout: async () => {
    const { data } = await apiClient.post('/auth/logout');
    return data;
  },

  // Real Backend Feature: Forgot Password
  forgotPassword: async (payload: ForgotPasswordRequest): Promise<ForgotPasswordResponse> => {
    const { data } = await apiClient.post<ForgotPasswordResponse>(
      '/auth/forgot-password',
      payload,
    );
    return data;
  },

  // Real Backend Feature: Verify Password Reset OTP
  verifyPasswordResetOtp: async (
    payload: VerifyPasswordResetOtpRequest,
  ): Promise<VerifyPasswordResetOtpResponse> => {
    const { data } = await apiClient.post<VerifyPasswordResetOtpResponse>(
      '/auth/verify-password-reset-otp',
      payload,
    );
    return data;
  },

  // Real Backend Feature: Reset Password
  resetPassword: async (
    payload: ResetPasswordRequest,
  ): Promise<ResetPasswordResponse> => {
    const { data } = await apiClient.post<ResetPasswordResponse>(
      '/auth/reset-password',
      payload,
    );
    return data;
  },

  // Backend Feature: Google OAuth Ticket Exchange
  exchangeGoogleLogin: async (code: string): Promise<LoginResponse> => {
    const { data } = await apiClient.post<LoginResponse>(
      '/auth/google/exchange',
      { code },
    );
    return data;
  },
};
