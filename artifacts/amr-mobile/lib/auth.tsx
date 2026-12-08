import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { ApiError, api, clearToken, getToken, setToken, setUnauthorizedHandler } from "./api";

export interface Clinician {
  id: string;
  username: string;
  name?: string;
  specialty?: string;
  hospital?: string;
  credential?: string;
  role?: string;
}

interface AuthContextValue {
  user: Clinician | null;
  loading: boolean;
  /** Set when a session ended on its own (expired token), for the sign-in screen. */
  notice: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export const DEMO_EMAIL = "demo@aribots.local";
export const DEMO_PASSWORD = "demo";

const USER_KEY = "amr_mobile_user";

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  notice: null,
  signIn: async () => {},
  signOut: async () => {},
});

async function readCachedUser(): Promise<Clinician | null> {
  try {
    const raw = await AsyncStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as Clinician) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Clinician | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const dropSession = useCallback(async () => {
    await clearToken();
    await AsyncStorage.removeItem(USER_KEY).catch(() => {});
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!(await getToken())) return;
        const me = await api<Clinician>("/api/mobile/auth/me");
        if (cancelled) return;
        setUser(me);
        AsyncStorage.setItem(USER_KEY, JSON.stringify(me)).catch(() => {});
      } catch (err) {
        if (cancelled) return;
        // Only a rejected credential ends the session. A network failure or a
        // server error keeps the token and falls back to the last known
        // profile, so a weak signal on the ward does not sign anyone out.
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          await dropSession();
        } else {
          const cached = await readCachedUser();
          if (!cancelled && cached) setUser(cached);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [dropSession]);

  // Any request that comes back 401 while signed in ends the session.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setNotice("Your session has expired. Sign in again.");
      void dropSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [dropSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await api<{ token: string; user: Clinician }>("/api/mobile/auth/login", {
      method: "POST",
      body: { email: email.trim(), password },
    });
    await setToken(res.token);
    AsyncStorage.setItem(USER_KEY, JSON.stringify(res.user)).catch(() => {});
    setNotice(null);
    setUser(res.user);
  }, []);

  const signOut = useCallback(async () => {
    setNotice(null);
    await dropSession();
  }, [dropSession]);

  const value = useMemo(() => ({ user, loading, notice, signIn, signOut }), [user, loading, notice, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
