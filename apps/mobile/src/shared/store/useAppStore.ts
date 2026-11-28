import { Platform } from 'react-native';
import { create } from 'zustand';

const DEFAULT_API_BASE_URL =
  Platform.OS === 'android'
    ? 'http://10.0.2.2:3000/api/v1'
    : 'http://localhost:3000/api/v1';

interface AppState {
  apiBaseUrl: string;
  hasSeenOnboarding: boolean;
  bookingRemindersEnabled: boolean;
  promoUpdatesEnabled: boolean;
  setApiBaseUrl: (url: string) => void;
  resetApiBaseUrl: () => void;
  completeOnboarding: () => void;
  resetOnboarding: () => void;
  setBookingRemindersEnabled: (enabled: boolean) => void;
  setPromoUpdatesEnabled: (enabled: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  apiBaseUrl: DEFAULT_API_BASE_URL,
  hasSeenOnboarding: false,
  bookingRemindersEnabled: true,
  promoUpdatesEnabled: false,
  setApiBaseUrl: (url) => set({ apiBaseUrl: url.replace(/\/+$/, '') }),
  resetApiBaseUrl: () => set({ apiBaseUrl: DEFAULT_API_BASE_URL }),
  completeOnboarding: () => set({ hasSeenOnboarding: true }),
  resetOnboarding: () => set({ hasSeenOnboarding: false }),
  setBookingRemindersEnabled: (enabled) =>
    set({ bookingRemindersEnabled: enabled }),
  setPromoUpdatesEnabled: (enabled) => set({ promoUpdatesEnabled: enabled }),
}));
