import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  BusinessCategory,
  BusinessMemberRole,
  WaitlistStatus,
} from '@bookly/shared-types';
import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import { join } from 'node:path';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/database/prisma.service';
import { cleanTestDatabase } from './db-cleanup.helper';

function getFutureDateString(daysFromNow: number): string {
  const date = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Minimal valid 1x1 PNG with PNG magic bytes (89 50 4E 47 0D 0A 1A 0A)
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52,
]);

// Minimal ISO Base Media MP4 header with 'ftypisom' box
const VALID_MP4_BUFFER = Buffer.from([
  0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0x00,
  0x00, 0x02, 0x00, 0x69, 0x73, 0x6f, 0x6d, 0x6d, 0x70, 0x34, 0x31,
]);

describe('Admin Commercial Ops, Media Upload & Tenant Isolation (E2E)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const uploadedFilesToCleanup: string[] = [];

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
    process.env.STORAGE_PROVIDER = 'local';
    process.env.MAIL_PROVIDER = 'console';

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
    for (const relPath of uploadedFilesToCleanup) {
      await unlink(join(process.cwd(), relPath.replace(/^\/+/, ''))).catch(
        () => undefined,
      );
    }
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

  async function setupTwoTenantsFixture() {
    const ownerA = await registerUser('owner-a@bookly.vn', 'Owner Shop A');
    const staffA = await registerUser('staff-a@bookly.vn', 'Staff Shop A');
    const ownerB = await registerUser('owner-b@bookly.vn', 'Owner Shop B');
    const customer = await registerUser('cust-ops@bookly.vn', 'Customer Ops');

    const bizA = (
      await request(app.getHttpServer())
        .post('/api/v1/businesses')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Shop A Barber',
          category: BusinessCategory.BARBER_SHOP,
        })
        .expect(201)
    ).body.data;

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${bizA.id}/members`)
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .send({
        email: 'staff-a@bookly.vn',
        role: BusinessMemberRole.STAFF,
      })
      .expect(201);

    const branchA = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${bizA.id}/branches`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Shop A Q1',
          addressLine: '10 Dong Khoi',
          district: 'Quận 1',
          city: 'TP. Hồ Chí Minh',
          latitude: 10.7769,
          longitude: 106.7009,
          timezone: 'Asia/Ho_Chi_Minh',
          slotIntervalMinutes: 15,
          defaultBufferMinutes: 0,
          autoConfirmBookings: true,
          cancellationDeadlineMinutes: 60,
        })
        .expect(201)
    ).body.data;

    const serviceA = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${bizA.id}/services`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Classic Cut',
          durationMinutes: 30,
          priceAmount: 180_000,
          enableForAllBranches: true,
        })
        .expect(201)
    ).body.data;

    const barberA = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${bizA.id}/staff`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          branchId: branchA.id,
          displayName: 'Barber A',
          title: 'Senior Barber',
        })
        .expect(201)
    ).body.data;

    await request(app.getHttpServer())
      .put(`/api/v1/businesses/${bizA.id}/staff/${barberA.id}/services`)
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .send({ items: [{ serviceId: serviceA.id }] })
      .expect(200);

    await request(app.getHttpServer())
      .put(
        `/api/v1/businesses/${bizA.id}/branches/${branchA.id}/operating-hours`,
      )
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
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
      .put(`/api/v1/businesses/${bizA.id}/staff/${barberA.id}/working-hours`)
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .send({
        items: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
          dayOfWeek,
          startTime: '09:00',
          endTime: '21:00',
          isDayOff: false,
        })),
      })
      .expect(200);

    // Tenant B (separate business to assert cross-tenant 403 isolation)
    await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${ownerB.accessToken}`)
      .send({
        name: 'Shop B Rival',
        category: BusinessCategory.HAIR_SALON,
      })
      .expect(201);

    return { ownerA, staffA, ownerB, customer, bizA, branchA, serviceA, barberA };
  }

  it('validates media magic bytes on POST /api/v1/media/upload (PNG + MP4 pass, spoofed text fails)', async () => {
    const owner = await registerUser('media-owner@bookly.vn', 'Media Owner');

    // Valid PNG upload
    const pngRes = await request(app.getHttpServer())
      .post('/api/v1/media/upload?folder=branding')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .attach('file', VALID_PNG_BUFFER, {
        filename: 'logo.png',
        contentType: 'image/png',
      })
      .expect(201);

    expect(pngRes.body.data.mediaType).toBe('image');
    expect(pngRes.body.data.mimeType).toBe('image/png');
    expect(pngRes.body.data.url).toMatch(/^\/uploads\/branding\/.+\.png$/);
    uploadedFilesToCleanup.push(pngRes.body.data.url as string);

    // Valid MP4 video upload
    const mp4Res = await request(app.getHttpServer())
      .post('/api/v1/media/upload?folder=portfolio')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .attach('file', VALID_MP4_BUFFER, {
        filename: 'reel.mp4',
        contentType: 'video/mp4',
      })
      .expect(201);

    expect(mp4Res.body.data.mediaType).toBe('video');
    expect(mp4Res.body.data.mimeType).toBe('video/mp4');
    expect(mp4Res.body.data.url).toMatch(/^\/uploads\/portfolio\/.+\.mp4$/);
    uploadedFilesToCleanup.push(mp4Res.body.data.url as string);

    // Spoofed executable/text disguised as PNG must be rejected by magic-byte check
    const spoofedRes = await request(app.getHttpServer())
      .post('/api/v1/media/upload?folder=branding')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .attach('file', Buffer.from('<script>alert(1)</script>'), {
        filename: 'evil.png',
        contentType: 'image/png',
      })
      .expect(400);

    expect(spoofedRes.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');
  });

  it('supports internal booking note, CRM directory, Owner-only loyalty adjust, waitlist triage, and enforces cross-tenant 403', async () => {
    const { ownerA, staffA, ownerB, customer, bizA, branchA, serviceA, barberA } =
      await setupTwoTenantsFixture();

    const bookingDate = getFutureDateString(2);

    // 1. Customer books at Shop A
    const bookingRes = await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .set('Idempotency-Key', randomUUID())
      .send({
        branchId: branchA.id,
        staffId: barberA.id,
        date: bookingDate,
        startTime: '10:00',
        serviceIds: [serviceA.id],
      })
      .expect(201);

    const bookingId = bookingRes.body.data.id as string;

    // 2. Internal note: Owner succeeds, Customer & rival Owner B get 403
    const noteRes = await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${bookingId}/internal-note`)
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .send({ internalNote: 'Khách thích cạo sát hai bên, dùng sáp mờ' })
      .expect(200);
    expect(noteRes.body.data.internalNote).toBe(
      'Khách thích cạo sát hai bên, dùng sáp mờ',
    );

    await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${bookingId}/internal-note`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ internalNote: 'Tamper attempt' })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${bookingId}/internal-note`)
      .set('Authorization', `Bearer ${ownerB.accessToken}`)
      .send({ internalNote: 'Cross-tenant tamper' })
      .expect(403);

    // 3. CRM Customers directory & detail + cross-tenant 403
    const crmListRes = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${bizA.id}/customers`)
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .expect(200);
    expect(crmListRes.body.data.length).toBeGreaterThanOrEqual(1);
    expect(crmListRes.body.data[0].customerId).toBe(customer.userId);

    const crmDetailRes = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${bizA.id}/customers/${customer.userId}`)
      .set('Authorization', `Bearer ${staffA.accessToken}`)
      .expect(200);
    expect(crmDetailRes.body.data.customer.id).toBe(customer.userId);

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${bizA.id}/customers`)
      .set('Authorization', `Bearer ${ownerB.accessToken}`)
      .expect(403);

    // 4. Loyalty manual adjust: Staff gets 403 (Owner-only), Owner succeeds
    await request(app.getHttpServer())
      .post(
        `/api/v1/businesses/${bizA.id}/customers/${customer.userId}/loyalty-adjust`,
      )
      .set('Authorization', `Bearer ${staffA.accessToken}`)
      .send({ stampsDelta: 2, reason: 'Staff should not adjust stamps' })
      .expect(403);

    const loyaltyRes = await request(app.getHttpServer())
      .post(
        `/api/v1/businesses/${bizA.id}/customers/${customer.userId}/loyalty-adjust`,
      )
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .send({ stampsDelta: 2, reason: 'Tặng tem tri ân khách hàng' })
      .expect(201);
    expect(loyaltyRes.body.data.stampsBalance).toBe(2);

    // 5. Waitlist join -> business list -> status update + cross-tenant 403
    const waitlistJoinRes = await request(app.getHttpServer())
      .post('/api/v1/waitlist')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({
        branchId: branchA.id,
        serviceId: serviceA.id,
        staffId: barberA.id,
        preferredDate: bookingDate,
        preferredTimeFrom: '14:00',
        preferredTimeTo: '17:00',
      })
      .expect(201);
    const entryId = waitlistJoinRes.body.data.id as string;

    const bizWaitlistRes = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${bizA.id}/waitlist`)
      .set('Authorization', `Bearer ${staffA.accessToken}`)
      .expect(200);
    expect(bizWaitlistRes.body.data).toHaveLength(1);

    const updatedWaitlistRes = await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${bizA.id}/waitlist/${entryId}/status`)
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .send({ status: WaitlistStatus.BOOKED })
      .expect(200);
    expect(updatedWaitlistRes.body.data.status).toBe(WaitlistStatus.BOOKED);

    await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${bizA.id}/waitlist/${entryId}/status`)
      .set('Authorization', `Bearer ${ownerB.accessToken}`)
      .send({ status: WaitlistStatus.CANCELLED })
      .expect(403);
  });
});
