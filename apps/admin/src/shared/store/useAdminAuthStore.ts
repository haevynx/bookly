import type { AuthResponseData, UserProfile } from '@bookly/shared-types';
import { create } from 'zustand';

const REFRESH_KEY = 'bookly_admin_refresh_token';

interface AdminAuthState {
  bootstrapped: boolean;
  user: UserProfile | null;
  accessToken: string | null;
  refreshToken: string | null;
  selectedBusinessId: string | null;
  setSession: (data: AuthResponseData) => void;
  setUser: (user: UserProfile) => void;
  setSelectedBusinessId: (businessId: string | null) => void;
  clearSession: () => void;
  markBootstrapped: () => void;
  getStoredRefreshToken: () => string | null;
}

export const useAdminAuthStore = create<AdminAuthState>((set) => ({
  bootstrapped: false,
  user: null,
  accessToken: null,
  refreshToken: null,
  selectedBusinessId: null,

  setSession: (data) => {
    window.localStorage.setItem(REFRESH_KEY, data.tokens.refreshToken);
    const defaultBizId = data.user.memberships?.[0]?.businessId ?? null;
    set((prev) => ({
      bootstrapped: true,
      user: data.user,
      accessToken: data.tokens.accessToken,
      refreshToken: data.tokens.refreshToken,
      selectedBusinessId: prev.selectedBusinessId ?? defaultBizId,
    }));
  },

  setUser: (user) => set({ user }),

  setSelectedBusinessId: (businessId) => set({ selectedBusinessId: businessId }),

  clearSession: () => {
    window.localStorage.removeItem(REFRESH_KEY);
    set({
      bootstrapped: true,
      user: null,
      accessToken: null,
      refreshToken: null,
      selectedBusinessId: null,
    });
  },

  markBootstrapped: () => set({ bootstrapped: true }),

  getStoredRefreshToken: () => window.localStorage.getItem(REFRESH_KEY),
}));
