import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PlatformRole } from '@bookly/shared-types';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/database/prisma.service';
import { AuthService } from '../src/modules/auth/auth.service';
import { cleanTestDatabase } from './db-cleanup.helper';

describe('Auth, Users & RBAC (E2E on PostgreSQL)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;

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
    authService = app.get(AuthService);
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

  it('allows public access to GET /api/v1/health', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database.status).toBe('up');
  });

  it('registers, hashes password with argon2id, stores hashed refresh token, and blocks duplicate email', async () => {
    const registerRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'Khach.Test@Bookly.vn',
        password: 'StrongPassword123',
        fullName: 'Nguyễn Văn A',
        phone: '0901234567',
      })
      .expect(201);

    expect(registerRes.body.data.user.email).toBe('khach.test@bookly.vn');
    expect(registerRes.body.data.user.platformRole).toBe(PlatformRole.USER);
    expect(registerRes.body.data.user.passwordHash).toBeUndefined();
    expect(registerRes.body.data.tokens.accessToken).toBeTruthy();
    expect(registerRes.body.data.tokens.refreshToken).toMatch(/^rt_/);

    // Verify DB security invariants directly
    const dbUser = await prisma.user.findFirstOrThrow({
      where: { email: 'khach.test@bookly.vn' },
    });
    expect(dbUser.passwordHash).toMatch(/^\$argon2id\$/);

    const dbToken = await prisma.refreshToken.findFirstOrThrow({
      where: { userId: dbUser.id },
    });
    expect(dbToken.tokenHash).not.toBe(
      registerRes.body.data.tokens.refreshToken,
    );
    expect(dbToken.tokenHash).toHaveLength(64);

    // Duplicate email (case-insensitive) -> 409
    const dupRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'KHACH.TEST@bookly.vn',
        password: 'AnotherPassword123',
        fullName: 'Duplicate User',
      })
      .expect(409);

    expect(dupRes.body.error.code).toBe('EMAIL_ALREADY_EXISTS');

    // Weak password validation -> 400
    const badRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'weak@bookly.vn',
        password: 'short',
        fullName: 'Weak Pass',
      })
      .expect(400);

    expect(badRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rotates refresh tokens and revokes the entire token family on reuse attack', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'rotate@bookly.vn',
        password: 'StrongPassword123',
        fullName: 'Rotation User',
      })
      .expect(201);

    const initialRefreshToken: string = reg.body.data.tokens.refreshToken;

    // 1. Valid rotation -> issues token #2
    const rotated = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: initialRefreshToken })
      .expect(200);

    const secondRefreshToken: string = rotated.body.data.tokens.refreshToken;
    expect(secondRefreshToken).not.toBe(initialRefreshToken);

    // 2. Reuse attack: attacker replays already-used initialRefreshToken -> 401 TOKEN_REUSE_DETECTED
    const reuseRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: initialRefreshToken })
      .expect(401);

    expect(reuseRes.body.error.code).toBe('TOKEN_REUSE_DETECTED');

    // 3. Entire family was revoked -> even secondRefreshToken is now invalid!
    const compromisedFollowup = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: secondRefreshToken })
      .expect(401);

    expect(compromisedFollowup.body.error.code).toBe('TOKEN_REUSE_DETECTED');
  });

  it('handles login, logout, profile updates, and password change session revocation', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'profile@bookly.vn',
        password: 'Password123',
        fullName: 'Old Name',
      })
      .expect(201);

    // Wrong password -> 401
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'profile@bookly.vn',
        password: 'WrongPassword999',
      })
      .expect(401);

    // Valid login
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'profile@bookly.vn',
        password: 'Password123',
      })
      .expect(200);

    const { accessToken, refreshToken } = loginRes.body.data.tokens;

    // Unauthenticated /users/me -> 401
    await request(app.getHttpServer()).get('/api/v1/users/me').expect(401);

    // Authenticated /users/me -> 200
    const meRes = await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(meRes.body.data.fullName).toBe('Old Name');
    expect(meRes.body.data.passwordHash).toBeUndefined();
    expect(meRes.body.data.memberships).toEqual([]);

    // Update profile
    const patchRes = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        fullName: 'New Updated Name',
        phone: '0988777666',
      })
      .expect(200);

    expect(patchRes.body.data.fullName).toBe('New Updated Name');
    expect(patchRes.body.data.phone).toBe('0988777666');

    // Change password with wrong current password -> 400
    await request(app.getHttpServer())
      .patch('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        currentPassword: 'WrongPassword1',
        newPassword: 'BrandNewPassword456',
      })
      .expect(400);

    // Change password successfully -> revokes old refresh token
    await request(app.getHttpServer())
      .patch('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        currentPassword: 'Password123',
        newPassword: 'BrandNewPassword456',
      })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect(401);

    // Login with new password works, then logout returns 204
    const relogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'profile@bookly.vn',
        password: 'BrandNewPassword456',
      })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${relogin.body.data.tokens.accessToken}`)
      .send({ refreshToken: relogin.body.data.tokens.refreshToken })
      .expect(204);

    // Logged out token cannot refresh
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: relogin.body.data.tokens.refreshToken })
      .expect(401);
  });

  it('enforces SYSTEM_ADMIN RBAC on /admin/users and immediately locks out suspended users', async () => {
    const customerReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'customer@bookly.vn',
        password: 'CustomerPass123',
        fullName: 'Customer One',
      })
      .expect(201);

    const customerId: string = customerReg.body.data.user.id;
    const customerAccessToken: string =
      customerReg.body.data.tokens.accessToken;
    const customerRefreshToken: string =
      customerReg.body.data.tokens.refreshToken;

    // Regular USER is forbidden from /admin/users
    const forbiddenRes = await request(app.getHttpServer())
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${customerAccessToken}`)
      .expect(403);
    expect(forbiddenRes.body.error.code).toBe('FORBIDDEN');

    // Seed a SYSTEM_ADMIN user directly in test DB
    const adminHash = await authService.hashPassword('AdminPass123');
    const adminUser = await prisma.user.create({
      data: {
        email: 'admin@bookly.vn',
        passwordHash: adminHash,
        fullName: 'Bookly System Admin',
        platformRole: PlatformRole.SYSTEM_ADMIN,
      },
    });

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@bookly.vn',
        password: 'AdminPass123',
      })
      .expect(200);
    const adminAccessToken: string = adminLogin.body.data.tokens.accessToken;

    // Admin lists users with search & pagination
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/admin/users?search=customer&page=1&limit=10')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);

    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].email).toBe('customer@bookly.vn');
    expect(listRes.body.meta.total).toBe(1);

    // Admin cannot deactivate themselves
    const selfLockRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/users/${adminUser.id}/status`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ isActive: false })
      .expect(400);
    expect(selfLockRes.body.error.code).toBe('CANNOT_DEACTIVATE_SELF');

    // Admin suspends customer -> customer access token & refresh token immediately fail
    const suspendRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/users/${customerId}/status`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ isActive: false })
      .expect(200);
    expect(suspendRes.body.data.isActive).toBe(false);

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${customerAccessToken}`)
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: customerRefreshToken })
      .expect(401);

    const suspendedLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'customer@bookly.vn',
        password: 'CustomerPass123',
      })
      .expect(401);
    expect(suspendedLogin.body.error.code).toBe('ACCOUNT_DISABLED');
  });
});
