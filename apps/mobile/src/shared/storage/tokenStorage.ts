import * as Keychain from 'react-native-keychain';

const SERVICE_NAME = 'com.booklymobile.auth.refresh_token';
const ACCOUNT_KEY = 'bookly_refresh_token';

export async function saveRefreshToken(refreshToken: string): Promise<void> {
  try {
    await Keychain.setGenericPassword(ACCOUNT_KEY, refreshToken, {
      service: SERVICE_NAME,
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch {
    // Graceful fallback if keychain is unavailable in non-native test runtimes
  }
}

export async function loadRefreshToken(): Promise<string | null> {
  try {
    const credentials = await Keychain.getGenericPassword({
      service: SERVICE_NAME,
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
    await Keychain.resetGenericPassword({ service: SERVICE_NAME });
  } catch {
    // Ignore cleanup errors
  }
}
