import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  BookingStatus,
  BusinessCategory,
  PaymentStatus,
} from '@bookly/shared-types';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/database/prisma.service';
import { localDateMinuteToUtc } from '../src/modules/schedules/utils/timezone.helper';
import { cleanTestDatabase } from './db-cleanup.helper';

function getFutureDateString(daysFromNow: number): string {
  const date = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

describe('Schedules, Availability & Booking Concurrency Core (E2E on PostgreSQL)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL =
      process.env.TEST_DATABASE_URL ??
      'postgresql://bookly:bookly_dev_password@localhost:5433/bookly_test?schema=public';
    process.env.JWT_ACCESS_SECRET =
      'bookly-e2e-test-jwt-access-secret-at-least-32-chars';
    process.env.JWT_ACCESS_EXPIRES_IN_SECONDS = '900';
    process.env.REFRESH_TOKEN_EXPIRES_IN_DAYS = '30';
    process.env.THROTTLE_TTL_MS = '60000';
    process.env.THROTTLE_LIMIT = '1000';
    process.env.SWAGGER_ENABLED = 'false';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await cleanTestDatabase(prisma);
  });

  afterAll(async () => {
    if (prisma) {
      await cleanTestDatabase(prisma);
    }
    if (app) {
      await app.close();
    }
  });

  async function registerUser(email: string, fullName: string) {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email,
        password: 'StrongPassword123',
        fullName,
      })
      .expect(201);

    return {
      userId: res.body.data.user.id as string,
      accessToken: res.body.data.tokens.accessToken as string,
    };
  }

  /**
   * Seeds a complete Barber Shop with 1 branch (Asia/Ho_Chi_Minh),
   * 2 services (Fade 30m + 5m buffer = 150k branch price; Wash 15m = 50k),
   * 2 staff members working 09:00-17:00 with lunch break 12:00-13:00 every day.
   */
  async function setupSalonFixture(options?: {
    autoConfirmBookings?: boolean;
    cancellationDeadlineMinutes?: number;
  }) {
    const owner = await registerUser('owner-book@bookly.vn', 'Shop Owner');

    const biz = (
      await request(app.getHttpServer())
        .post('/api/v1/businesses')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Bookly Barber Lab',
          category: BusinessCategory.BARBER_SHOP,
        })
        .expect(201)
    ).body.data;

    const branch = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/branches`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Lab Q1',
          addressLine: '100 Nguyen Hue',
          district: 'Quận 1',
          city: 'TP. Hồ Chí Minh',
          timezone: 'Asia/Ho_Chi_Minh',
          slotIntervalMinutes: 15,
          defaultBufferMinutes: 0,
          autoConfirmBookings: options?.autoConfirmBookings ?? true,
          cancellationDeadlineMinutes:
            options?.cancellationDeadlineMinutes ?? 120,
        })
        .expect(201)
    ).body.data;

    const svcFade = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/services`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Skin Fade',
          durationMinutes: 30,
          bufferAfterMinutes: 5,
          priceAmount: 120_000,
        })
        .expect(201)
    ).body.data;

    const svcWash = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/services`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Hair Wash',
          durationMinutes: 15,
          priceAmount: 50_000,
        })
        .expect(201)
    ).body.data;

    const svcDisabled = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/services`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'VIP Dye',
          durationMinutes: 60,
          priceAmount: 500_000,
        })
        .expect(201)
    ).body.data;

    // Enable Fade (override 150k) & Wash at branch; disable VIP Dye at branch
    await request(app.getHttpServer())
      .put(`/api/v1/businesses/${biz.id}/branches/${branch.id}/services`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        items: [
          {
            serviceId: svcFade.id,
            isAvailable: true,
            priceOverrideAmount: 150_000,
          },
          { serviceId: svcWash.id, isAvailable: true },
          { serviceId: svcDisabled.id, isAvailable: false },
        ],
      })
      .expect(200);

    const staff1 = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ branchId: branch.id, displayName: 'Barber One' })
        .expect(201)
    ).body.data;

    const staff2 = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ branchId: branch.id, displayName: 'Barber Two' })
        .expect(201)
    ).body.data;

    for (const s of [staff1, staff2]) {
      await request(app.getHttpServer())
        .put(`/api/v1/businesses/${biz.id}/staff/${s.id}/services`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          items: [{ serviceId: svcFade.id }, { serviceId: svcWash.id }],
        })
        .expect(200);
    }

    // Operating hours: 09:00 - 18:00 every day
    await request(app.getHttpServer())
      .put(`/api/v1/businesses/${biz.id}/branches/${branch.id}/operating-hours`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        items: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
          dayOfWeek,
          openTime: '09:00',
          closeTime: '18:00',
          isClosed: false,
        })),
      })
      .expect(200);

    // Staff schedules: 09:00 - 17:00 with lunch break 12:00 - 13:00 every day
    for (const s of [staff1, staff2]) {
      await request(app.getHttpServer())
        .put(`/api/v1/businesses/${biz.id}/staff/${s.id}/schedules`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          items: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
            dayOfWeek,
            startTime: '09:00',
            endTime: '17:00',
            breakStartTime: '12:00',
            breakEndTime: '13:00',
            isWorking: true,
          })),
        })
        .expect(200);
    }

    return { owner, biz, branch, svcFade, svcWash, svcDisabled, staff1, staff2 };
  }

  it('computes availability accurately across breaks, time-offs, buffers, branch_services, and any-staff counts', async () => {
    const { owner, biz, branch, svcFade, svcWash, svcDisabled, staff1 } =
      await setupSalonFixture();
    const targetDate = getFutureDateString(5);

    // Disabled branch_service -> 422 SERVICE_UNAVAILABLE_AT_BRANCH
    const disabledRes = await request(app.getHttpServer())
      .get(
        `/api/v1/branches/${branch.id}/availability?date=${targetDate}&serviceIds=${svcDisabled.id}`,
      )
      .expect(422);
    expect(disabledRes.body.error.code).toBe('SERVICE_UNAVAILABLE_AT_BRANCH');

    // Give staff1 a time-off from 09:00 - 10:30 local time
    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${biz.id}/staff/${staff1.id}/time-offs`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        startAt: localDateMinuteToUtc(
          targetDate,
          9 * 60,
          'Asia/Ho_Chi_Minh',
        ).toISOString(),
        endAt: localDateMinuteToUtc(
          targetDate,
          10 * 60 + 30,
          'Asia/Ho_Chi_Minh',
        ).toISOString(),
        reason: 'Morning errand',
      })
      .expect(201);

    // Query availability for staff1 with combo Fade (30m + 5m buffer) + Wash (15m) = 45m service + 5m buffer = 50m occupied
    const staff1Avail = (
      await request(app.getHttpServer())
        .get(
          `/api/v1/branches/${branch.id}/availability?date=${targetDate}&serviceIds=${svcFade.id},${svcWash.id}&staffId=${staff1.id}`,
        )
        .expect(200)
    ).body.data;

    expect(staff1Avail.totalDurationMinutes).toBe(45);
    expect(staff1Avail.bufferAfterMinutes).toBe(5);
    expect(staff1Avail.totalPriceAmount).toBe(200_000); // 150k branch override + 50k wash

    const localTimes: string[] = staff1Avail.slots.map(
      (s: { localStartTime: string }) => s.localStartTime,
    );
    // 09:00..10:15 blocked by time-off; 10:30 is first available
    expect(localTimes[0]).toBe('10:30');
    // 11:15 needs 50m -> 12:05 (overlaps lunch break 12:00-13:00!) -> must NOT appear
    expect(localTimes).not.toContain('11:15');
    expect(localTimes).not.toContain('12:00');
    expect(localTimes).toContain('11:00'); // 11:00 + 50m = 11:50 <= 12:00
    expect(localTimes).toContain('13:00');

    // Any-staff query at 09:00 has availableStaffCount = 1 (only staff2), at 10:30 has 2!
    const anyStaffAvail = (
      await request(app.getHttpServer())
        .get(
          `/api/v1/branches/${branch.id}/availability?date=${targetDate}&serviceIds=${svcFade.id}`,
        )
        .expect(200)
    ).body.data;

    const slot0900 = anyStaffAvail.slots.find(
      (s: { localStartTime: string }) => s.localStartTime === '09:00',
    );
    const slot1030 = anyStaffAvail.slots.find(
      (s: { localStartTime: string }) => s.localStartTime === '10:30',
    );
    expect(slot0900.availableStaffCount).toBe(1);
    expect(slot1030.availableStaffCount).toBe(2);
  });

  it('CONCURRENCY #1: prevents double booking when 8 customers book the exact same staff & slot simultaneously', async () => {
    const { branch, svcFade, staff1 } = await setupSalonFixture();
    const targetDate = getFutureDateString(5);
    const startAt = localDateMinuteToUtc(
      targetDate,
      10 * 60,
      'Asia/Ho_Chi_Minh',
    ).toISOString();

    const customers = await Promise.all(
      Array.from({ length: 8 }, (_, idx) =>
        registerUser(`race-c${idx}@bookly.vn`, `Race Customer ${idx}`),
      ),
    );

    // Fire all 8 POST /api/v1/bookings requests concurrently!
    const responses = await Promise.all(
      customers.map((customer) =>
        request(app.getHttpServer())
          .post('/api/v1/bookings')
          .set('Authorization', `Bearer ${customer.accessToken}`)
          .set('Idempotency-Key', randomUUID())
          .send({
            branchId: branch.id,
            serviceIds: [svcFade.id],
            staffId: staff1.id,
            startAt,
          }),
      ),
    );

    const createdResponses = responses.filter((r) => r.status === 201);
    const conflictResponses = responses.filter((r) => r.status === 409);

    expect(createdResponses).toHaveLength(1);
    expect(conflictResponses).toHaveLength(7);
    for (const conflict of conflictResponses) {
      expect(conflict.body.error.code).toBe('BOOKING_SLOT_UNAVAILABLE');
    }

    // Confirm DB contains strictly 1 booking row
    const dbCount = await prisma.booking.count({
      where: { staffId: staff1.id, deletedAt: null },
    });
    expect(dbCount).toBe(1);
  });

  it('CONCURRENCY #2: assigns exactly 2 distinct staff and rejects 3 when 5 customers book "Any Staff" simultaneously', async () => {
    const { branch, svcFade } = await setupSalonFixture();
    const targetDate = getFutureDateString(5);
    const startAt = localDateMinuteToUtc(
      targetDate,
      11 * 60,
      'Asia/Ho_Chi_Minh',
    ).toISOString();

    const customers = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        registerUser(`any-c${idx}@bookly.vn`, `Any Customer ${idx}`),
      ),
    );

    const responses = await Promise.all(
      customers.map((customer) =>
        request(app.getHttpServer())
          .post('/api/v1/bookings')
          .set('Authorization', `Bearer ${customer.accessToken}`)
          .send({
            branchId: branch.id,
            serviceIds: [svcFade.id],
            staffId: null,
            startAt,
          }),
      ),
    );

    const created = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(created).toHaveLength(2);
    expect(conflicts).toHaveLength(3);

    const assignedStaffIds = new Set(created.map((r) => r.body.data.staff.id));
    expect(assignedStaffIds.size).toBe(2);
    for (const r of created) {
      expect(r.body.data.isAnyStaffRequested).toBe(true);
    }
  });

  it('CONCURRENCY #3 (Layer 3 DB Proof): PostgreSQL Exclusion Constraint rejects overlapping inserts even when bypassing application locks', async () => {
    const { biz, branch, svcFade, staff1 } = await setupSalonFixture();
    const customer = await registerUser('excl@bookly.vn', 'Excl Customer');
    const targetDate = getFutureDateString(5);

    const t1000 = localDateMinuteToUtc(targetDate, 10 * 60, 'Asia/Ho_Chi_Minh');
    const t1030 = localDateMinuteToUtc(
      targetDate,
      10 * 60 + 30,
      'Asia/Ho_Chi_Minh',
    );
    const t1035 = localDateMinuteToUtc(
      targetDate,
      10 * 60 + 35,
      'Asia/Ho_Chi_Minh',
    );
    const t1020 = localDateMinuteToUtc(
      targetDate,
      10 * 60 + 20,
      'Asia/Ho_Chi_Minh',
    );
    const t1050 = localDateMinuteToUtc(
      targetDate,
      10 * 60 + 50,
      'Asia/Ho_Chi_Minh',
    );
    const t1105 = localDateMinuteToUtc(
      targetDate,
      11 * 60 + 5,
      'Asia/Ho_Chi_Minh',
    );

    // Booking 1 via API: [10:00, 10:30) with 5m buffer -> occupied [10:00, 10:35)
    await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({
        branchId: branch.id,
        serviceIds: [svcFade.id],
        staffId: staff1.id,
        startAt: t1000.toISOString(),
      })
      .expect(201);

    // Direct overlapping DB insert [10:20, 10:50) MUST be rejected by PostgreSQL Exclusion Constraint!
    await expect(
      prisma.booking.create({
        data: {
          bookingCode: 'BK-RAW-OVERLAP',
          businessId: biz.id,
          branchId: branch.id,
          customerId: customer.userId,
          staffId: staff1.id,
          status: BookingStatus.CONFIRMED,
          startAt: t1020,
          endAt: t1050,
          occupiedEndAt: t1050,
          totalDurationMinutes: 30,
          bufferAfterMinutes: 0,
          totalPriceAmount: 150_000,
        },
      }),
    ).rejects.toThrow(/bookings_no_overlapping_staff_slot/);

    // Direct adjacent half-open DB insert [10:35, 11:05) MUST succeed (half-open '[)' does not overlap!)
    const adjacent = await prisma.booking.create({
      data: {
        bookingCode: 'BK-RAW-ADJACENT',
        businessId: biz.id,
        branchId: branch.id,
        customerId: customer.userId,
        staffId: staff1.id,
        status: BookingStatus.CONFIRMED,
        startAt: t1035,
        endAt: t1105,
        occupiedEndAt: t1105,
        totalDurationMinutes: 30,
        bufferAfterMinutes: 0,
        totalPriceAmount: 150_000,
      },
    });
    expect(adjacent.id).toBeTruthy();
    expect(t1030.getTime()).toBeLessThan(t1035.getTime());
  });

  it('handles Idempotency-Key retries safely without creating duplicate bookings', async () => {
    const { branch, svcFade, staff1 } = await setupSalonFixture();
    const customer = await registerUser('idem@bookly.vn', 'Idem Customer');
    const targetDate = getFutureDateString(5);
    const startAt = localDateMinuteToUtc(
      targetDate,
      14 * 60,
      'Asia/Ho_Chi_Minh',
    ).toISOString();
    const idemKey = randomUUID();

    const [r1, r2, r3] = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customer.accessToken}`)
        .set('Idempotency-Key', idemKey)
        .send({
          branchId: branch.id,
          serviceIds: [svcFade.id],
          staffId: staff1.id,
          startAt,
        }),
      request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customer.accessToken}`)
        .set('Idempotency-Key', idemKey)
        .send({
          branchId: branch.id,
          serviceIds: [svcFade.id],
          staffId: staff1.id,
          startAt,
        }),
      request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customer.accessToken}`)
        .set('Idempotency-Key', idemKey)
        .send({
          branchId: branch.id,
          serviceIds: [svcFade.id],
          staffId: staff1.id,
          startAt,
        }),
    ]);

    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    expect(r3.status).toBe(201);
    expect(r1.body.data.id).toBe(r2.body.data.id);
    expect(r2.body.data.id).toBe(r3.body.data.id);

    const dbCount = await prisma.booking.count({
      where: { customerId: customer.userId },
    });
    expect(dbCount).toBe(1);
  });

  it('enforces State Machine, price snapshots, slot release on reject/cancel, atomic reschedule rollback, and customer privacy', async () => {
    const { owner, biz, branch, svcFade, staff1 } = await setupSalonFixture({
      autoConfirmBookings: false,
      cancellationDeadlineMinutes: 120,
    });
    const customerA = await registerUser('cust-a@bookly.vn', 'Customer A');
    const customerB = await registerUser('cust-b@bookly.vn', 'Customer B');

    const targetDate = getFutureDateString(5);
    const t0900 = localDateMinuteToUtc(
      targetDate,
      9 * 60,
      'Asia/Ho_Chi_Minh',
    ).toISOString();
    const t1000 = localDateMinuteToUtc(
      targetDate,
      10 * 60,
      'Asia/Ho_Chi_Minh',
    ).toISOString();
    const t1500 = localDateMinuteToUtc(
      targetDate,
      15 * 60,
      'Asia/Ho_Chi_Minh',
    ).toISOString();

    // 1. Create PENDING booking at 09:00 -> Owner rejects -> slot reopens immediately!
    const pendingBooking = (
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customerA.accessToken}`)
        .send({
          branchId: branch.id,
          serviceIds: [svcFade.id],
          staffId: staff1.id,
          startAt: t0900,
        })
        .expect(201)
    ).body.data;
    expect(pendingBooking.status).toBe(BookingStatus.PENDING);

    const rejected = (
      await request(app.getHttpServer())
        .patch(`/api/v1/bookings/${pendingBooking.id}/reject`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ reason: 'Barber has an unexpected meeting' })
        .expect(200)
    ).body.data;
    expect(rejected.status).toBe(BookingStatus.REJECTED);

    // Customer B can now book 09:00 because REJECTED released the Exclusion Constraint slot!
    const bBooking = (
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customerB.accessToken}`)
        .send({
          branchId: branch.id,
          serviceIds: [svcFade.id],
          staffId: staff1.id,
          startAt: t0900,
        })
        .expect(201)
    ).body.data;

    // 2. Customer A books 10:00 -> Owner confirms -> tries rescheduling into occupied 09:00 -> 409 & keeps 10:00!
    const aBooking = (
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customerA.accessToken}`)
        .send({
          branchId: branch.id,
          serviceIds: [svcFade.id],
          staffId: staff1.id,
          startAt: t1000,
        })
        .expect(201)
    ).body.data;

    await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${aBooking.id}/confirm`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);

    // Reschedule into occupied 09:00 -> 409 Conflict
    const conflictResched = await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${aBooking.id}/reschedule`)
      .set('Authorization', `Bearer ${customerA.accessToken}`)
      .send({ startAt: t0900 })
      .expect(409);
    expect(conflictResched.body.error.code).toBe('BOOKING_SLOT_UNAVAILABLE');

    // Verify original booking at 10:00 is still untouched!
    const stillIntact = (
      await request(app.getHttpServer())
        .get(`/api/v1/bookings/${aBooking.id}`)
        .set('Authorization', `Bearer ${customerA.accessToken}`)
        .expect(200)
    ).body.data;
    expect(stillIntact.startAt).toBe(t1000);

    // Reschedule into free 15:00 -> succeeds!
    const rescheduled = (
      await request(app.getHttpServer())
        .patch(`/api/v1/bookings/${aBooking.id}/reschedule`)
        .set('Authorization', `Bearer ${customerA.accessToken}`)
        .send({ startAt: t1500, reason: 'Afternoon is better' })
        .expect(200)
    ).body.data;
    expect(rescheduled.startAt).toBe(t1500);

    // 3. Cross-customer isolation: Customer B cannot view or cancel Customer A's booking
    await request(app.getHttpServer())
      .get(`/api/v1/bookings/${aBooking.id}`)
      .set('Authorization', `Bearer ${customerB.accessToken}`)
      .expect(403);

    // 4. Owner changes service price to 999,000 -> existing booking snapshot MUST stay 150,000!
    await request(app.getHttpServer())
      .patch(
        `/api/v1/businesses/${biz.id}/branches/${branch.id}/services/${svcFade.id}`,
      )
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ priceOverrideAmount: 999_000 })
      .expect(200);

    // Owner completes booking with internalNote & PAID status
    const completed = (
      await request(app.getHttpServer())
        .patch(`/api/v1/bookings/${aBooking.id}/complete`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          paymentStatus: PaymentStatus.PAID,
          internalNote: 'VIP repeat client',
        })
        .expect(200)
    ).body.data;

    expect(completed.status).toBe(BookingStatus.COMPLETED);
    expect(completed.paymentStatus).toBe(PaymentStatus.PAID);
    expect(completed.internalNote).toBe('VIP repeat client');
    expect(completed.totalPriceAmount).toBe(150_000);
    expect(completed.items[0].unitPrice).toBe(150_000);
    expect(completed.statusHistories.length).toBeGreaterThanOrEqual(4);

    // Customer A reading their completed booking MUST NOT see internalNote
    const customerView = (
      await request(app.getHttpServer())
        .get(`/api/v1/bookings/${aBooking.id}`)
        .set('Authorization', `Bearer ${customerA.accessToken}`)
        .expect(200)
    ).body.data;
    expect(customerView.internalNote).toBeUndefined();
    expect(customerView.items[0].unitPrice).toBe(150_000);

    // Terminal state COMPLETED cannot be cancelled
    await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${aBooking.id}/cancel`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ reason: 'Too late' })
      .expect(409);

    // Customer B cancels their booking within deadline -> succeeds!
    const cancelledB = (
      await request(app.getHttpServer())
        .patch(`/api/v1/bookings/${bBooking.id}/cancel`)
        .set('Authorization', `Bearer ${customerB.accessToken}`)
        .send({ reason: 'Changed my mind' })
        .expect(200)
    ).body.data;
    expect(cancelledB.status).toBe(BookingStatus.CANCELLED);
  });
});
