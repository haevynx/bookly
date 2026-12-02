import type { AuthResponseData, UserProfile } from '@bookly/shared-types';
import { create } from 'zustand';
import {
  clearBiometricRefreshToken,
  clearRefreshToken,
  loadRefreshToken,
  saveBiometricRefreshToken,
  saveRefreshToken,
} from '../storage/tokenStorage';
import { useAppStore } from './useAppStore';

export type AuthStatus = 'bootstrapping' | 'authenticated' | 'guest';

interface AuthState {
  status: AuthStatus;
  user: UserProfile | null;
  accessToken: string | null;
  refreshToken: string | null;
  setSession: (data: AuthResponseData) => Promise<void>;
  setUser: (user: UserProfile) => void;
  clearSession: () => Promise<void>;
  finishBootstrapAsGuest: () => void;
  loadStoredRefreshToken: () => Promise<string | null>;
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'bootstrapping',
  user: null,
  accessToken: null,
  refreshToken: null,

  setSession: async (data) => {
    await saveRefreshToken(data.tokens.refreshToken);
    // Keep biometric vault in sync whenever refresh token rotates
    if (useAppStore.getState().biometricLoginEnabled) {
      await saveBiometricRefreshToken(data.user.email, data.tokens.refreshToken);
    }
    set({
      status: 'authenticated',
      user: data.user,
      accessToken: data.tokens.accessToken,
      refreshToken: data.tokens.refreshToken,
    });
  },

  setUser: (user) => set({ user }),

  clearSession: async () => {
    await Promise.all([clearRefreshToken(), clearBiometricRefreshToken()]);
    set({
      status: 'guest',
      user: null,
      accessToken: null,
      refreshToken: null,
    });
  },

  finishBootstrapAsGuest: () => set({ status: 'guest' }),

  loadStoredRefreshToken: async () => loadRefreshToken(),
}));
