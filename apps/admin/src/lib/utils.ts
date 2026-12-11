import { BookingStatus } from '@bookly/shared-types';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formats integer VND cleanly with dot thousands separators regardless of browser locale.
 * Examples: 0 -> "0 ₫", 150000 -> "150.000 ₫", -50000 -> "-50.000 ₫"
 */
export function formatVnd(amount: number | string | null | undefined): string {
  const numeric =
    typeof amount === 'string'
      ? Number(amount.replace(/[^\d.-]/g, ''))
      : Number(amount ?? 0);
  const safe = Number.isFinite(numeric) ? Math.round(numeric) : 0;
  const sign = safe < 0 ? '-' : '';
  const digits = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${digits} ₫`;
}

/**
 * Compact VND formatting for chart axes (e.g. "1,5 tr", "250k").
 */
export function formatVndCompact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (Math.abs(safe) >= 1_000_000) {
    return `${(safe / 1_000_000).toFixed(1).replace('.', ',')} tr`;
  }
  if (Math.abs(safe) >= 1_000) {
    return `${Math.round(safe / 1_000)}k`;
  }
  return `${Math.round(safe)} ₫`;
}

/**
 * Formats a raw digit string for display in VND inputs: "590000" -> "590.000".
 */
export function formatVndDigits(raw: string | number | null | undefined): string {
  if (raw == null) return '';
  const digits = String(raw).replace(/\D/g, '');
  if (!digits) return '';
  const normalized = digits.replace(/^0+(?=\d)/, '');
  return normalized.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Parses formatted VND input back to a plain digit string: "590.000" -> "590000".
 */
export function parseVndDigits(formatted: string): string {
  const digits = formatted.replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/^0+(?=\d)/, '');
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 1) return name.slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function getBookingStatusVisual(status: BookingStatus): {
  label: string;
  variant: 'warn' | 'info' | 'brand' | 'success' | 'danger' | 'muted';
  dotClass: string;
  cardBorderClass: string;
} {
  switch (status) {
    case BookingStatus.PENDING:
      return {
        label: 'Chờ duyệt',
        variant: 'warn',
        dotClass: 'bg-amber-500',
        cardBorderClass: 'border-l-amber-500',
      };
    case BookingStatus.CONFIRMED:
      return {
        label: 'Đã xác nhận',
        variant: 'info',
        dotClass: 'bg-blue-600',
        cardBorderClass: 'border-l-blue-600',
      };
    case BookingStatus.IN_PROGRESS:
      return {
        label: 'Đang phục vụ',
        variant: 'brand',
        dotClass: 'bg-amber-700',
        cardBorderClass: 'border-l-amber-700',
      };
    case BookingStatus.COMPLETED:
      return {
        label: 'Hoàn thành',
        variant: 'success',
        dotClass: 'bg-emerald-600',
        cardBorderClass: 'border-l-emerald-600',
      };
    case BookingStatus.CANCELLED:
      return {
        label: 'Đã hủy',
        variant: 'danger',
        dotClass: 'bg-rose-600',
        cardBorderClass: 'border-l-rose-600',
      };
    case BookingStatus.REJECTED:
      return {
        label: 'Từ chối',
        variant: 'danger',
        dotClass: 'bg-rose-700',
        cardBorderClass: 'border-l-rose-700',
      };
    case BookingStatus.NO_SHOW:
    default:
      return {
        label: 'No-show',
        variant: 'muted',
        dotClass: 'bg-stone-500',
        cardBorderClass: 'border-l-stone-400',
      };
  }
}
