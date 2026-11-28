import { BookingStatus } from '@bookly/shared-types';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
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
