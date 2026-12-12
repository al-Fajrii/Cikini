import { useCallback, useEffect, useState } from 'react';
import { AppHttpError } from '../../../shared/lib/http';
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from '../server/auth-service';
import type { AuthUser, LoginInput, RegisterInput } from '../types';

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const current = await getCurrentUser();
      setUser(current);
      setError(null);
    } catch {
      setError('Gagal memuat sesi pengguna.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const register = useCallback(async (input: RegisterInput): Promise<AuthUser | null> => {
    setError(null);
    try {
      const created = await registerUser(input);
      setUser(created);
      return created;
    } catch (err) {
      const message =
        err instanceof AppHttpError ? err.message : 'Gagal mendaftarkan akun.';
      setError(message);
      return null;
    }
  }, []);

  const login = useCallback(async (input: LoginInput): Promise<AuthUser | null> => {
    setError(null);
    try {
      const signedIn = await loginUser(input);
      setUser(signedIn);
      return signedIn;
    } catch (err) {
      const message =
        err instanceof AppHttpError ? err.message : 'Gagal masuk ke akun.';
      setError(message);
      return null;
    }
  }, []);

  const logout = useCallback(async () => {
    setError(null);
    await logoutUser();
    setUser(null);
  }, []);

  return {
    user,
    loading,
    error,
    register,
    login,
    logout,
    refresh,
    clearError: () => setError(null),
  };
}
