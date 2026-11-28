import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { BookingStatus } from '@bookly/shared-types';

export const BLOCKING_BOOKING_STATUSES: readonly BookingStatus[] = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
  BookingStatus.IN_PROGRESS,
];

const ALLOWED_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  [BookingStatus.PENDING]: [
    BookingStatus.CONFIRMED,
    BookingStatus.REJECTED,
    BookingStatus.CANCELLED,
  ],
  [BookingStatus.CONFIRMED]: [
    BookingStatus.IN_PROGRESS,
    BookingStatus.COMPLETED,
    BookingStatus.CANCELLED,
    BookingStatus.NO_SHOW,
  ],
  [BookingStatus.IN_PROGRESS]: [BookingStatus.COMPLETED],
  [BookingStatus.COMPLETED]: [],
  [BookingStatus.CANCELLED]: [],
  [BookingStatus.REJECTED]: [],
  [BookingStatus.NO_SHOW]: [],
};

export function assertValidBookingTransition(
  fromStatus: BookingStatus,
  toStatus: BookingStatus,
): void {
  const allowed = ALLOWED_TRANSITIONS[fromStatus] ?? [];
  if (!allowed.includes(toStatus)) {
    throw new ConflictException({
      code: 'INVALID_BOOKING_TRANSITION',
      message: `Cannot transition booking from ${fromStatus} to ${toStatus}`,
    });
  }
}

export function assertCustomerCancellationAllowed(params: {
  status: BookingStatus;
  startAt: Date;
  cancellationDeadlineMinutes: number;
  now?: Date;
}): void {
  assertValidBookingTransition(params.status, BookingStatus.CANCELLED);

  // PENDING bookings can be cancelled freely by the customer before confirmation
  if (params.status === BookingStatus.PENDING) {
    return;
  }

  const now = params.now ?? new Date();
  const deadlineMs =
    params.startAt.getTime() - params.cancellationDeadlineMinutes * 60_000;

  if (now.getTime() > deadlineMs) {
    throw new UnprocessableEntityException({
      code: 'CANCELLATION_DEADLINE_PASSED',
      message: `Bookings can only be cancelled at least ${params.cancellationDeadlineMinutes} minutes before start time`,
    });
  }
}

export function assertStartServiceAllowed(params: {
  status: BookingStatus;
  startAt: Date;
  now?: Date;
}): void {
  assertValidBookingTransition(params.status, BookingStatus.IN_PROGRESS);

  const now = params.now ?? new Date();
  const earliestStartMs = params.startAt.getTime() - 30 * 60_000;
  if (now.getTime() < earliestStartMs) {
    throw new UnprocessableEntityException({
      code: 'START_TOO_EARLY',
      message:
        'Service can only be marked IN_PROGRESS within 30 minutes of start time',
    });
  }
}

export function assertNoShowAllowed(params: {
  status: BookingStatus;
  startAt: Date;
  now?: Date;
}): void {
  assertValidBookingTransition(params.status, BookingStatus.NO_SHOW);

  const now = params.now ?? new Date();
  if (now.getTime() < params.startAt.getTime()) {
    throw new UnprocessableEntityException({
      code: 'NO_SHOW_TOO_EARLY',
      message: 'Cannot mark NO_SHOW before the scheduled appointment start time',
    });
  }
}
