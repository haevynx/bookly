import * as Keychain from 'react-native-keychain';
import type { BookingDetailItem } from '../api/types';

const SERVICE_OFFLINE_BOOKINGS = 'com.booklymobile.cache.offline_bookings';
const CACHE_KEY = 'bookly_offline_bookings_v1';
const MAX_CACHED_BOOKINGS = 12;

interface OfflineBookingStore {
  updatedAt: string;
  bookings: BookingDetailItem[];
}

export async function saveOfflineBookings(
  bookings: BookingDetailItem[],
): Promise<void> {
  try {
    const payload: OfflineBookingStore = {
      updatedAt: new Date().toISOString(),
      bookings: bookings.slice(0, MAX_CACHED_BOOKINGS),
    };
    await Keychain.setGenericPassword(CACHE_KEY, JSON.stringify(payload), {
      service: SERVICE_OFFLINE_BOOKINGS,
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  } catch {
    // Non-fatal if keychain is unavailable
  }
}

export async function upsertOfflineBooking(
  booking: BookingDetailItem,
): Promise<void> {
  try {
    const existing = await loadOfflineBookings();
    const list = [
      booking,
      ...(existing?.bookings ?? []).filter((b) => b.id !== booking.id),
    ].slice(0, MAX_CACHED_BOOKINGS);
    await saveOfflineBookings(list);
  } catch {
    // Non-fatal
  }
}

export async function loadOfflineBookings(): Promise<OfflineBookingStore | null> {
  try {
    const res = await Keychain.getGenericPassword({
      service: SERVICE_OFFLINE_BOOKINGS,
    });
    if (!res || !res.password) return null;
    const parsed = JSON.parse(res.password) as OfflineBookingStore;
    if (!parsed || !Array.isArray(parsed.bookings)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function loadOfflineBookingById(
  bookingId: string,
): Promise<{ booking: BookingDetailItem; updatedAt: string } | null> {
  const store = await loadOfflineBookings();
  if (!store) return null;
  const found = store.bookings.find((b) => b.id === bookingId);
  if (!found) return null;
  return { booking: found, updatedAt: store.updatedAt };
}

export async function clearOfflineBookings(): Promise<void> {
  try {
    await Keychain.resetGenericPassword({ service: SERVICE_OFFLINE_BOOKINGS });
  } catch {
    // Non-fatal
  }
}
