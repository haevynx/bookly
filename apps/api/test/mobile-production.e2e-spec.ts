import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createHash } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/database/prisma.service';
import { cleanTestDatabase } from './db-cleanup.helper';

// Minimal valid 1x1 transparent PNG
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

describe('Mobile Production Pack (OTP Reset, Avatar, Push Tokens & Telemetry E2E)', () => {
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

  it('completes forgot-password OTP flow, locks out after 5 wrong attempts, resets password and revokes old sessions', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'otp-user@bookly.vn',
        password: 'OldPassword123!',
        fullName: 'OTP Customer',
      })
      .expect(201);

    const oldRefreshToken: string = reg.body.data.tokens.refreshToken;
    const userId: string = reg.body.data.user.id;

    // Anti-enumeration: unknown email still returns 200
    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'does-not-exist@bookly.vn' })
      .expect(200);

    // Issue real OTP token
    const forgotRes = await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'otp-user@bookly.vn' })
      .expect(200);
    expect(forgotRes.body.data.expiresInMinutes).toBe(15);

    const tokenRow = await prisma.passwordResetToken.findFirst({
      where: { userId, usedAt: null },
    });
    expect(tokenRow).not.toBeNull();

    // 5 wrong OTP attempts should lock the token
    for (let i = 0; i < 4; i++) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/reset-password')
        .send({
          email: 'otp-user@bookly.vn',
          otp: '000000',
          newPassword: 'NewPassword123!',
        })
        .expect(400);
    }
    const fifth = await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({
        email: 'otp-user@bookly.vn',
        otp: '000000',
        newPassword: 'NewPassword123!',
      })
      .expect(400);
    expect(fifth.body.error.code).toBe('OTP_MAX_ATTEMPTS_EXCEEDED');

    // Re-issue a known OTP hash directly for deterministic verification
    const knownOtp = '654321';
    const knownHash = createHash('sha256')
      .update(`otp:${userId}:${knownOtp}`)
      .digest('hex');
    await prisma.passwordResetToken.create({
      data: {
        userId,
        codeHash: knownHash,
        expiresAt: new Date(Date.now() + 15 * 60_000),
      },
    });

    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({
        email: 'otp-user@bookly.vn',
        otp: knownOtp,
        newPassword: 'NewPassword123!',
      })
      .expect(200);

    // Old refresh token must be revoked
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: oldRefreshToken })
      .expect(401);

    // New password logs in cleanly
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'otp-user@bookly.vn', password: 'NewPassword123!' })
      .expect(200);
  });

  it('validates magic bytes on avatar upload, serves the static file, and removes avatar cleanly', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'avatar-user@bookly.vn',
        password: 'Password123!',
        fullName: 'Avatar Customer',
      })
      .expect(201);

    const accessToken: string = reg.body.data.tokens.accessToken;

    // Spoofed PNG header (plain text base64) must be rejected
    await request(app.getHttpServer())
      .post('/api/v1/users/me/avatar')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        dataUrl: `data:image/png;base64,${Buffer.from('not-a-png').toString('base64')}`,
      })
      .expect(400);

    // Valid PNG succeeds
    const uploaded = await request(app.getHttpServer())
      .post('/api/v1/users/me/avatar')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        dataUrl: `data:image/png;base64,${TINY_PNG_BASE64}`,
      })
      .expect(201);

    const avatarUrl: string = uploaded.body.data.avatarUrl;
    expect(avatarUrl).toMatch(/^\/uploads\/avatars\/.+\.png$/);

    // Static file is served
    await request(app.getHttpServer()).get(avatarUrl).expect(200);

    // Remove avatar
    const removed = await request(app.getHttpServer())
      .delete('/api/v1/users/me/avatar')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(removed.body.data.avatarUrl).toBeNull();
  });

  it('registers & deactivates push device tokens and ingests client crash telemetry', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'push-user@bookly.vn',
        password: 'Password123!',
        fullName: 'Push Customer',
      })
      .expect(201);

    const accessToken: string = reg.body.data.tokens.accessToken;
    const sampleToken = 'fcm_device_token_e2e_test_1234567890';

    const regDevice = await request(app.getHttpServer())
      .post('/api/v1/notifications/device-tokens')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        platform: 'ANDROID',
        token: sampleToken,
        deviceName: 'Pixel 9 Pro',
        appVersion: '1.0.0',
      })
      .expect(201);
    expect(regDevice.body.data.isActive).toBe(true);

    const unregDevice = await request(app.getHttpServer())
      .delete('/api/v1/notifications/device-tokens')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ token: sampleToken })
      .expect(200);
    expect(unregDevice.body.data.deactivatedCount).toBe(1);

    // Public crash telemetry ingestion
    const errRes = await request(app.getHttpServer())
      .post('/api/v1/telemetry/client-errors')
      .send({
        platform: 'android',
        appVersion: '1.0.0',
        screen: 'BookingConfirmScreen',
        message: 'Sample uncaught UI error',
      })
      .expect(201);
    expect(errRes.body.data.id).toBeTruthy();
  });
});
