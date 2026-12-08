import React, { createContext, useCallback, useContext, useState, useEffect, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, setToken, clearToken, getToken, isAuthError, setUnauthorizedHandler } from "./api";
import { clearAllAriHistory } from "./ariHistory";

interface User {
  id: string;
  username: string;
  name?: string;
  specialty?: string;
  subspecialty?: string;
  hospital?: string;
  city?: string;
  state?: string;
  credential?: string;
  avatarUrl?: string;
  verified?: boolean;
  role?: string;
  yearsExperience?: number;
  bio?: string;
  badges?: string[];
  interests?: string[];
  rankingScore?: number;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  /** Set when a saved session exists but the server could not be reached at startup. */
  offline: boolean;
  retry: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  offline: false,
  retry: async () => {},
  signIn: async () => {},
  signOut: async () => {},
  refreshUser: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  const [offline, setOffline] = useState(false);

  const signOut = useCallback(async () => {
    await clearToken();
    // Clinical conversations must not survive sign-out on a shared device
    await clearAllAriHistory().catch(() => {});
    setUser(null);
    setOffline(false);
    // Drop all cached queries so the next user never sees stale data
    queryClient.clear();
  }, [queryClient]);

  const checkAuth = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      if (!token) return;
      const me = await apiGet<User>("/api/mobile/auth/me");
      setUser(me);
      setOffline(false);
    } catch (err) {
      // Only a rejection from the server invalidates the session. A network
      // failure keeps the token so the user is not signed out by a bad signal.
      if (isAuthError(err)) await clearToken();
      else setOffline(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Any authenticated request that comes back 401 ends the session.
  useEffect(() => {
    setUnauthorizedHandler(() => { signOut(); });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  async function signIn(email: string, password: string) {
    const res = await apiPost<{ token: string; user: User }>("/api/mobile/auth/login", { email, password });
    await setToken(res.token);
    // Always fetch fresh profile so stale cached data never leaks through
    try {
      const me = await apiGet<User>("/api/mobile/auth/me");
      setUser(me);
    } catch {
      setUser(res.user);
    }
    setOffline(false);
  }

  async function refreshUser() {
    try {
      const me = await apiGet<User>("/api/mobile/auth/me");
      setUser(me);
    } catch {}
  }

  return (
    <AuthContext.Provider value={{ user, loading, offline, retry: checkAuth, signIn, signOut, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
