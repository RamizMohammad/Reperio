import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, tokenStore } from "./api";
import type { TokenOut, User } from "./types";

interface AuthState {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (email: string, password: string, display_name: string) => Promise<User>;
  logout: () => void;
  refresh: () => Promise<void>;
  isEditor: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const qc = useQueryClient();

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) {
      setUser(null);
      return;
    }
    try {
      setUser(await api.get<User>("/auth/me"));
    } catch {
      tokenStore.set(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setReady(true));
  }, [refresh]);

  const accept = useCallback(
    (t: TokenOut) => {
      tokenStore.set(t.access_token);
      setUser(t.user);
      qc.invalidateQueries();
      return t.user;
    },
    [qc],
  );

  const value = useMemo<AuthState>(
    () => ({
      user,
      ready,
      login: async (email, password) => accept(await api.post<TokenOut>("/auth/login", { email, password })),
      register: async (email, password, display_name) =>
        accept(await api.post<TokenOut>("/auth/register", { email, password, display_name })),
      logout: () => {
        tokenStore.set(null);
        setUser(null);
        qc.clear();
      },
      refresh,
      isEditor: user?.role === "editor" || user?.role === "admin",
      isAdmin: user?.role === "admin",
    }),
    [user, ready, accept, refresh, qc],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
