import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { BookingStatus } from '@bookly/shared-types';
import {
  assertCustomerCancellationAllowed,
  assertNoShowAllowed,
  assertStartServiceAllowed,
  assertValidBookingTransition,
} from './booking-state-machine.helper';

describe('booking-state-machine.helper', () => {
  it('allows valid forward transitions and blocks terminal/backward transitions', () => {
    expect(() =>
      assertValidBookingTransition(
        BookingStatus.PENDING,
        BookingStatus.CONFIRMED,
      ),
    ).not.toThrow();
    expect(() =>
      assertValidBookingTransition(
        BookingStatus.CONFIRMED,
        BookingStatus.IN_PROGRESS,
      ),
    ).not.toThrow();
    expect(() =>
      assertValidBookingTransition(
        BookingStatus.CONFIRMED,
        BookingStatus.COMPLETED,
      ),
    ).not.toThrow();
    expect(() =>
      assertValidBookingTransition(
        BookingStatus.IN_PROGRESS,
        BookingStatus.COMPLETED,
      ),
    ).not.toThrow();

    expect(() =>
      assertValidBookingTransition(
        BookingStatus.COMPLETED,
        BookingStatus.CANCELLED,
      ),
    ).toThrow(ConflictException);
    expect(() =>
      assertValidBookingTransition(
        BookingStatus.CANCELLED,
        BookingStatus.CONFIRMED,
      ),
    ).toThrow(ConflictException);
    expect(() =>
      assertValidBookingTransition(
        BookingStatus.PENDING,
        BookingStatus.COMPLETED,
      ),
    ).toThrow(ConflictException);
  });

  it('enforces customer cancellation deadline for CONFIRMED but allows free cancel for PENDING', () => {
    const startAt = new Date('2026-12-05T10:00:00.000Z');

    // 130 minutes before start (> 120m deadline) -> OK
    expect(() =>
      assertCustomerCancellationAllowed({
        status: BookingStatus.CONFIRMED,
        startAt,
        cancellationDeadlineMinutes: 120,
        now: new Date('2026-12-05T07:50:00.000Z'),
      }),
    ).not.toThrow();

    // 60 minutes before start (< 120m deadline) -> rejected 422
    expect(() =>
      assertCustomerCancellationAllowed({
        status: BookingStatus.CONFIRMED,
        startAt,
        cancellationDeadlineMinutes: 120,
        now: new Date('2026-12-05T09:00:00.000Z'),
      }),
    ).toThrow(UnprocessableEntityException);

    // PENDING can still cancel 30 minutes before start
    expect(() =>
      assertCustomerCancellationAllowed({
        status: BookingStatus.PENDING,
        startAt,
        cancellationDeadlineMinutes: 120,
        now: new Date('2026-12-05T09:30:00.000Z'),
      }),
    ).not.toThrow();
  });

  it('enforces timing constraints for IN_PROGRESS and NO_SHOW', () => {
    const startAt = new Date('2026-12-05T10:00:00.000Z');

    expect(() =>
      assertStartServiceAllowed({
        status: BookingStatus.CONFIRMED,
        startAt,
        now: new Date('2026-12-05T09:00:00.000Z'), // 60m early -> blocked
      }),
    ).toThrow(UnprocessableEntityException);

    expect(() =>
      assertStartServiceAllowed({
        status: BookingStatus.CONFIRMED,
        startAt,
        now: new Date('2026-12-05T09:45:00.000Z'), // 15m early -> allowed
      }),
    ).not.toThrow();

    expect(() =>
      assertNoShowAllowed({
        status: BookingStatus.CONFIRMED,
        startAt,
        now: new Date('2026-12-05T09:55:00.000Z'), // before start -> blocked
      }),
    ).toThrow(UnprocessableEntityException);

    expect(() =>
      assertNoShowAllowed({
        status: BookingStatus.CONFIRMED,
        startAt,
        now: new Date('2026-12-05T10:05:00.000Z'), // after start -> allowed
      }),
    ).not.toThrow();
  });
});
