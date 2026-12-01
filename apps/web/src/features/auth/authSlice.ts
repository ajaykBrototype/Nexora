import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { User } from './types/auth.types';

export interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

const STORAGE_KEY = 'nexora_auth_session';

const getInitialState = (): AuthState => {
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.user && parsed.accessToken) {
        return {
          user: parsed.user,
          accessToken: parsed.accessToken,
          refreshToken: parsed.refreshToken || null,
          isAuthenticated: true,
          isLoading: false,
        };
      }
    }
  } catch {
    // Ignore storage parse errors
  }

  return {
    user: null,
    accessToken: null,
    refreshToken: null,
    isAuthenticated: false,
    isLoading: false,
  };
};

const initialState: AuthState = getInitialState();

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{
        user: User;
        accessToken: string;
        refreshToken: string;
      }>,
    ) => {
      state.user = action.payload.user;
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      state.isAuthenticated = true;

      try {
        sessionStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            user: action.payload.user,
            accessToken: action.payload.accessToken,
            refreshToken: action.payload.refreshToken,
          }),
        );
      } catch {
        // Storage fail-safe
      }
    },
    updateAccessToken: (
      state,
      action: PayloadAction<{
        accessToken: string;
        refreshToken?: string;
      }>,
    ) => {
      state.accessToken = action.payload.accessToken;
      if (action.payload.refreshToken) {
        state.refreshToken = action.payload.refreshToken;
      }

      try {
        const saved = sessionStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          parsed.accessToken = action.payload.accessToken;
          if (action.payload.refreshToken) {
            parsed.refreshToken = action.payload.refreshToken;
          }
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        }
      } catch {
        // Storage fail-safe
      }
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
    logoutUser: (state) => {
      state.user = null;
      state.accessToken = null;
      state.refreshToken = null;
      state.isAuthenticated = false;

      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        // Storage fail-safe
      }
    },
  },
});

export const { setCredentials, updateAccessToken, setLoading, logoutUser } =
  authSlice.actions;

export default authSlice.reducer;
