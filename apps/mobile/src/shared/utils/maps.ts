import { ActionSheetIOS, Linking, Platform } from 'react-native';
import { Alert } from '../components/AlertDialog';

export interface MapDestination {
  label: string;
  addressLine: string;
  district?: string | null;
  city?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
}

export interface CityDirectoryEntry {
  city: string;
  districts: string[];
}

export const VIETNAM_LOCATION_DIRECTORY: CityDirectoryEntry[] = [
  {
    city: 'TP. Hồ Chí Minh',
    districts: [
      'Quận 1',
      'Quận 3',
      'Quận 7',
      'Bình Thạnh',
      'Phú Nhuận',
      'Tân Bình',
      'TP. Thủ Đức',
    ],
  },
  {
    city: 'Hà Nội',
    districts: ['Hoàn Kiếm', 'Ba Đình', 'Đống Đa', 'Cầu Giấy', 'Tây Hồ'],
  },
  {
    city: 'Đà Nẵng',
    districts: ['Hải Châu', 'Sơn Trà', 'Thanh Khê', 'Ngũ Hành Sơn'],
  },
];

export function formatAreaLabel(
  city: string | null,
  district: string | null,
): string {
  if (district && city) return `${district}, ${city}`;
  if (district) return district;
  if (city) return city;
  return 'Tất cả khu vực';
}

function buildFullAddress(dest: MapDestination): string {
  return [dest.addressLine, dest.district, dest.city]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(', ');
}

function parseCoord(value?: number | string | null): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

export async function openInAppleMaps(dest: MapDestination): Promise<void> {
  const lat = parseCoord(dest.latitude);
  const lng = parseCoord(dest.longitude);
  const fullAddress = buildFullAddress(dest);
  const encodedQuery = encodeURIComponent(fullAddress || dest.label);
  const encodedLabel = encodeURIComponent(dest.label);

  const url =
    lat !== null && lng !== null
      ? `maps://?q=${encodedLabel}&ll=${lat},${lng}&daddr=${lat},${lng}`
      : `maps://?q=${encodedQuery}`;

  const fallbackWeb = `https://maps.apple.com/?q=${encodedQuery}`;
  try {
    const canOpen = await Linking.canOpenURL(url);
    await Linking.openURL(canOpen ? url : fallbackWeb);
  } catch {
    await Linking.openURL(fallbackWeb);
  }
}

export async function openInGoogleMaps(dest: MapDestination): Promise<void> {
  const lat = parseCoord(dest.latitude);
  const lng = parseCoord(dest.longitude);
  const fullAddress = buildFullAddress(dest);
  const query =
    lat !== null && lng !== null
      ? `${lat},${lng}`
      : encodeURIComponent(fullAddress || dest.label);

  const nativeUrl =
    Platform.OS === 'ios'
      ? `comgooglemaps://?q=${query}&directionsmode=driving`
      : `geo:0,0?q=${encodeURIComponent(fullAddress || dest.label)}`;

  const webUrl = `https://www.google.com/maps/search/?api=1&query=${query}`;

  try {
    const canOpen = await Linking.canOpenURL(nativeUrl);
    await Linking.openURL(canOpen ? nativeUrl : webUrl);
  } catch {
    await Linking.openURL(webUrl);
  }
}

/**
 * Opens a native map picker (iOS ActionSheet / Android Alert) allowing the user
 * to launch directions directly in Apple Maps or Google Maps.
 */
export function promptOpenMaps(dest: MapDestination): void {
  const fullAddress = buildFullAddress(dest);

  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: dest.label,
        message: fullAddress,
        options: ['Mở bằng Apple Maps', 'Mở bằng Google Maps', 'Hủy'],
        cancelButtonIndex: 2,
      },
      (buttonIndex) => {
        if (buttonIndex === 0) {
          void openInAppleMaps(dest);
        } else if (buttonIndex === 1) {
          void openInGoogleMaps(dest);
        }
      },
    );
    return;
  }

  Alert.alert(dest.label, fullAddress, [
    {
      text: 'Google Maps',
      onPress: () => {
        void openInGoogleMaps(dest);
      },
    },
    { text: 'Hủy', style: 'cancel' },
  ]);
}
