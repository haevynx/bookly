import type { BookingStatus } from '@bookly/shared-types';

export const BOOKING_EVENTS = {
  CREATED: 'booking.created',
  CONFIRMED: 'booking.confirmed',
  REJECTED: 'booking.rejected',
  CANCELLED: 'booking.cancelled',
  RESCHEDULED: 'booking.rescheduled',
} as const;

export interface BookingDomainEventPayload {
  bookingId: string;
  bookingCode: string;
  businessId: string;
  branchId: string;
  branchName: string;
  customerId: string;
  customerName: string;
  staffId: string;
  staffDisplayName: string;
  status: BookingStatus;
  startAt: string;
  actorUserId: string;
  actedByShop: boolean;
  reason?: string | null;
}
