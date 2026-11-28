import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  BusinessCategory,
  BusinessMemberRole,
  BusinessStatus,
  PlatformRole,
} from '@bookly/shared-types';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/database/prisma.service';
import { AuthService } from '../src/modules/auth/auth.service';
import { cleanTestDatabase } from './db-cleanup.helper';

describe('Businesses, Branches, Services (branch_services), Staff & Cross-Tenant RBAC (E2E)', () => {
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

  it('supports full SaaS setup, 3-tier pricing overrides (staff > branch > base), and public discovery filtering', async () => {
    const ownerA = await registerUser('owner-a@bookly.vn', 'Owner A');

    // 1. Create business (automatically adds OWNER membership)
    const bizRes = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .send({
        name: 'Classic Saigon Barber',
        category: BusinessCategory.BARBER_SHOP,
        description: 'Premium barber shop in Saigon',
      })
      .expect(201);

    const bizId: string = bizRes.body.data.id;
    expect(bizRes.body.data.slug).toBe('classic-saigon-barber');

    // /my/businesses includes the new business with OWNER role
    const myBizRes = await request(app.getHttpServer())
      .get('/api/v1/my/businesses')
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .expect(200);
    expect(myBizRes.body.data).toHaveLength(1);
    expect(myBizRes.body.data[0].role).toBe(BusinessMemberRole.OWNER);

    // 2. Create 2 branches (Q1 and Q7)
    const branchQ1 = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${bizId}/branches`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Classic Q1',
          addressLine: '123 Le Loi',
          district: 'Quận 1',
          city: 'TP. Hồ Chí Minh',
        })
        .expect(201)
    ).body.data;

    const branchQ7 = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${bizId}/branches`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Classic Q7',
          addressLine: '45 Nguyen Thi Thap',
          district: 'Quận 7',
          city: 'TP. Hồ Chí Minh',
        })
        .expect(201)
    ).body.data;

    // 3. Create Category + 2 Base Services
    const cat = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${bizId}/service-categories`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ name: 'Haircuts', sortOrder: 1 })
        .expect(201)
    ).body.data;

    const svcFade = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${bizId}/services`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Skin Fade',
          categoryId: cat.id,
          durationMinutes: 30,
          priceAmount: 120_000,
        })
        .expect(201)
    ).body.data;

    const svcShave = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${bizId}/services`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Hot Towel Shave',
          categoryId: cat.id,
          durationMinutes: 20,
          priceAmount: 70_000,
        })
        .expect(201)
    ).body.data;

    // 4. Configure branch_services:
    //    - Q1 offers both services, overrides Skin Fade price to 150,000
    //    - Q7 only offers Skin Fade (disables Hot Towel Shave)
    await request(app.getHttpServer())
      .put(`/api/v1/businesses/${bizId}/branches/${branchQ1.id}/services`)
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .send({
        items: [
          {
            serviceId: svcFade.id,
            isAvailable: true,
            priceOverrideAmount: 150_000,
          },
          {
            serviceId: svcShave.id,
            isAvailable: true,
          },
        ],
      })
      .expect(200);

    await request(app.getHttpServer())
      .put(`/api/v1/businesses/${bizId}/branches/${branchQ7.id}/services`)
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .send({
        items: [
          { serviceId: svcFade.id, isAvailable: true },
          { serviceId: svcShave.id, isAvailable: false },
        ],
      })
      .expect(200);

    // 5. Create 2 Staff at Q1:
    //    - Master Tuan does BOTH Fade (staff price override 180,000, duration 35m) & Shave
    //    - Junior Huy ONLY does Fade (no override -> inherits branch override 150,000)
    const masterTuan = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${bizId}/staff`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          branchId: branchQ1.id,
          displayName: 'Master Tuan',
          title: 'Master Barber',
        })
        .expect(201)
    ).body.data;

    const juniorHuy = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${bizId}/staff`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          branchId: branchQ1.id,
          displayName: 'Junior Huy',
          title: 'Barber',
        })
        .expect(201)
    ).body.data;

    await request(app.getHttpServer())
      .put(`/api/v1/businesses/${bizId}/staff/${masterTuan.id}/services`)
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .send({
        items: [
          {
            serviceId: svcFade.id,
            priceOverrideAmount: 180_000,
            durationOverrideMinutes: 35,
          },
          { serviceId: svcShave.id },
        ],
      })
      .expect(200);

    await request(app.getHttpServer())
      .put(`/api/v1/businesses/${bizId}/staff/${juniorHuy.id}/services`)
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .send({
        items: [{ serviceId: svcFade.id }],
      })
      .expect(200);

    // 6. Verify Public Discovery endpoints (no Authorization header needed)
    const publicList = await request(app.getHttpServer())
      .get('/api/v1/businesses?category=BARBER_SHOP&district=Qu%E1%BA%ADn%201')
      .expect(200);
    expect(publicList.body.data).toHaveLength(1);
    expect(publicList.body.data[0].branches).toHaveLength(1);
    expect(publicList.body.data[0].branches[0].id).toBe(branchQ1.id);

    // Public branch Q1 services reflect branch price override 150,000
    const q1Services = (
      await request(app.getHttpServer())
        .get(`/api/v1/branches/${branchQ1.id}/services`)
        .expect(200)
    ).body.data;
    expect(q1Services).toHaveLength(2);
    const q1Fade = q1Services.find(
      (s: { id: string }) => s.id === svcFade.id,
    );
    expect(q1Fade.basePriceAmount).toBe(120_000);
    expect(q1Fade.effectivePriceAmount).toBe(150_000);

    // Public branch Q7 services hides disabled Hot Towel Shave
    const q7Services = (
      await request(app.getHttpServer())
        .get(`/api/v1/branches/${branchQ7.id}/services`)
        .expect(200)
    ).body.data;
    expect(q7Services).toHaveLength(1);
    expect(q7Services[0].id).toBe(svcFade.id);
    expect(q7Services[0].effectivePriceAmount).toBe(120_000);

    // Public branch Q1 staff filtered by BOTH services -> only Master Tuan qualifies, with 3-tier total:
    // Skin Fade (staff override 180k, 35m) + Hot Towel Shave (base 70k, 20m) = 250k, 55m
    const qualifiedBoth = (
      await request(app.getHttpServer())
        .get(
          `/api/v1/branches/${branchQ1.id}/staff?serviceIds=${svcFade.id},${svcShave.id}`,
        )
        .expect(200)
    ).body.data;
    expect(qualifiedBoth).toHaveLength(1);
    expect(qualifiedBoth[0].id).toBe(masterTuan.id);
    expect(qualifiedBoth[0].estimatedTotalPriceAmount).toBe(250_000);
    expect(qualifiedBoth[0].estimatedTotalDurationMinutes).toBe(55);

    // Public branch Q1 staff filtered by Skin Fade only -> both qualify, with distinct resolved totals!
    const qualifiedFade = (
      await request(app.getHttpServer())
        .get(`/api/v1/branches/${branchQ1.id}/staff?serviceIds=${svcFade.id}`)
        .expect(200)
    ).body.data;
    expect(qualifiedFade).toHaveLength(2);
    const huyEntry = qualifiedFade.find(
      (s: { id: string }) => s.id === juniorHuy.id,
    );
    const tuanEntry = qualifiedFade.find(
      (s: { id: string }) => s.id === masterTuan.id,
    );
    expect(huyEntry.estimatedTotalPriceAmount).toBe(150_000); // branch override
    expect(tuanEntry.estimatedTotalPriceAmount).toBe(180_000); // staff override
  });

  it('strictly enforces cross-tenant isolation, staff branch scoping, last-owner protection, and admin suspension', async () => {
    const ownerA = await registerUser('owner-iso-a@bookly.vn', 'Owner A');
    const ownerB = await registerUser('owner-iso-b@bookly.vn', 'Owner B');
    const staffQ1User = await registerUser('staff-q1@bookly.vn', 'Staff Q1');

    // Owner A sets up Business A + Branch Q1 + Branch Q7 + Service A
    const bizA = (
      await request(app.getHttpServer())
        .post('/api/v1/businesses')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ name: 'Barber A', category: BusinessCategory.BARBER_SHOP })
        .expect(201)
    ).body.data;

    const branchQ1 = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${bizA.id}/branches`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Branch Q1',
          addressLine: '1 Street',
          district: 'Q1',
          city: 'HCM',
        })
        .expect(201)
    ).body.data;

    const branchQ7 = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${bizA.id}/branches`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Branch Q7',
          addressLine: '7 Street',
          district: 'Q7',
          city: 'HCM',
        })
        .expect(201)
    ).body.data;

    const serviceA = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${bizA.id}/services`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Service A',
          durationMinutes: 30,
          priceAmount: 100_000,
        })
        .expect(201)
    ).body.data;

    // Owner B sets up Business B + Branch B
    const bizB = (
      await request(app.getHttpServer())
        .post('/api/v1/businesses')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({ name: 'Salon B', category: BusinessCategory.HAIR_SALON })
        .expect(201)
    ).body.data;

    const branchB = (
      await request(app.getHttpServer())
        .post(`/api/v1/businesses/${bizB.id}/branches`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({
          name: 'Branch B',
          addressLine: '2 Street',
          district: 'Q3',
          city: 'HCM',
        })
        .expect(201)
    ).body.data;

    // CROSS-TENANT TEST 1: Owner B cannot modify Business A, its branches, services, or staff
    const patchBizRes = await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${bizA.id}`)
      .set('Authorization', `Bearer ${ownerB.accessToken}`)
      .send({ name: 'Hacked Name' })
      .expect(403);
    expect(patchBizRes.body.error.code).toBe('TENANT_ACCESS_DENIED');

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${bizA.id}/services`)
      .set('Authorization', `Bearer ${ownerB.accessToken}`)
      .send({ name: 'Injected', durationMinutes: 30, priceAmount: 50_000 })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${bizA.id}/staff`)
      .set('Authorization', `Bearer ${ownerB.accessToken}`)
      .send({ branchId: branchQ1.id, displayName: 'Injected Staff' })
      .expect(403);

    // CROSS-TENANT TEST 2: Owner B cannot attach Business A's service into Business B's branch_services
    await request(app.getHttpServer())
      .put(`/api/v1/businesses/${bizB.id}/branches/${branchB.id}/services`)
      .set('Authorization', `Bearer ${ownerB.accessToken}`)
      .send({
        items: [{ serviceId: serviceA.id, isAvailable: true }],
      })
      .expect(404);

    // STAFF ROLE & BRANCH SCOPING: Add staffQ1User scoped to branchQ1
    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${bizA.id}/members`)
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .send({
        email: 'staff-q1@bookly.vn',
        role: BusinessMemberRole.STAFF,
        branchId: branchQ1.id,
      })
      .expect(201);

    // Staff can read branchQ1 services, CANNOT read branchQ7 services, CANNOT create services (Owner-only)
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${bizA.id}/branches/${branchQ1.id}/services`)
      .set('Authorization', `Bearer ${staffQ1User.accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${bizA.id}/branches/${branchQ7.id}/services`)
      .set('Authorization', `Bearer ${staffQ1User.accessToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${bizA.id}/services`)
      .set('Authorization', `Bearer ${staffQ1User.accessToken}`)
      .send({ name: 'Unauthorized Svc', durationMinutes: 30, priceAmount: 90_000 })
      .expect(403);

    // LAST-OWNER PROTECTION: Owner A cannot remove themselves when they are the only OWNER
    const members = (
      await request(app.getHttpServer())
        .get(`/api/v1/businesses/${bizA.id}/members`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .expect(200)
    ).body.data;
    const ownerMember = members.find(
      (m: { role: string }) => m.role === BusinessMemberRole.OWNER,
    );

    const removeLastOwner = await request(app.getHttpServer())
      .delete(`/api/v1/businesses/${bizA.id}/members/${ownerMember.id}`)
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .expect(400);
    expect(removeLastOwner.body.error.code).toBe('CANNOT_REMOVE_LAST_OWNER');

    // ADMIN SUSPENSION: Suspended business disappears from public discovery
    const adminHash = await authService.hashPassword('AdminPass123');
    await prisma.user.create({
      data: {
        email: 'admin-biz@bookly.vn',
        passwordHash: adminHash,
        fullName: 'Admin',
        platformRole: PlatformRole.SYSTEM_ADMIN,
      },
    });
    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin-biz@bookly.vn', password: 'AdminPass123' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/businesses/${bizA.id}/status`)
      .set('Authorization', `Bearer ${adminLogin.body.data.tokens.accessToken}`)
      .send({ status: BusinessStatus.SUSPENDED })
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${bizA.id}`)
      .expect(404);
  });
});
