import { Platform } from 'react-native';
import type { DevicePlatform } from '@bookly/shared-types';
import { notificationsApi } from '../api/notificationsApi';

export type PushTokenProvider = () => Promise<string | null>;

let customTokenProvider: PushTokenProvider | null = null;
let lastRegisteredToken: string | null = null;

/**
 * Plug in a native FCM / APNs token provider (e.g. `@react-native-firebase/messaging`)
 * once `google-services.json` and `GoogleService-Info.plist` are added to the build.
 */
export function setPushTokenProvider(provider: PushTokenProvider | null): void {
  customTokenProvider = provider;
}

export async function syncPushTokenForSession(): Promise<void> {
  if (!customTokenProvider) return;

  try {
    const token = await customTokenProvider();
    if (!token || token.length < 16) return;

    const platform: DevicePlatform = Platform.OS === 'ios' ? 'IOS' : 'ANDROID';
    await notificationsApi.registerDeviceToken({
      platform,
      token,
      deviceName: `${Platform.OS === 'ios' ? 'iOS' : 'Android'} ${String(Platform.Version)}`,
      appVersion: '1.0.0',
    });
    lastRegisteredToken = token;
  } catch {
    // Non-blocking: push registration should never block authentication
  }
}

export async function unregisterCurrentPushToken(): Promise<void> {
  if (!lastRegisteredToken) return;
  const tokenToClear = lastRegisteredToken;
  lastRegisteredToken = null;
  try {
    await notificationsApi.unregisterDeviceToken(tokenToClear);
  } catch {
    // Ignore cleanup errors on logout
  }
}
