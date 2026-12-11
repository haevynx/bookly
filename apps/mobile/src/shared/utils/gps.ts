import Geolocation from '@react-native-community/geolocation';
import { Linking, PermissionsAndroid, Platform } from 'react-native';

export interface GpsPosition {
  lat: number;
  lng: number;
}

export interface ReverseGeocodedPlace {
  /** Concise label for header pill, e.g. "Quận 1, TP. Hồ Chí Minh" */
  label: string;
  /** Descriptive address line for location sheet subtitle */
  fullAddress: string;
}

export type GpsReadResult =
  | { ok: true; position: GpsPosition }
  | { ok: false; reason: 'denied' | 'unavailable' | 'timeout'; message: string };

Geolocation.setRNConfiguration({
  skipPermissionRequests: false,
  authorizationLevel: 'whenInUse',
  locationProvider: 'auto',
});

async function ensureLocationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    const fineGranted = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    );
    if (fineGranted) return true;

    const status = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      {
        title: 'Quyền truy cập vị trí',
        message:
          'Bookly cần vị trí hiện tại để gợi ý Barber Shop & Hair Salon gần bạn nhất.',
        buttonPositive: 'Cho phép',
        buttonNegative: 'Từ chối',
      },
    );
    return status === PermissionsAndroid.RESULTS.GRANTED;
  }

  return new Promise<boolean>((resolve) => {
    Geolocation.requestAuthorization(
      () => resolve(true),
      () => resolve(false),
    );
  });
}

function readSinglePosition(options: {
  enableHighAccuracy: boolean;
  timeout: number;
  maximumAge: number;
}): Promise<GpsReadResult> {
  return new Promise<GpsReadResult>((resolve) => {
    Geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          ok: true,
          position: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          },
        });
      },
      (err) => {
        if (err.code === 1) {
          resolve({
            ok: false,
            reason: 'denied',
            message:
              'Quyền truy cập GPS bị từ chối. Vui lòng bật trong Cài đặt.',
          });
          return;
        }
        if (err.code === 3) {
          resolve({
            ok: false,
            reason: 'timeout',
            message:
              'Không thể lấy tín hiệu GPS kịp thời. Vui lòng thử lại hoặc chọn khu vực thủ công.',
          });
          return;
        }
        resolve({
          ok: false,
          reason: 'unavailable',
          message:
            'Thiết bị chưa bật dịch vụ định vị (GPS). Vui lòng kiểm tra lại.',
        });
      },
      options,
    );
  });
}

/**
 * Two-stage fast location lookup:
 * 1. Network/cached fix (`enableHighAccuracy: false`, 3.5s timeout, 5m cache) -> locks in <300ms indoors!
 * 2. High-accuracy satellite fallback only if Stage 1 fails.
 */
export async function getCurrentDevicePosition(): Promise<GpsReadResult> {
  const granted = await ensureLocationPermission();
  if (!granted) {
    return {
      ok: false,
      reason: 'denied',
      message:
        'Chưa có quyền vị trí. Bạn có thể bật quyền GPS trong Cài đặt thiết bị.',
    };
  }

  const fastFix = await readSinglePosition({
    enableHighAccuracy: false,
    timeout: 3_500,
    maximumAge: 300_000,
  });
  if (fastFix.ok || fastFix.reason === 'denied') {
    return fastFix;
  }

  return readSinglePosition({
    enableHighAccuracy: true,
    timeout: 8_000,
    maximumAge: 120_000,
  });
}

/** Fast approximate distance check in meters to avoid redundant reverse-geocoding */
export function isWithinMeters(
  a: GpsPosition,
  b: GpsPosition,
  maxMeters: number,
): boolean {
  const dLat = (a.lat - b.lat) * 111_320;
  const dLng =
    (a.lng - b.lng) * 111_320 * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  return Math.hypot(dLat, dLng) <= maxMeters;
}

export async function reverseGeocodePosition(
  lat: number,
  lng: number,
  language: 'vi' | 'en' = 'vi',
): Promise<ReverseGeocodedPlace> {
  const fallbackLabel =
    language === 'vi' ? 'Vị trí hiện tại' : 'Current location';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      String(lat),
    )}&lon=${encodeURIComponent(String(lng))}&zoom=16&addressdetails=1&accept-language=${language}`;

    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'BooklyMobile/1.0 (https://bookly.vn)',
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      return { label: fallbackLabel, fullAddress: fallbackLabel };
    }

    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        road?: string;
        house_number?: string;
        quarter?: string;
        suburb?: string;
        neighbourhood?: string;
        city_district?: string;
        district?: string;
        county?: string;
        city?: string;
        town?: string;
        village?: string;
        state?: string;
        country?: string;
      };
    };

    const addr = data.address;
    if (!addr) {
      return { label: fallbackLabel, fullAddress: fallbackLabel };
    }

    const area =
      addr.city_district ||
      addr.district ||
      addr.suburb ||
      addr.quarter ||
      addr.neighbourhood ||
      addr.county;
    const city = addr.city || addr.town || addr.village || addr.state;
    const street = [addr.house_number, addr.road].filter(Boolean).join(' ');

    const labelParts = [area, city].filter(
      (part, idx, arr): part is string =>
        Boolean(part) && arr.indexOf(part) === idx,
    );
    const label =
      labelParts.length > 0
        ? labelParts.join(', ')
        : addr.country || fallbackLabel;

    const fullParts = [street, area, city].filter(
      (part, idx, arr): part is string =>
        Boolean(part) && arr.indexOf(part) === idx,
    );
    const fullAddress =
      fullParts.length > 0
        ? fullParts.join(', ')
        : data.display_name || label;

    return { label, fullAddress };
  } catch {
    return { label: fallbackLabel, fullAddress: fallbackLabel };
  } finally {
    clearTimeout(timer);
  }
}

export async function openDeviceLocationSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch {
    // Ignore if device blocks settings deep link
  }
}
