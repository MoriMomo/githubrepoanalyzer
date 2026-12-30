import { create } from "zustand";
import type { LlmProvider, UserProfile } from "~/types";
import { api } from "./api";
import { SessionStorageAdapter } from "./storage";

export interface AuthState {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  initialized: boolean;
  error: string | null;
  init: () => Promise<void>;
  refreshUser: () => Promise<UserProfile | null>;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (name: string, email: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  updateSettings: (payload: {
    name?: string;
    githubToken?: string;
    clearGithubToken?: boolean;
    llmProvider?: LlmProvider;
    llmApiKey?: string;
    clearLlmApiKey?: boolean;
  }) => Promise<UserProfile>;
  setUser: (user: UserProfile | null) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,
  initialized: false,
  error: null,

  init: async () => {
    if (get().initialized) return;
    set({ isLoading: true });
    try {
      const { user } = await api.me();
      set({
        user,
        isAuthenticated: Boolean(user),
        isLoading: false,
        initialized: true,
        error: null,
      });
    } catch {
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        initialized: true,
      });
    }
  },

  refreshUser: async () => {
    try {
      const { user } = await api.me();
      set({ user, isAuthenticated: Boolean(user) });
      return user;
    } catch {
      return get().user;
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { user } = await api.login({ email, password });
      set({
        user,
        isAuthenticated: true,
        isLoading: false,
        initialized: true,
        error: null,
      });
      await SessionStorageAdapter.syncLocalToCloud().catch(() => 0);
      return user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Sign in failed";
      set({ isLoading: false, error: msg });
      throw err;
    }
  },

  register: async (name, email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { user } = await api.register({ name, email, password });
      set({
        user,
        isAuthenticated: true,
        isLoading: false,
        initialized: true,
        error: null,
      });
      await SessionStorageAdapter.syncLocalToCloud().catch(() => 0);
      return user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Registration failed";
      set({ isLoading: false, error: msg });
      throw err;
    }
  },

  logout: async () => {
    set({ isLoading: true, error: null });
    try {
      await api.logout();
    } finally {
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
      });
    }
  },

  updateSettings: async (payload) => {
    const { user } = await api.updateSettings(payload);
    set({ user, isAuthenticated: true });
    return user;
  },

  setUser: (user) => set({ user, isAuthenticated: Boolean(user) }),
  clearError: () => set({ error: null }),
}));
