import { BookingStatus, BusinessCategory } from '@bookly/shared-types';
import { colors } from '../theme/tokens';

export function formatVnd(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formatted}đ`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} phút`;
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}g ${m}p` : `${h} giờ`;
}

export function formatCategoryLabel(category: BusinessCategory | string): string {
  switch (category) {
    case BusinessCategory.BARBER_SHOP:
      return 'Barber Shop';
    case BusinessCategory.HAIR_SALON:
      return 'Hair Salon';
    case BusinessCategory.BOTH:
      return 'Barber & Hair Salon';
    default:
      return category;
  }
}

export function formatIsoDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${min} • ${dd}/${mm}/${yyyy}`;
}

export function getUpcomingLocalDates(daysCount = 14): Array<{
  dateStr: string;
  weekdayLabel: string;
  dayNumber: string;
  monthLabel: string;
}> {
  const weekdays = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const result = [];
  const today = new Date();

  for (let i = 0; i < daysCount; i += 1) {
    const d = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + i,
    );
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');

    result.push({
      dateStr: `${yyyy}-${mm}-${dd}`,
      weekdayLabel: i === 0 ? 'Hôm nay' : weekdays[d.getDay()],
      dayNumber: dd,
      monthLabel: `Th${d.getMonth() + 1}`,
    });
  }

  return result;
}

export function getBookingStatusMeta(status: BookingStatus | string): {
  label: string;
  color: string;
  backgroundColor: string;
} {
  switch (status) {
    case BookingStatus.PENDING:
      return {
        label: 'Chờ xác nhận',
        color: colors.warning,
        backgroundColor: colors.warningSurface,
      };
    case BookingStatus.CONFIRMED:
      return {
        label: 'Đã xác nhận',
        color: colors.info,
        backgroundColor: colors.infoSurface,
      };
    case BookingStatus.IN_PROGRESS:
      return {
        label: 'Đang phục vụ',
        color: colors.brand,
        backgroundColor: colors.brandSurface,
      };
    case BookingStatus.COMPLETED:
      return {
        label: 'Hoàn thành',
        color: colors.success,
        backgroundColor: colors.successSurface,
      };
    case BookingStatus.CANCELLED:
      return {
        label: 'Đã hủy',
        color: colors.danger,
        backgroundColor: colors.dangerSurface,
      };
    case BookingStatus.REJECTED:
      return {
        label: 'Từ chối',
        color: colors.danger,
        backgroundColor: colors.dangerSurface,
      };
    case BookingStatus.NO_SHOW:
      return {
        label: 'Không đến',
        color: colors.textSecondary,
        backgroundColor: colors.surfaceMuted,
      };
    default:
      return {
        label: status,
        color: colors.textSecondary,
        backgroundColor: colors.surfaceMuted,
      };
  }
}

export function formatWeekdayName(dayOfWeek: number): string {
  const names = [
    'Chủ nhật',
    'Thứ 2',
    'Thứ 3',
    'Thứ 4',
    'Thứ 5',
    'Thứ 6',
    'Thứ 7',
  ];
  return names[dayOfWeek] ?? `Ngày ${dayOfWeek}`;
}

export function minutesToHHMM(totalMinutes: number | null): string {
  if (totalMinutes === null) {
    return '--:--';
  }
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Generates an RFC-4122 UUID v4 string for Idempotency-Key headers
 * without requiring an extra native crypto polyfill on React Native.
 */
export function generateIdempotencyKey(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
