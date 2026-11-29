import type { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { apiClient } from './axios';
import { store } from '@/store';
import { updateAccessToken, logoutUser } from '@/features/auth/authSlice';
import type { RefreshTokenResponse } from '@/features/auth/types/auth.types';

let isRefreshing = false;
let failedQueue: {
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}[] = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

export const setupInterceptors = () => {
  // Request Interceptor: Injects Bearer token from Redux memory
  apiClient.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      const state = store.getState();
      const token = state.auth.accessToken;

      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      return config;
    },
    (error) => Promise.reject(error),
  );

  // Response Interceptor: Mutex/Queue based refresh token handler
  apiClient.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
      const originalRequest = error.config as InternalAxiosRequestConfig & {
        _retry?: boolean;
      };

      if (!originalRequest) {
        return Promise.reject(error);
      }

      // If 401 Unauthorized and not already retried and not the login/refresh endpoint
      if (
        error.response?.status === 401 &&
        !originalRequest._retry &&
        !originalRequest.url?.includes('/auth/login') &&
        !originalRequest.url?.includes('/auth/refresh')
      ) {
        if (isRefreshing) {
          return new Promise<string>((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          })
            .then((token) => {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              return apiClient(originalRequest);
            })
            .catch((err) => Promise.reject(err));
        }

        originalRequest._retry = true;
        isRefreshing = true;

        const currentRefreshToken = store.getState().auth.refreshToken;

        if (!currentRefreshToken) {
          store.dispatch(logoutUser());
          processQueue(new Error('No refresh token available'), null);
          isRefreshing = false;
          return Promise.reject(error);
        }

        try {
          const { data } = await apiClient.post<RefreshTokenResponse>(
            '/auth/refresh',
            { refreshToken: currentRefreshToken },
          );

          store.dispatch(
            updateAccessToken({
              accessToken: data.accessToken,
              refreshToken: data.refreshToken,
            }),
          );

          processQueue(null, data.accessToken);
          originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
          return apiClient(originalRequest);
        } catch (refreshErr) {
          processQueue(refreshErr, null);
          store.dispatch(logoutUser());
          return Promise.reject(refreshErr);
        } finally {
          isRefreshing = false;
        }
      }

      return Promise.reject(error);
    },
  );
};
