import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { User } from '@shared/types';
import { api, setStoredToken } from '@/services/api';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const authEpochRef = useRef(0);

  const refreshUser = useCallback(async () => {
    const startEpoch = authEpochRef.current;
    try {
      const res = await api.auth.me();
      if (authEpochRef.current === startEpoch) {
        setUser(res.user);
      }
    } catch {
      if (authEpochRef.current === startEpoch) {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    const onAuthExpired = () => {
      authEpochRef.current += 1;
      setStoredToken(null);
      setUser(null);
      setLoading(false);
    };
    window.addEventListener('cb:auth-expired', onAuthExpired);
    return () => window.removeEventListener('cb:auth-expired', onAuthExpired);
  }, [refreshUser]);

  const login = useCallback(async (username: string, password: string) => {
    authEpochRef.current += 1;
    const res = await api.auth.login(username, password);
    setStoredToken(res.token);
    setUser(res.user);
    setLoading(false);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    authEpochRef.current += 1;
    try {
      await api.auth.logout();
    } finally {
      setStoredToken(null);
      setUser(null);
      setLoading(false);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
