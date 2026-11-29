import { useAppSelector, useAppDispatch } from '@/store/hooks';
import { logoutUser } from '../authSlice';
import { authApi } from '../api/auth.api';

export const useAuth = () => {
  const dispatch = useAppDispatch();
  const { user, accessToken, isAuthenticated, isLoading } = useAppSelector(
    (state) => state.auth,
  );

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore network errors on logout
    } finally {
      dispatch(logoutUser());
    }
  };

  return {
    user,
    accessToken,
    isAuthenticated,
    isLoading,
    logout,
  };
};
