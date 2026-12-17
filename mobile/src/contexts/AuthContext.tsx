import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { UserProfile, Zone } from '../models/types';
import { initApiBaseUrl, setSessionExpiredListener } from '../services/api';
import {
  fetchMe,
  fetchZones,
  loginRequest,
  logoutRequest,
  registerCitizenRequest,
} from '../services/authService';
import { clearAuthTokens, getAccessToken } from '../storage/secureStorage';

interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  zones: Zone[];
  sessionExpiredNotice: string | null;
  clearSessionExpiredNotice: () => void;
  signIn: (email: string, password: string) => Promise<UserProfile>;
  signUp: (payload: {
    email: string;
    password: string;
    password_confirm: string;
    display_name?: string;
  }) => Promise<UserProfile>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshZones: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [zones, setZones] = useState<Zone[]>([]);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<string | null>(null);

  const refreshZones = useCallback(async () => {
    try {
      const z = await fetchZones();
      setZones(z);
    } catch {
      // Silencieux hors-ligne : les zones restent facultatives pour le signalement
    }
  }, []);

  useEffect(() => {
    setSessionExpiredListener(() => {
      // Section 9.3 : masquer immédiatement les vues protégées à l'expiration de session
      setUser(null);
      setSessionExpiredNotice(
        'Votre session a expiré ou a été révoquée. Veuillez vous reconnecter.'
      );
    });

    (async () => {
      try {
        await initApiBaseUrl();
        const token = await getAccessToken();
        if (token) {
          try {
            const profile = await fetchMe();
            setUser(profile);
          } catch {
            await clearAuthTokens();
            setUser(null);
          }
        }
        await refreshZones();
      } finally {
        setIsLoading(false);
      }
    })();

    return () => setSessionExpiredListener(null);
  }, [refreshZones]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await loginRequest(email, password);
      setSessionExpiredNotice(null);
      setUser(res.user);
      refreshZones();
      return res.user;
    },
    [refreshZones]
  );

  const signUp = useCallback(
    async (payload: {
      email: string;
      password: string;
      password_confirm: string;
      display_name?: string;
    }) => {
      return registerCitizenRequest(payload);
    },
    []
  );

  const signOut = useCallback(async () => {
    await logoutRequest();
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const profile = await fetchMe();
    setUser(profile);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        zones,
        sessionExpiredNotice,
        clearSessionExpiredNotice: () => setSessionExpiredNotice(null),
        signIn,
        signUp,
        signOut,
        refreshProfile,
        refreshZones,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
