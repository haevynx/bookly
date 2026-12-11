import { Linking } from 'react-native';
import { Alert } from '../components/AlertDialog';
import type { BookingDetailItem } from '../api/types';

function toGoogleCalendarTimestamp(iso: string): string {
  return new Date(iso)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Opens a prefilled Calendar event link (Google Calendar / default system handler)
 * so customers can add their confirmed Bookly appointment with one tap without
 * needing extra native calendar permission prompts.
 */
export async function addBookingToCalendar(
  booking: BookingDetailItem,
): Promise<void> {
  const title = `Bookly · ${booking.branch.name}`;
  const location = `${booking.branch.addressLine}, ${booking.branch.district}, ${booking.branch.city}`;
  const servicesList = booking.items.map((i) => i.serviceName).join(', ');
  const details = [
    `Mã đặt lịch: ${booking.bookingCode}`,
    `Chuyên viên: ${booking.staff.displayName}`,
    `Dịch vụ: ${servicesList}`,
    `Tổng tiền: ${booking.totalPriceAmount.toLocaleString('vi-VN')}đ (Thanh toán tại cửa hàng)`,
  ].join('\n');

  const dates = `${toGoogleCalendarTimestamp(booking.startAt)}/${toGoogleCalendarTimestamp(booking.endAt)}`;
  const url =
    `https://calendar.google.com/calendar/render?action=TEMPLATE` +
    `&text=${encodeURIComponent(title)}` +
    `&dates=${encodeURIComponent(dates)}` +
    `&location=${encodeURIComponent(location)}` +
    `&details=${encodeURIComponent(details)}`;

  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(
      'Không thể mở Lịch',
      'Vui lòng kiểm tra trình duyệt hoặc ứng dụng Lịch trên thiết bị.',
    );
  }
}
