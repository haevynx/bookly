import { Platform } from 'react-native';
import { create } from 'zustand';
import {
  loadPersistedPrefs,
  type PersistedAppPrefs,
  savePersistedPrefs,
} from '../storage/tokenStorage';

const DEFAULT_API_BASE_URL =
  Platform.OS === 'android'
    ? 'http://10.0.2.2:3000/api/v1'
    : 'http://localhost:3000/api/v1';

export type ThemePreference = 'system' | 'light' | 'dark';
export type AppLanguage = 'vi' | 'en';

interface SearchPreset {
  keyword?: string;
  instantConfirmOnly?: boolean;
}

export interface DeviceGpsLocation {
  lat: number;
  lng: number;
  label: string;
  fullAddress?: string;
}

interface AppState {
  apiBaseUrl: string;
  hasSeenOnboarding: boolean;
  bookingRemindersEnabled: boolean;
  promoUpdatesEnabled: boolean;
  selectedCity: string | null;
  selectedDistrict: string | null;
  gpsLocation: DeviceGpsLocation | null;
  hasAttemptedAutoGps: boolean;
  pendingSearchPreset: SearchPreset | null;
  biometricLoginEnabled: boolean;
  themePreference: ThemePreference;
  language: AppLanguage;
  hydrated: boolean;
  isOffline: boolean;
  hydratePreferences: () => Promise<void>;
  setIsOffline: (offline: boolean) => void;
  setApiBaseUrl: (url: string) => void;
  resetApiBaseUrl: () => void;
  completeOnboarding: () => void;
  resetOnboarding: () => void;
  setBookingRemindersEnabled: (enabled: boolean) => void;
  setPromoUpdatesEnabled: (enabled: boolean) => void;
  setSelectedLocation: (city: string | null, district: string | null) => void;
  setGpsLocation: (loc: DeviceGpsLocation | null) => void;
  markAutoGpsAttempted: () => void;
  setPendingSearchPreset: (preset: SearchPreset | null) => void;
  setBiometricLoginEnabled: (enabled: boolean) => void;
  setThemePreference: (pref: ThemePreference) => void;
  setLanguage: (lang: AppLanguage) => void;
}

function persistSnapshot(state: AppState): void {
  const payload: PersistedAppPrefs = {
    hasSeenOnboarding: state.hasSeenOnboarding,
    bookingRemindersEnabled: state.bookingRemindersEnabled,
    promoUpdatesEnabled: state.promoUpdatesEnabled,
    selectedCity: state.selectedCity,
    selectedDistrict: state.selectedDistrict,
    biometricLoginEnabled: state.biometricLoginEnabled,
    themePreference: state.themePreference,
    language: state.language,
  };
  void savePersistedPrefs(payload);
}

export const useAppStore = create<AppState>((set, get) => ({
  apiBaseUrl: DEFAULT_API_BASE_URL,
  hasSeenOnboarding: false,
  bookingRemindersEnabled: true,
  promoUpdatesEnabled: false,
  selectedCity: 'TP. Hồ Chí Minh',
  selectedDistrict: null,
  gpsLocation: null,
  hasAttemptedAutoGps: false,
  pendingSearchPreset: null,
  biometricLoginEnabled: false,
  themePreference: 'system',
  language: 'vi',
  hydrated: false,
  isOffline: false,

  setIsOffline: (isOffline) => set({ isOffline }),

  hydratePreferences: async () => {
    const saved = await loadPersistedPrefs();
    if (!saved) {
      set({ hydrated: true });
      return;
    }
    set((prev) => ({
      hasSeenOnboarding: saved.hasSeenOnboarding ?? prev.hasSeenOnboarding,
      bookingRemindersEnabled:
        saved.bookingRemindersEnabled ?? prev.bookingRemindersEnabled,
      promoUpdatesEnabled:
        saved.promoUpdatesEnabled ?? prev.promoUpdatesEnabled,
      selectedCity:
        saved.selectedCity !== undefined
          ? saved.selectedCity
          : prev.selectedCity,
      selectedDistrict:
        saved.selectedDistrict !== undefined
          ? saved.selectedDistrict
          : prev.selectedDistrict,
      biometricLoginEnabled:
        saved.biometricLoginEnabled ?? prev.biometricLoginEnabled,
      themePreference: saved.themePreference ?? prev.themePreference,
      language: saved.language ?? prev.language,
      hydrated: true,
    }));
  },

  setApiBaseUrl: (url) => set({ apiBaseUrl: url.replace(/\/+$/, '') }),
  resetApiBaseUrl: () => set({ apiBaseUrl: DEFAULT_API_BASE_URL }),
  completeOnboarding: () => {
    set({ hasSeenOnboarding: true });
    persistSnapshot(get());
  },
  resetOnboarding: () => {
    set({ hasSeenOnboarding: false });
    persistSnapshot(get());
  },
  setBookingRemindersEnabled: (enabled) => {
    set({ bookingRemindersEnabled: enabled });
    persistSnapshot(get());
  },
  setPromoUpdatesEnabled: (enabled) => {
    set({ promoUpdatesEnabled: enabled });
    persistSnapshot(get());
  },
  setSelectedLocation: (selectedCity, selectedDistrict) => {
    set({ selectedCity, selectedDistrict, gpsLocation: null });
    persistSnapshot(get());
  },
  setGpsLocation: (gpsLocation) => {
    set({
      gpsLocation,
      ...(gpsLocation ? { selectedCity: null, selectedDistrict: null } : {}),
    });
  },
  markAutoGpsAttempted: () => set({ hasAttemptedAutoGps: true }),
  setPendingSearchPreset: (pendingSearchPreset) => set({ pendingSearchPreset }),
  setBiometricLoginEnabled: (biometricLoginEnabled) => {
    set({ biometricLoginEnabled });
    persistSnapshot(get());
  },
  setThemePreference: (themePreference) => {
    set({ themePreference });
    persistSnapshot(get());
  },
  setLanguage: (language) => {
    set({ language });
    persistSnapshot(get());
  },
}));
