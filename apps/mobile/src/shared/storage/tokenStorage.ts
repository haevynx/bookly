import { Platform } from 'react-native';
import * as Keychain from 'react-native-keychain';

const SERVICE_REFRESH = 'com.booklymobile.auth.refresh_token';
const SERVICE_BIOMETRIC = 'com.booklymobile.auth.biometric_session';
const SERVICE_PREFS = 'com.booklymobile.app.preferences';
const ACCOUNT_KEY = 'bookly_refresh_token';
const PREFS_KEY = 'bookly_prefs_v1';

export interface BiometryMeta {
  available: boolean;
  type: Keychain.BIOMETRY_TYPE | null;
  label: string;
}

export interface PersistedGpsLocation {
  lat: number;
  lng: number;
  label: string;
  fullAddress?: string;
}

export interface PersistedAppPrefs {
  hasSeenOnboarding?: boolean;
  bookingRemindersEnabled?: boolean;
  promoUpdatesEnabled?: boolean;
  selectedCity?: string | null;
  selectedDistrict?: string | null;
  gpsLocation?: PersistedGpsLocation | null;
  biometricLoginEnabled?: boolean;
  themePreference?: 'system' | 'light' | 'dark';
  language?: 'vi' | 'en';
}

export async function getBiometryMeta(): Promise<BiometryMeta> {
  try {
    const type = await Keychain.getSupportedBiometryType();
    if (!type) {
      return {
        available: false,
        type: null,
        label: Platform.OS === 'ios' ? 'Face ID / Touch ID' : 'Sinh trắc học',
      };
    }

    switch (type) {
      case Keychain.BIOMETRY_TYPE.FACE_ID:
        return { available: true, type, label: 'Face ID' };
      case Keychain.BIOMETRY_TYPE.TOUCH_ID:
        return { available: true, type, label: 'Touch ID' };
      case Keychain.BIOMETRY_TYPE.FINGERPRINT:
        return { available: true, type, label: 'Vân tay' };
      case Keychain.BIOMETRY_TYPE.FACE:
        return { available: true, type, label: 'Nhận diện khuôn mặt' };
      default:
        return { available: true, type, label: 'Sinh trắc học' };
    }
  } catch {
    return {
      available: false,
      type: null,
      label: Platform.OS === 'ios' ? 'Face ID / Touch ID' : 'Sinh trắc học',
    };
  }
}

export async function saveRefreshToken(refreshToken: string): Promise<void> {
  try {
    await Keychain.setGenericPassword(ACCOUNT_KEY, refreshToken, {
      service: SERVICE_REFRESH,
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch {
    // Graceful fallback if keychain is unavailable in non-native test runtimes
  }
}

export async function loadRefreshToken(): Promise<string | null> {
  try {
    const credentials = await Keychain.getGenericPassword({
      service: SERVICE_REFRESH,
    });
    if (credentials && typeof credentials.password === 'string') {
      return credentials.password;
    }
    return null;
  } catch {
    return null;
  }
}

export async function clearRefreshToken(): Promise<void> {
  try {
    await Keychain.resetGenericPassword({ service: SERVICE_REFRESH });
  } catch {
    // Ignore cleanup errors
  }
}

/**
 * Stores the active refresh token inside a hardware-backed biometric Keychain item.
 * Never stores plaintext passwords.
 */
export async function saveBiometricRefreshToken(
  email: string,
  refreshToken: string,
): Promise<boolean> {
  try {
    const result = await Keychain.setGenericPassword(email, refreshToken, {
      service: SERVICE_BIOMETRIC,
      accessControl:
        Keychain.ACCESS_CONTROL.BIOMETRY_CURRENT_SET_OR_DEVICE_PASSCODE,
      accessible: Keychain.ACCESSIBLE.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
    });
    return Boolean(result);
  } catch {
    return false;
  }
}

export async function hasBiometricRefreshToken(): Promise<boolean> {
  try {
    return await Keychain.hasGenericPassword({
      service: SERVICE_BIOMETRIC,
    });
  } catch {
    return false;
  }
}

export async function loadBiometricRefreshToken(prompt?: {
  title?: string;
  subtitle?: string;
  cancel?: string;
}): Promise<{ email: string; refreshToken: string } | null> {
  try {
    const credentials = await Keychain.getGenericPassword({
      service: SERVICE_BIOMETRIC,
      authenticationPrompt: {
        title: prompt?.title ?? 'Xác thực Bookly',
        subtitle:
          prompt?.subtitle ?? 'Sử dụng sinh trắc học để mở khóa tài khoản',
        cancel: prompt?.cancel ?? 'Hủy',
      },
    });
    if (
      credentials &&
      typeof credentials.username === 'string' &&
      typeof credentials.password === 'string'
    ) {
      return {
        email: credentials.username,
        refreshToken: credentials.password,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function clearBiometricRefreshToken(): Promise<void> {
  try {
    await Keychain.resetGenericPassword({ service: SERVICE_BIOMETRIC });
  } catch {
    // Ignore cleanup errors
  }
}

export async function savePersistedPrefs(
  prefs: PersistedAppPrefs,
): Promise<void> {
  try {
    await Keychain.setGenericPassword(PREFS_KEY, JSON.stringify(prefs), {
      service: SERVICE_PREFS,
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  } catch {
    // Graceful fallback in non-native environments
  }
}

export async function loadPersistedPrefs(): Promise<PersistedAppPrefs | null> {
  try {
    const credentials = await Keychain.getGenericPassword({
      service: SERVICE_PREFS,
    });
    if (credentials && typeof credentials.password === 'string') {
      return JSON.parse(credentials.password) as PersistedAppPrefs;
    }
    return null;
  } catch {
    return null;
  }
}
