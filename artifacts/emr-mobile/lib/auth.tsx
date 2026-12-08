import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { api, clearToken, getToken, isAuthError, setToken, setUnauthorizedHandler } from "./api";

export interface EmrUser {
  id: string;
  name: string;
  role: string;
}

interface AuthContextValue {
  user: EmrUser | null;
  loading: boolean;
  /** Set when the session could not be restored or ended; shown on sign-in. */
  notice: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export const DEMO_EMAIL = "demo@aribots.local";
export const DEMO_PASSWORD = "demo";

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  notice: null,
  signIn: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<EmrUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const expiring = useRef(false);

  // Any request answered with 401 ends the session in one place: the token is
  // dropped, cached chart data is cleared and the router falls back to sign-in.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (expiring.current) return;
      expiring.current = true;
      void (async () => {
        await clearToken();
        setUser(null);
        setNotice("Your session has expired. Sign in again.");
        queryClient.clear();
        expiring.current = false;
      })();
    });
    return () => setUnauthorizedHandler(null);
  }, [queryClient]);

  useEffect(() => {
    (async () => {
      try {
        if (!(await getToken())) return;
        const me = await api<{ demo: boolean; user: EmrUser }>("/api/auth/me");
        setUser(me.user);
      } catch (err) {
        // Only a rejected credential ends the session. A timeout or a server
        // error keeps the token so the next launch can try again.
        if (isAuthError(err)) {
          await clearToken();
          setNotice("Your session has expired. Sign in again.");
        } else {
          setNotice(err instanceof Error ? err.message : "Could not reach the server.");
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    // A stale token must not ride along on the sign-in request.
    await clearToken();
    const res = await api<{ demo: boolean; user: EmrUser; token: string }>("/api/auth/login", {
      method: "POST",
      body: { email: email.trim(), password },
    });
    await setToken(res.token);
    setNotice(null);
    setUser(res.user);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api("/api/auth/logout", { method: "POST", timeoutMs: 5_000 });
    } catch {
      // The token is dropped locally either way.
    }
    await clearToken();
    setNotice(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo(() => ({ user, loading, notice, signIn, signOut }), [user, loading, notice, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

/** The author written on notes created from this app. */
export function authorName(user: EmrUser | null): string {
  return user?.name || "Demo Clinician";
}
