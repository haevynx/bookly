import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  BookingStatus,
  BusinessCategory,
  BusinessMemberRole,
  NotificationType,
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

describe('Notifications & Business Analytics (E2E on PostgreSQL)', () => {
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

  async function setupFixture(options?: { autoConfirmBookings?: boolean }) {
    const owner = await registerUser('owner-p6@bookly.vn', 'Owner Phase 6');
    const staffUser = await registerUser('staff-p6@bookly.vn', 'Barber Linked');
    const customer = await registerUser('customer-p6@bookly.vn', 'Khach Hang');

    const biz = (
      await request(app.getHttpServer())
        .post('/api/v1/businesses')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Phase 6 Barber',
          category: BusinessCategory.BARBER_SHOP,
        })
        .expect(201)
    ).body.data;

    const branch1 = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/branches`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Branch Q1',
          addressLine: '10 Le Loi',
          district: 'Quận 1',
          city: 'TP. Hồ Chí Minh',
          timezone: 'Asia/Ho_Chi_Minh',
          slotIntervalMinutes: 15,
          defaultBufferMinutes: 0,
          autoConfirmBookings: options?.autoConfirmBookings ?? false,
          cancellationDeadlineMinutes: 60,
        })
        .expect(201)
    ).body.data;

    const branch2 = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/branches`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Branch Q7',
          addressLine: '20 Nguyen Van Linh',
          district: 'Quận 7',
          city: 'TP. Hồ Chí Minh',
          timezone: 'Asia/Ho_Chi_Minh',
          slotIntervalMinutes: 15,
          defaultBufferMinutes: 0,
          autoConfirmBookings: true,
          cancellationDeadlineMinutes: 60,
        })
        .expect(201)
    ).body.data;

    // Add staffUser as STAFF member of branch1
    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${biz.id}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        email: 'staff-p6@bookly.vn',
        role: BusinessMemberRole.STAFF,
        branchId: branch1.id,
      })
      .expect(201);

    const svcCut = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/services`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Classic Cut',
          durationMinutes: 30,
          priceAmount: 150_000,
        })
        .expect(201)
    ).body.data;

    const svcShave = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/services`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Hot Towel Shave',
          durationMinutes: 30,
          priceAmount: 100_000,
        })
        .expect(201)
    ).body.data;

    // Enable both services on branch1 and branch2
    for (const branch of [branch1, branch2]) {
      await request(app.getHttpServer())
        .put(`/api/v1/businesses/${biz.id}/branches/${branch.id}/services`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          items: [
            { serviceId: svcCut.id, isAvailable: true },
            { serviceId: svcShave.id, isAvailable: true },
          ],
        })
        .expect(200);

      await request(app.getHttpServer())
        .put(
          `/api/v1/businesses/${biz.id}/branches/${branch.id}/operating-hours`,
        )
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          items: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
            dayOfWeek,
            isClosed: false,
            openTime: '09:00',
            closeTime: '18:00',
          })),
        })
        .expect(200);
    }

    const staff1 = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          branchId: branch1.id,
          userId: staffUser.userId,
          displayName: 'Barber Minh',
        })
        .expect(201)
    ).body.data;

    const staff2 = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          branchId: branch2.id,
          displayName: 'Barber Huy',
        })
        .expect(201)
    ).body.data;

    for (const staff of [staff1, staff2]) {
      await request(app.getHttpServer())
        .put(`/api/v1/businesses/${biz.id}/staff/${staff.id}/services`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          items: [{ serviceId: svcCut.id }, { serviceId: svcShave.id }],
        })
        .expect(200);

      await request(app.getHttpServer())
        .put(`/api/v1/businesses/${biz.id}/staff/${staff.id}/schedules`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          items: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
            dayOfWeek,
            isWorking: true,
            startTime: '09:00',
            endTime: '18:00',
          })),
        })
        .expect(200);
    }

    return {
      owner,
      staffUser,
      customer,
      biz,
      branch1,
      branch2,
      svcCut,
      svcShave,
      staff1,
      staff2,
    };
  }

  it('dispatches in-app notifications on booking lifecycle events and enforces read-state + isolation', async () => {
    const fx = await setupFixture({ autoConfirmBookings: false });
    const bookingDate = getFutureDateString(3);
    const slot9am = localDateMinuteToUtc(
      bookingDate,
      9 * 60,
      'Asia/Ho_Chi_Minh',
    ).toISOString();
    const slot11am = localDateMinuteToUtc(
      bookingDate,
      11 * 60,
      'Asia/Ho_Chi_Minh',
    ).toISOString();
    const slot14pm = localDateMinuteToUtc(
      bookingDate,
      14 * 60,
      'Asia/Ho_Chi_Minh',
    ).toISOString();

    // 1. Customer creates booking -> triggers BOOKING_CREATED for customer, owner, AND linked staffUser
    const idempKey = randomUUID();
    const created1 = (
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${fx.customer.accessToken}`)
        .set('Idempotency-Key', idempKey)
        .send({
          branchId: fx.branch1.id,
          staffId: fx.staff1.id,
          serviceIds: [fx.svcCut.id],
          startAt: slot9am,
        })
        .expect(201)
    ).body.data;

    // Replay same Idempotency-Key must NOT create duplicate notifications
    await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${fx.customer.accessToken}`)
      .set('Idempotency-Key', idempKey)
      .send({
        branchId: fx.branch1.id,
        staffId: fx.staff1.id,
        serviceIds: [fx.svcCut.id],
        startAt: slot9am,
      })
      .expect(201);

    const customerNotifs1 = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${fx.customer.accessToken}`)
      .expect(200);
    expect(customerNotifs1.body.data).toHaveLength(1);
    expect(customerNotifs1.body.data[0].type).toBe(
      NotificationType.BOOKING_CREATED,
    );
    expect(customerNotifs1.body.meta.unreadCount).toBe(1);

    const ownerNotifs1 = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${fx.owner.accessToken}`)
      .expect(200);
    expect(ownerNotifs1.body.data).toHaveLength(1);
    expect(ownerNotifs1.body.meta.unreadCount).toBe(1);

    const staffNotifs1 = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${fx.staffUser.accessToken}`)
      .expect(200);
    expect(staffNotifs1.body.data).toHaveLength(1);

    // Cross-user isolation: Owner cannot mark Customer's notification as read
    const customerNotifId = customerNotifs1.body.data[0].id as string;
    await request(app.getHttpServer())
      .patch(`/api/v1/notifications/${customerNotifId}/read`)
      .set('Authorization', `Bearer ${fx.owner.accessToken}`)
      .expect(404);

    // 2. Owner confirms booking -> Customer receives BOOKING_CONFIRMED
    await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${created1.id}/confirm`)
      .set('Authorization', `Bearer ${fx.owner.accessToken}`)
      .expect(200);

    // 3. Customer reschedules booking -> Owner & Staff receive BOOKING_RESCHEDULED
    await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${created1.id}/reschedule`)
      .set('Authorization', `Bearer ${fx.customer.accessToken}`)
      .send({ startAt: slot11am })
      .expect(200);

    // 4. Customer cancels booking -> Owner & Staff receive BOOKING_CANCELLED
    await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${created1.id}/cancel`)
      .set('Authorization', `Bearer ${fx.customer.accessToken}`)
      .send({ reason: 'Bận đột xuất' })
      .expect(200);

    // 5. Second booking rejected by owner -> Customer receives BOOKING_CREATED + BOOKING_REJECTED
    const created2 = (
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${fx.customer.accessToken}`)
        .send({
          branchId: fx.branch1.id,
          staffId: fx.staff1.id,
          serviceIds: [fx.svcShave.id],
          startAt: slot14pm,
        })
        .expect(201)
    ).body.data;

    await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${created2.id}/reject`)
      .set('Authorization', `Bearer ${fx.owner.accessToken}`)
      .send({ reason: 'Thợ nghỉ đột xuất' })
      .expect(200);

    // Verify customer notifications: CREATED (1) + CONFIRMED (1) + CREATED (2) + REJECTED (2) = 4
    const customerNotifsAll = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${fx.customer.accessToken}`)
      .expect(200);
    expect(customerNotifsAll.body.data).toHaveLength(4);
    expect(customerNotifsAll.body.meta.unreadCount).toBe(4);
    expect(
      customerNotifsAll.body.data.map((n: { type: string }) => n.type),
    ).toEqual([
      NotificationType.BOOKING_REJECTED,
      NotificationType.BOOKING_CREATED,
      NotificationType.BOOKING_CONFIRMED,
      NotificationType.BOOKING_CREATED,
    ]);

    // Verify owner notifications: CREATED(1) + RESCHEDULED(1) + CANCELLED(1) + CREATED(2) = 4
    const ownerNotifsAll = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${fx.owner.accessToken}`)
      .expect(200);
    expect(ownerNotifsAll.body.data).toHaveLength(4);
    expect(ownerNotifsAll.body.meta.unreadCount).toBe(4);

    // Mark 1 notification as read -> unreadCount drops to 3
    await request(app.getHttpServer())
      .patch(`/api/v1/notifications/${customerNotifId}/read`)
      .set('Authorization', `Bearer ${fx.customer.accessToken}`)
      .expect(200);

    const unreadFiltered = await request(app.getHttpServer())
      .get('/api/v1/notifications?unreadOnly=true')
      .set('Authorization', `Bearer ${fx.customer.accessToken}`)
      .expect(200);
    expect(unreadFiltered.body.data).toHaveLength(3);
    expect(unreadFiltered.body.meta.unreadCount).toBe(3);

    // Mark all as read -> unreadCount becomes 0
    const markAllRes = await request(app.getHttpServer())
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${fx.customer.accessToken}`)
      .expect(200);
    expect(markAllRes.body.data.updatedCount).toBe(3);

    const afterReadAll = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${fx.customer.accessToken}`)
      .expect(200);
    expect(afterReadAll.body.meta.unreadCount).toBe(0);
  });

  it('computes accurate business analytics overview, branch filter, and OWNER-only RBAC', async () => {
    const fx = await setupFixture({ autoConfirmBookings: true });
    const otherOwner = await registerUser('other-owner@bookly.vn', 'Other Owner');
    const bookingDate = getFutureDateString(4);

    // Create 3 bookings on Branch 1 and 1 booking on Branch 2
    // Booking A (Branch 1, staff1): Cut + Shave = 250k -> COMPLETED & PAID
    const bA = (
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${fx.customer.accessToken}`)
        .send({
          branchId: fx.branch1.id,
          staffId: fx.staff1.id,
          serviceIds: [fx.svcCut.id, fx.svcShave.id],
          startAt: localDateMinuteToUtc(
            bookingDate,
            9 * 60,
            'Asia/Ho_Chi_Minh',
          ).toISOString(),
        })
        .expect(201)
    ).body.data;

    // Complete Booking A directly via API (CONFIRMED -> COMPLETED)
    await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${bA.id}/complete`)
      .set('Authorization', `Bearer ${fx.owner.accessToken}`)
      .send({ paymentStatus: PaymentStatus.PAID })
      .expect(200);

    // Booking B (Branch 1, staff1): Cut = 150k -> CONFIRMED (projected)
    await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${fx.customer.accessToken}`)
      .send({
        branchId: fx.branch1.id,
        staffId: fx.staff1.id,
        serviceIds: [fx.svcCut.id],
        startAt: localDateMinuteToUtc(
          bookingDate,
          11 * 60,
          'Asia/Ho_Chi_Minh',
        ).toISOString(),
      })
      .expect(201);

    // Booking C (Branch 1, staff1): Shave = 100k -> CANCELLED
    const bC = (
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${fx.customer.accessToken}`)
        .send({
          branchId: fx.branch1.id,
          staffId: fx.staff1.id,
          serviceIds: [fx.svcShave.id],
          startAt: localDateMinuteToUtc(
            bookingDate,
            13 * 60,
            'Asia/Ho_Chi_Minh',
          ).toISOString(),
        })
        .expect(201)
    ).body.data;

    await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${bC.id}/cancel`)
      .set('Authorization', `Bearer ${fx.customer.accessToken}`)
      .send({ reason: 'Đổi kế hoạch' })
      .expect(200);

    // Booking D (Branch 2, staff2): Cut = 150k -> COMPLETED & UNPAID
    const bD = (
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${fx.customer.accessToken}`)
        .send({
          branchId: fx.branch2.id,
          staffId: fx.staff2.id,
          serviceIds: [fx.svcCut.id],
          startAt: localDateMinuteToUtc(
            bookingDate,
            10 * 60,
            'Asia/Ho_Chi_Minh',
          ).toISOString(),
        })
        .expect(201)
    ).body.data;

    await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${bD.id}/complete`)
      .set('Authorization', `Bearer ${fx.owner.accessToken}`)
      .send({})
      .expect(200);

    // RBAC checks: STAFF and unrelated user must get 403
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${fx.biz.id}/analytics/overview`)
      .set('Authorization', `Bearer ${fx.staffUser.accessToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${fx.biz.id}/analytics/overview`)
      .set('Authorization', `Bearer ${otherOwner.accessToken}`)
      .expect(403);

    // Invalid date range -> 400
    await request(app.getHttpServer())
      .get(
        `/api/v1/businesses/${fx.biz.id}/analytics/overview?from=2030-05-10&to=2030-05-01`,
      )
      .set('Authorization', `Bearer ${fx.owner.accessToken}`)
      .expect(400);

    // Full business overview (both branches)
    const fullRes = await request(app.getHttpServer())
      .get(
        `/api/v1/businesses/${fx.biz.id}/analytics/overview?from=${bookingDate}&to=${bookingDate}`,
      )
      .set('Authorization', `Bearer ${fx.owner.accessToken}`)
      .expect(200);

    const overview = fullRes.body.data;
    expect(overview.summary.totalBookings).toBe(4);
    expect(overview.summary.byStatus[BookingStatus.COMPLETED]).toBe(2);
    expect(overview.summary.byStatus[BookingStatus.CONFIRMED]).toBe(1);
    expect(overview.summary.byStatus[BookingStatus.CANCELLED]).toBe(1);
    expect(overview.summary.cancellationRate).toBe(25);
    expect(overview.summary.noShowRate).toBe(0);
    expect(overview.summary.completedRevenueAmount).toBe(400_000); // 250k + 150k
    expect(overview.summary.projectedRevenueAmount).toBe(150_000); // Booking B
    expect(overview.summary.paidRevenueAmount).toBe(250_000); // Only Booking A is PAID

    // Top services (only CONFIRMED/IN_PROGRESS/COMPLETED): Classic Cut appears 3x (450k), Shave 1x (100k)
    expect(overview.topServices[0]).toMatchObject({
      serviceId: fx.svcCut.id,
      serviceName: 'Classic Cut',
      bookingCount: 3,
      revenueAmount: 450_000,
    });
    expect(overview.topServices[1]).toMatchObject({
      serviceId: fx.svcShave.id,
      serviceName: 'Hot Towel Shave',
      bookingCount: 1,
      revenueAmount: 100_000,
    });

    // Staff performance sorted by completedRevenueAmount desc: staff1 (250k) > staff2 (150k)
    expect(overview.staffPerformance).toHaveLength(2);
    expect(overview.staffPerformance[0]).toMatchObject({
      staffId: fx.staff1.id,
      totalBookings: 3,
      completedBookings: 1,
      cancelledBookings: 1,
      completedRevenueAmount: 250_000,
    });
    expect(overview.staffPerformance[1]).toMatchObject({
      staffId: fx.staff2.id,
      totalBookings: 1,
      completedBookings: 1,
      completedRevenueAmount: 150_000,
    });

    // Branch-scoped filter (Branch 1 only)
    const branch1Res = await request(app.getHttpServer())
      .get(
        `/api/v1/businesses/${fx.biz.id}/analytics/overview?branchId=${fx.branch1.id}&from=${bookingDate}&to=${bookingDate}`,
      )
      .set('Authorization', `Bearer ${fx.owner.accessToken}`)
      .expect(200);

    expect(branch1Res.body.data.branchId).toBe(fx.branch1.id);
    expect(branch1Res.body.data.summary.totalBookings).toBe(3);
    expect(branch1Res.body.data.summary.completedRevenueAmount).toBe(250_000);
    expect(branch1Res.body.data.staffPerformance).toHaveLength(1);
    expect(branch1Res.body.data.staffPerformance[0].staffId).toBe(fx.staff1.id);
  });
});
