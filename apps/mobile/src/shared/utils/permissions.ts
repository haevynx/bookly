import {
  Linking,
  type Permission,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import { Alert } from '../components/AlertDialog';

function promptOpenAppSettings(title: string, message: string): void {
  Alert.alert(title, message, [
    { text: 'Để sau', style: 'cancel' },
    {
      text: 'Mở Cài đặt',
      onPress: () => {
        void Linking.openSettings();
      },
    },
  ]);
}

async function requestAndroidPermission(
  permission: Permission,
  rationale: { title: string; message: string },
  options?: { promptSettingsOnDeny?: boolean; deniedMessage?: string },
): Promise<boolean> {
  if (Platform.OS !== 'android') return true;

  const alreadyGranted = await PermissionsAndroid.check(permission);
  if (alreadyGranted) return true;

  const result = await PermissionsAndroid.request(permission, {
    title: rationale.title,
    message: rationale.message,
    buttonPositive: 'Cho phép',
    buttonNegative: 'Từ chối',
  });

  if (result === PermissionsAndroid.RESULTS.GRANTED) {
    return true;
  }

  if (options?.promptSettingsOnDeny) {
    promptOpenAppSettings(
      rationale.title,
      options.deniedMessage ??
        'Quyền này đang bị tắt. Hãy bật lại trong Cài đặt ứng dụng để sử dụng tính năng.',
    );
  }
  return false;
}

/**
 * Requests Android 13+ (API 33+) `POST_NOTIFICATIONS` runtime permission.
 * iOS notification permission is requested natively via `UNUserNotificationCenter` in `AppDelegate.swift`.
 */
export async function requestNotificationPermission(options?: {
  promptSettingsOnDeny?: boolean;
}): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const apiLevel = Number(Platform.Version);
  if (Number.isFinite(apiLevel) && apiLevel < 33) {
    return true;
  }

  return requestAndroidPermission(
    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    {
      title: 'Quyền gửi thông báo',
      message:
        'Bookly cần quyền thông báo để nhắc lịch hẹn sắp tới và báo ngay khi có khung giờ trống.',
    },
    {
      promptSettingsOnDeny: options?.promptSettingsOnDeny,
      deniedMessage:
        'Bạn đang tắt quyền thông báo cho Bookly. Mở Cài đặt để bật lại nhắc lịch hẹn.',
    },
  );
}

/**
 * Requests Android runtime CAMERA permission before opening the camera.
 * On iOS, the system prompts automatically via `NSCameraUsageDescription`.
 */
export async function requestCameraPermission(): Promise<boolean> {
  return requestAndroidPermission(
    PermissionsAndroid.PERMISSIONS.CAMERA,
    {
      title: 'Quyền sử dụng Camera',
      message: 'Bookly cần quyền camera để bạn chụp ảnh đại diện mới.',
    },
    {
      promptSettingsOnDeny: true,
      deniedMessage:
        'Chưa có quyền Camera. Vui lòng bật quyền Camera cho Bookly trong Cài đặt.',
    },
  );
}

/**
 * Requests Android photo library permission (API 33+ `READ_MEDIA_IMAGES`, API <= 32 `READ_EXTERNAL_STORAGE`).
 * On iOS, the system prompts automatically via `NSPhotoLibraryUsageDescription`.
 */
export async function requestPhotoLibraryPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const apiLevel = Number(Platform.Version);
  const permission =
    Number.isFinite(apiLevel) && apiLevel >= 33
      ? PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES
      : PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;

  return requestAndroidPermission(
    permission,
    {
      title: 'Quyền truy cập thư viện ảnh',
      message: 'Bookly cần quyền thư viện ảnh để bạn chọn ảnh đại diện.',
    },
    {
      promptSettingsOnDeny: true,
      deniedMessage:
        'Chưa có quyền truy cập ảnh. Vui lòng bật quyền Ảnh/Phương tiện cho Bookly trong Cài đặt.',
    },
  );
}
