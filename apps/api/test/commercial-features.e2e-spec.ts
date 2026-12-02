import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  BookingStatus,
  BusinessCategory,
  NotificationType,
  PaymentStatus,
  VoucherDiscountType,
  WaitlistStatus,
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

describe('Commercial Features Waves 1-3 (E2E & Concurrency on PostgreSQL)', () => {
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

  async function setupShopFixture() {
    const owner = await registerUser('owner-comm@bookly.vn', 'Owner Comm');
    const customer = await registerUser('cust-comm@bookly.vn', 'Customer Comm');

    const biz = (
      await request(app.getHttpServer())
        .post('/api/v1/businesses')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Commercial Barber',
          category: BusinessCategory.BARBER_SHOP,
        })
        .expect(201)
    ).body.data;

    const branchQ1 = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/branches`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Commercial Q1',
          addressLine: '123 Le Loi',
          district: 'Quận 1',
          city: 'TP. Hồ Chí Minh',
          latitude: 10.7731,
          longitude: 106.7009,
          timezone: 'Asia/Ho_Chi_Minh',
          slotIntervalMinutes: 15,
          defaultBufferMinutes: 0,
          autoConfirmBookings: true,
          cancellationDeadlineMinutes: 60,
        })
        .expect(201)
    ).body.data;

    const svc = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/services`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Skin Fade Pro',
          durationMinutes: 30,
          priceAmount: 150_000,
          enableForAllBranches: true,
        })
        .expect(201)
    ).body.data;

    const staff = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          branchId: branchQ1.id,
          displayName: 'Master Tuan',
          title: 'Master Barber',
        })
        .expect(201)
    ).body.data;

    await request(app.getHttpServer())
      .put(`/api/v1/businesses/${biz.id}/staff/${staff.id}/services`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ items: [{ serviceId: svc.id }] })
      .expect(200);

    await request(app.getHttpServer())
      .put(
        `/api/v1/businesses/${biz.id}/branches/${branchQ1.id}/operating-hours`,
      )
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        items: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
          dayOfWeek,
          openTime: '09:00',
          closeTime: '21:00',
          isClosed: false,
        })),
      })
      .expect(200);

    await request(app.getHttpServer())
      .put(`/api/v1/businesses/${biz.id}/staff/${staff.id}/schedules`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        items: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
          dayOfWeek,
          startTime: '09:00',
          endTime: '21:00',
          isWorking: true,
        })),
      })
      .expect(200);

    return { owner, customer, biz, branchQ1, svc, staff };
  }

  it('enforces verified reviews on COMPLETED bookings, updates ratings, and preserves ResponseTransform structure', async () => {
    const { owner, customer, biz, branchQ1, svc, staff } =
      await setupShopFixture();
    const targetDate = getFutureDateString(3);
    const startAt = localDateMinuteToUtc(
      targetDate,
      10 * 60,
      'Asia/Ho_Chi_Minh',
    ).toISOString();

    const booking = (
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customer.accessToken}`)
        .set('Idempotency-Key', randomUUID())
        .send({
          branchId: branchQ1.id,
          serviceIds: [svc.id],
          staffId: staff.id,
          startAt,
        })
        .expect(201)
    ).body.data;

    // Cannot review while still CONFIRMED
    await request(app.getHttpServer())
      .post(`/api/v1/bookings/${booking.id}/review`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ branchRating: 5, staffRating: 5, comment: 'Too early' })
      .expect(400);

    // Complete booking via shop
    await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${booking.id}/complete`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ paymentStatus: PaymentStatus.PAID })
      .expect(200);

    // Submit verified review
    const reviewRes = await request(app.getHttpServer())
      .post(`/api/v1/bookings/${booking.id}/review`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({
        branchRating: 5,
        staffRating: 4,
        comment: 'Fade cực nét!',
      })
      .expect(201);

    expect(reviewRes.body.data.branchRating).toBe(5);
    expect(reviewRes.body.data.staffRating).toBe(4);

    // Duplicate review rejected
    await request(app.getHttpServer())
      .post(`/api/v1/bookings/${booking.id}/review`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ branchRating: 5, staffRating: 5 })
      .expect(409);

    // Owner replies
    const replyRes = await request(app.getHttpServer())
      .patch(
        `/api/v1/businesses/${biz.id}/reviews/${reviewRes.body.data.id}/reply`,
      )
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ reply: 'Cảm ơn anh nhiều!' })
      .expect(200);
    expect(replyRes.body.data.ownerReply).toBe('Cảm ơn anh nhiều!');

    // Public branch reviews endpoint preserves { summary, reviews, pagination } through ResponseTransformInterceptor
    const publicRev = await request(app.getHttpServer())
      .get(`/api/v1/branches/${branchQ1.id}/reviews`)
      .expect(200);

    expect(publicRev.body.data.summary.ratingAvg).toBe(5);
    expect(publicRev.body.data.summary.reviewCount).toBe(1);
    expect(publicRev.body.data.summary.breakdown['5']).toBe(1);
    expect(publicRev.body.data.reviews).toHaveLength(1);
    expect(publicRev.body.data.reviews[0].ownerReply).toBe('Cảm ơn anh nhiều!');
  });

  it('supports idempotent Favorites and Haversine nearest sorting', async () => {
    const { owner, customer, branchQ1 } = await setupShopFixture();

    // Create a second business farther away in District 7
    const farBiz = (
      await request(app.getHttpServer())
        .post('/api/v1/businesses')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Farther Q7 Salon',
          category: BusinessCategory.HAIR_SALON,
        })
        .expect(201)
    ).body.data;

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${farBiz.id}/branches`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        name: 'Farther Q7',
        addressLine: '45 Nguyen Thi Thap',
        district: 'Quận 7',
        city: 'TP. Hồ Chí Minh',
        latitude: 10.7396,
        longitude: 106.7042,
      })
      .expect(201);

    // Favorites add -> list -> delete
    await request(app.getHttpServer())
      .post(`/api/v1/favorites/${branchQ1.id}`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(201);

    const favList = await request(app.getHttpServer())
      .get('/api/v1/favorites')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(200);
    expect(favList.body.data).toHaveLength(1);
    expect(favList.body.data[0].branchId).toBe(branchQ1.id);

    await request(app.getHttpServer())
      .delete(`/api/v1/favorites/${branchQ1.id}`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(204);

    // Haversine nearest from District 1 (10.7731, 106.7009) puts Commercial Barber first
    const nearestRes = await request(app.getHttpServer())
      .get('/api/v1/businesses?lat=10.7731&lng=106.7009&sortBy=nearest')
      .expect(200);

    expect(nearestRes.body.data[0].name).toBe('Commercial Barber');
    expect(nearestRes.body.data[0].nearestDistanceKm).toBe(0);
    expect(nearestRes.body.data[1].name).toBe('Farther Q7 Salon');
    expect(nearestRes.body.data[1].nearestDistanceKm).toBeGreaterThan(3);
  });

  it('prevents voucher over-redemption under 5 concurrent bookings when usageLimit=1', async () => {
    const { owner, biz, branchQ1, svc, staff } = await setupShopFixture();
    const targetDate = getFutureDateString(4);

    const voucher = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/vouchers`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          code: 'ONEONLY',
          title: 'Last voucher 50k off',
          discountType: VoucherDiscountType.FIXED_AMOUNT,
          discountValue: 50_000,
          minOrderAmount: 100_000,
          usageLimit: 1,
          startsAt: new Date(Date.now() - 60_000).toISOString(),
          expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
        })
        .expect(201)
    ).body.data;

    // 5 customers book 5 NON-OVERLAPPING slots simultaneously using the SAME 1-use voucher
    const customers = await Promise.all(
      [1, 2, 3, 4, 5].map((i) =>
        registerUser(`racer-${i}@bookly.vn`, `Racer ${i}`),
      ),
    );

    const responses = await Promise.all(
      customers.map((c, idx) => {
        const startAt = localDateMinuteToUtc(
          targetDate,
          (10 + idx) * 60,
          'Asia/Ho_Chi_Minh',
        ).toISOString();
        return request(app.getHttpServer())
          .post('/api/v1/bookings')
          .set('Authorization', `Bearer ${c.accessToken}`)
          .set('Idempotency-Key', randomUUID())
          .send({
            branchId: branchQ1.id,
            serviceIds: [svc.id],
            staffId: staff.id,
            startAt,
            voucherCode: 'ONEONLY',
          });
      }),
    );

    const succeeded = responses.filter((r) => r.status === 201);
    const failed = responses.filter((r) => r.status === 400 || r.status === 409);

    expect(succeeded).toHaveLength(1);
    expect(failed).toHaveLength(4);
    expect(succeeded[0].body.data.subtotalPriceAmount).toBe(150_000);
    expect(succeeded[0].body.data.discountAmount).toBe(50_000);
    expect(succeeded[0].body.data.totalPriceAmount).toBe(100_000);
    expect(succeeded[0].body.data.voucherCodeSnapshot).toBe('ONEONLY');

    const dbVoucher = await prisma.voucher.findUniqueOrThrow({
      where: { id: voucher.id },
    });
    expect(dbVoucher.usedCount).toBe(1);
  });

  it('handles QR check-in, automatic loyalty stamp accrual, and 5-stamp reward voucher redemption', async () => {
    const { owner, customer, biz, branchQ1, svc, staff } =
      await setupShopFixture();
    const targetDate = getFutureDateString(5);
    const startAt = localDateMinuteToUtc(
      targetDate,
      11 * 60,
      'Asia/Ho_Chi_Minh',
    ).toISOString();

    const booking = (
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customer.accessToken}`)
        .set('Idempotency-Key', randomUUID())
        .send({
          branchId: branchQ1.id,
          serviceIds: [svc.id],
          staffId: staff.id,
          startAt,
        })
        .expect(201)
    ).body.data;

    // QR Check-in transitions CONFIRMED -> IN_PROGRESS and stamps checkedInAt
    const checkInRes = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${biz.id}/bookings/check-in`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ bookingCode: booking.bookingCode })
      .expect(201);

    expect(checkInRes.body.data.status).toBe(BookingStatus.IN_PROGRESS);
    expect(checkInRes.body.data.checkedInAt).toBeTruthy();

    // Complete -> automatically awards +1 loyalty stamp & 15 points
    await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${booking.id}/complete`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ paymentStatus: PaymentStatus.PAID })
      .expect(200);

    const loyalty1 = await request(app.getHttpServer())
      .get('/api/v1/loyalty/my')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(200);

    expect(loyalty1.body.data).toHaveLength(1);
    expect(loyalty1.body.data[0].stampsCount).toBe(1);
    expect(loyalty1.body.data[0].pointsBalance).toBe(15);

    // Top up 4 more stamps so customer reaches 5 stamps and redeems 50k reward voucher
    await prisma.loyaltyAccount.update({
      where: {
        userId_businessId: { userId: customer.userId, businessId: biz.id },
      },
      data: { stampsCount: 5, lifetimeStamps: 5 },
    });

    const redeemRes = await request(app.getHttpServer())
      .post(`/api/v1/loyalty/${biz.id}/redeem`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(201);

    expect(redeemRes.body.data.code).toMatch(/^LOYAL-/);
    expect(redeemRes.body.data.discountValue).toBe(50_000);

    // Second immediate redeem fails with 400 INSUFFICIENT_STAMPS
    await request(app.getHttpServer())
      .post(`/api/v1/loyalty/${biz.id}/redeem`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(400);
  });

  it('auto-notifies Waitlist customer on booking cancellation and serves Stylist Portfolio images publicly', async () => {
    const { owner, customer, biz, branchQ1, svc, staff } =
      await setupShopFixture();
    const waitingCustomer = await registerUser(
      'waiter@bookly.vn',
      'Waiting Guest',
    );
    const targetDate = getFutureDateString(6);
    const startAt = localDateMinuteToUtc(
      targetDate,
      14 * 60,
      'Asia/Ho_Chi_Minh',
    ).toISOString();

    // Add portfolio photo to stylist
    const photo = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${biz.id}/staff/${staff.id}/portfolio`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          url: 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?w=600',
          caption: 'Mid Skin Fade',
        })
        .expect(201)
    ).body.data;

    const publicStaff = await request(app.getHttpServer())
      .get(`/api/v1/branches/${branchQ1.id}/staff`)
      .expect(200);
    expect(publicStaff.body.data[0].portfolioImages).toHaveLength(1);
    expect(publicStaff.body.data[0].portfolioImages[0].id).toBe(photo.id);

    // Customer A books a slot; Customer B joins waitlist for that same day
    const booking = (
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customer.accessToken}`)
        .set('Idempotency-Key', randomUUID())
        .send({
          branchId: branchQ1.id,
          serviceIds: [svc.id],
          staffId: staff.id,
          startAt,
        })
        .expect(201)
    ).body.data;

    const wlRes = await request(app.getHttpServer())
      .post('/api/v1/waitlist')
      .set('Authorization', `Bearer ${waitingCustomer.accessToken}`)
      .send({
        branchId: branchQ1.id,
        serviceIds: [svc.id],
        staffId: staff.id,
        preferredDate: targetDate,
      })
      .expect(201);
    expect(wlRes.body.data.status).toBe(WaitlistStatus.ACTIVE);

    // Customer A cancels -> WaitlistService automatically notifies Customer B!
    await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ reason: 'Bận đột xuất' })
      .expect(200);

    const myWaitlist = await request(app.getHttpServer())
      .get('/api/v1/waitlist/my')
      .set('Authorization', `Bearer ${waitingCustomer.accessToken}`)
      .expect(200);
    expect(myWaitlist.body.data[0].status).toBe(WaitlistStatus.NOTIFIED);

    const notifRes = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${waitingCustomer.accessToken}`)
      .expect(200);
    expect(
      notifRes.body.data.some(
        (n: { type: string }) => n.type === NotificationType.WAITLIST_SLOT_OPENED,
      ),
    ).toBe(true);
  });
});
