"use client";

import { create } from "zustand";
import { api, refreshSession, registerSessionListener, setAccessToken } from "@/lib/api";
import type { AuthResponse, User } from "@/lib/types";

type Status = "loading" | "authenticated" | "anonymous";

interface AuthState {
  status: Status;
  user: User | null;
  bootstrap: () => Promise<void>;
  setSession: (auth: AuthResponse) => void;
  login: (identifier: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  /** Signs out every device (POST /v1/auth/logout-all), then this browser. */
  logoutAll: () => Promise<void>;
  updateUser: (patch: Partial<User>) => void;
}

let refreshTimer: ReturnType<typeof setTimeout> | undefined;
let bootstrapped = false;

function scheduleRefresh(expiresInSeconds: number) {
  clearTimeout(refreshTimer);
  // Refresh one minute before the access token expires.
  const delay = Math.max(30, expiresInSeconds - 60) * 1000;
  refreshTimer = setTimeout(() => void refreshSession(), delay);
}

export const useAuth = create<AuthState>((set, get) => {
  registerSessionListener((auth) => {
    if (auth) {
      scheduleRefresh(auth.expiresIn);
      set({ status: "authenticated", user: auth.user });
    } else {
      clearTimeout(refreshTimer);
      set({ status: "anonymous", user: null });
    }
  });

  return {
    status: "loading",
    user: null,

    bootstrap: async () => {
      if (bootstrapped) return;
      bootstrapped = true;
      await refreshSession();
    },

    setSession: (auth) => {
      setAccessToken(auth.accessToken);
      scheduleRefresh(auth.expiresIn);
      set({ status: "authenticated", user: auth.user });
    },

    login: async (identifier, password) => {
      const auth = await api<AuthResponse>("/v1/auth/login", {
        method: "POST",
        body: { identifier, password },
        auth: false,
      });
      get().setSession(auth);
      return auth.user;
    },

    logout: async () => {
      try {
        await api("/v1/auth/logout", { method: "POST", auth: false });
      } finally {
        clearTimeout(refreshTimer);
        setAccessToken(null);
        set({ status: "anonymous", user: null });
      }
    },

    logoutAll: async () => {
      await api("/v1/auth/logout-all", { method: "POST" });
      await get().logout();
    },

    updateUser: (patch) => set((s) => (s.user ? { user: { ...s.user, ...patch } } : s)),
  };
});
