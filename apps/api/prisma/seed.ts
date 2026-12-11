import {
  BookingStatus,
  BusinessCategory,
  BusinessMemberRole,
  BusinessStatus,
  PaymentMethod,
  PaymentStatus,
  PlatformRole,
  PrismaClient,
  VoucherDiscountType,
  WaitlistStatus,
} from '@prisma/client';
import * as argon2 from 'argon2';
import { seedRealisticShopOperations } from './seed-realistic-shop';

const prisma = new PrismaClient();

async function hashDevPassword(plain: string): Promise<string> {
  return argon2.hash(plain, { type: argon2.argon2id });
}

async function ensureUser(params: {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  platformRole?: PlatformRole;
}) {
  const existing = await prisma.user.findFirst({
    where: { email: params.email, deletedAt: null },
  });
  if (existing) {
    return existing;
  }

  return prisma.user.create({
    data: {
      email: params.email,
      passwordHash: await hashDevPassword(params.password),
      fullName: params.fullName,
      phone: params.phone ?? null,
      platformRole: params.platformRole ?? PlatformRole.USER,
    },
  });
}

async function ensureOperatingHours(branchId: string) {
  for (let day = 0; day <= 6; day += 1) {
    await prisma.branchOperatingHour.upsert({
      where: {
        branchId_dayOfWeek: { branchId, dayOfWeek: day },
      },
      create: {
        branchId,
        dayOfWeek: day,
        openMinute: 9 * 60, // 09:00
        closeMinute: 21 * 60, // 21:00
        isClosed: false,
      },
      update: {},
    });
  }
}

async function ensureStaffSchedules(staffId: string, dayOff: number) {
  for (let day = 0; day <= 6; day += 1) {
    const isWorking = day !== dayOff;
    await prisma.staffSchedule.upsert({
      where: {
        staffId_dayOfWeek: { staffId, dayOfWeek: day },
      },
      create: {
        staffId,
        dayOfWeek: day,
        startMinute: isWorking ? 9 * 60 : null,
        endMinute: isWorking ? 20 * 60 : null,
        breakStartMinute: isWorking ? 12 * 60 : null,
        breakEndMinute: isWorking ? 13 * 60 : null,
        isWorking,
      },
      update: {},
    });
  }
}

async function main() {
  console.log('Seeding Bookly local development data...');

  const admin = await ensureUser({
    email: 'admin@bookly.vn',
    password: 'Admin1234!',
    fullName: 'Bookly System Admin',
    platformRole: PlatformRole.SYSTEM_ADMIN,
  });

  const barberOwner = await ensureUser({
    email: 'owner.barber@bookly.vn',
    password: 'Owner1234!',
    fullName: 'Trần Minh Quân',
    phone: '0901112233',
  });

  const salonOwner = await ensureUser({
    email: 'owner.salon@bookly.vn',
    password: 'Owner1234!',
    fullName: 'Lê Thảo Vy',
    phone: '0902223344',
  });

  const staffUser = await ensureUser({
    email: 'staff.tuan@bookly.vn',
    password: 'Staff1234!',
    fullName: 'Anh Tuấn Barber',
    phone: '0903334455',
  });

  const customer = await ensureUser({
    email: 'customer@bookly.vn',
    password: 'Customer1234!',
    fullName: 'Nguyễn Hoàng Nam',
    phone: '0909998877',
  });

  // 1. Classic Saigon Barber (2 branches: Q1 premium pricing, Q7 standard pricing)
  let barberBiz = await prisma.business.findFirst({
    where: { slug: 'classic-saigon-barber', deletedAt: null },
  });
  if (!barberBiz) {
    barberBiz = await prisma.business.create({
      data: {
        ownerId: barberOwner.id,
        name: 'Classic Saigon Barber',
        slug: 'classic-saigon-barber',
        category: BusinessCategory.BARBER_SHOP,
        description:
          'Chuỗi Barber Shop phong cách cổ điển chuyên Skin Fade, Side Part và cạo khăn nóng.',
        phone: '02838220011',
        email: 'hello@classicsaigon.vn',
        status: BusinessStatus.ACTIVE,
      },
    });
  }

  await prisma.businessMember.upsert({
    where: {
      businessId_userId: { businessId: barberBiz.id, userId: barberOwner.id },
    },
    create: {
      businessId: barberBiz.id,
      userId: barberOwner.id,
      role: BusinessMemberRole.OWNER,
    },
    update: { isActive: true, role: BusinessMemberRole.OWNER },
  });

  let branchQ1 = await prisma.branch.findFirst({
    where: { businessId: barberBiz.id, slug: 'quan-1', deletedAt: null },
  });
  if (!branchQ1) {
    branchQ1 = await prisma.branch.create({
      data: {
        businessId: barberBiz.id,
        name: 'Classic Saigon — Quận 1',
        slug: 'quan-1',
        phone: '02838220011',
        addressLine: '123 Lê Lợi',
        ward: 'Phường Bến Thành',
        district: 'Quận 1',
        city: 'TP. Hồ Chí Minh',
        latitude: 10.7731,
        longitude: 106.7009,
        timezone: 'Asia/Ho_Chi_Minh',
        currency: 'VND',
        slotIntervalMinutes: 15,
        defaultBufferMinutes: 5,
        autoConfirmBookings: true,
      },
    });
  } else if (branchQ1.latitude === null || branchQ1.longitude === null) {
    branchQ1 = await prisma.branch.update({
      where: { id: branchQ1.id },
      data: { latitude: 10.7731, longitude: 106.7009 },
    });
  }

  let branchQ7 = await prisma.branch.findFirst({
    where: { businessId: barberBiz.id, slug: 'quan-7', deletedAt: null },
  });
  if (!branchQ7) {
    branchQ7 = await prisma.branch.create({
      data: {
        businessId: barberBiz.id,
        name: 'Classic Saigon — Quận 7',
        slug: 'quan-7',
        phone: '02838220022',
        addressLine: '45 Nguyễn Thị Thập',
        ward: 'Phường Tân Hưng',
        district: 'Quận 7',
        city: 'TP. Hồ Chí Minh',
        latitude: 10.7396,
        longitude: 106.7042,
        timezone: 'Asia/Ho_Chi_Minh',
        currency: 'VND',
        slotIntervalMinutes: 15,
        defaultBufferMinutes: 0,
        autoConfirmBookings: false,
      },
    });
  } else if (branchQ7.latitude === null || branchQ7.longitude === null) {
    branchQ7 = await prisma.branch.update({
      where: { id: branchQ7.id },
      data: { latitude: 10.7396, longitude: 106.7042 },
    });
  }

  await ensureOperatingHours(branchQ1.id);
  await ensureOperatingHours(branchQ7.id);

  await prisma.businessMember.upsert({
    where: {
      businessId_userId: { businessId: barberBiz.id, userId: staffUser.id },
    },
    create: {
      businessId: barberBiz.id,
      userId: staffUser.id,
      role: BusinessMemberRole.STAFF,
      branchId: branchQ1.id,
    },
    update: { isActive: true, branchId: branchQ1.id },
  });

  let cutCategory = await prisma.serviceCategory.findFirst({
    where: { businessId: barberBiz.id, name: 'Cắt & Tạo kiểu', deletedAt: null },
  });
  if (!cutCategory) {
    cutCategory = await prisma.serviceCategory.create({
      data: {
        businessId: barberBiz.id,
        name: 'Cắt & Tạo kiểu',
        sortOrder: 1,
      },
    });
  }

  let careCategory = await prisma.serviceCategory.findFirst({
    where: { businessId: barberBiz.id, name: 'Chăm sóc & Gội', deletedAt: null },
  });
  if (!careCategory) {
    careCategory = await prisma.serviceCategory.create({
      data: {
        businessId: barberBiz.id,
        name: 'Chăm sóc & Gội',
        sortOrder: 2,
      },
    });
  }

  const ensureService = async (
    businessId: string,
    categoryId: string,
    data: {
      name: string;
      description: string;
      durationMinutes: number;
      bufferAfterMinutes?: number | null;
      priceAmount: number;
      sortOrder: number;
    },
  ) => {
    const existing = await prisma.service.findFirst({
      where: { businessId, name: data.name, deletedAt: null },
    });
    if (existing) return existing;

    return prisma.service.create({
      data: {
        businessId,
        categoryId,
        name: data.name,
        description: data.description,
        durationMinutes: data.durationMinutes,
        bufferAfterMinutes: data.bufferAfterMinutes ?? null,
        priceAmount: data.priceAmount,
        sortOrder: data.sortOrder,
      },
    });
  };

  const svcSkinFade = await ensureService(barberBiz.id, cutCategory.id, {
    name: 'Cắt tóc Skin Fade',
    description: 'Tư vấn dáng tóc, cắt fade chuẩn form, xả sạch và tạo kiểu sáp.',
    durationMinutes: 30,
    bufferAfterMinutes: 5,
    priceAmount: 120_000,
    sortOrder: 1,
  });

  const svcClassicCut = await ensureService(barberBiz.id, cutCategory.id, {
    name: 'Cắt tóc nam cổ điển',
    description: 'Cắt kéo tỉa tự nhiên, gọn gàng lịch lãm.',
    durationMinutes: 30,
    priceAmount: 100_000,
    sortOrder: 2,
  });

  const svcHotTowelShave = await ensureService(barberBiz.id, careCategory.id, {
    name: 'Cạo mặt khăn nóng',
    description: 'Ủ khăn nóng tinh dầu, cạo râu êm ái và dưỡng da sau cạo.',
    durationMinutes: 20,
    priceAmount: 70_000,
    sortOrder: 3,
  });

  const svcRelaxWash = await ensureService(barberBiz.id, careCategory.id, {
    name: 'Gội đầu massage thư giãn',
    description: 'Gội sạch kết hợp massage cổ vai gáy 15 phút.',
    durationMinutes: 15,
    priceAmount: 50_000,
    sortOrder: 4,
  });

  // Configure branch_services: Q1 has premium price override on Skin Fade; Q7 disables Hot Towel Shave
  for (const [svc, q1Override, q7Available] of [
    [svcSkinFade, 150_000, true],
    [svcClassicCut, null, true],
    [svcHotTowelShave, 90_000, false],
    [svcRelaxWash, null, true],
  ] as const) {
    await prisma.branchService.upsert({
      where: { branchId_serviceId: { branchId: branchQ1.id, serviceId: svc.id } },
      create: {
        branchId: branchQ1.id,
        serviceId: svc.id,
        isAvailable: true,
        priceOverrideAmount: q1Override,
      },
      update: { isAvailable: true, priceOverrideAmount: q1Override },
    });

    await prisma.branchService.upsert({
      where: { branchId_serviceId: { branchId: branchQ7.id, serviceId: svc.id } },
      create: {
        branchId: branchQ7.id,
        serviceId: svc.id,
        isAvailable: q7Available,
      },
      update: { isAvailable: q7Available },
    });
  }

  const ensureStaff = async (params: {
    businessId: string;
    branchId: string;
    displayName: string;
    title: string;
    userId?: string;
  }) => {
    const existing = await prisma.staff.findFirst({
      where: {
        businessId: params.businessId,
        branchId: params.branchId,
        displayName: params.displayName,
        deletedAt: null,
      },
    });
    if (existing) return existing;

    return prisma.staff.create({
      data: {
        businessId: params.businessId,
        branchId: params.branchId,
        userId: params.userId ?? null,
        displayName: params.displayName,
        title: params.title,
        isBookable: true,
        isActive: true,
      },
    });
  };

  const masterTuan = await ensureStaff({
    businessId: barberBiz.id,
    branchId: branchQ1.id,
    displayName: 'Anh Tuấn Barber',
    title: 'Master Barber',
    userId: staffUser.id,
  });

  const seniorHuy = await ensureStaff({
    businessId: barberBiz.id,
    branchId: branchQ1.id,
    displayName: 'Gia Huy',
    title: 'Senior Barber',
  });

  const juniorKhang = await ensureStaff({
    businessId: barberBiz.id,
    branchId: branchQ7.id,
    displayName: 'Minh Khang',
    title: 'Barber Stylist',
  });

  await ensureStaffSchedules(masterTuan.id, 1); // Off Mondays
  await ensureStaffSchedules(seniorHuy.id, 2); // Off Tuesdays
  await ensureStaffSchedules(juniorKhang.id, 3); // Off Wednesdays

  // Assign staff_services (Master Tuan overrides Skin Fade to 180k)
  for (const [staffId, serviceId, priceOverride, durationOverride] of [
    [masterTuan.id, svcSkinFade.id, 180_000, null],
    [masterTuan.id, svcClassicCut.id, null, null],
    [masterTuan.id, svcHotTowelShave.id, null, null],
    [masterTuan.id, svcRelaxWash.id, null, null],
    [seniorHuy.id, svcSkinFade.id, null, null],
    [seniorHuy.id, svcClassicCut.id, null, null],
    [seniorHuy.id, svcRelaxWash.id, null, null],
    [juniorKhang.id, svcSkinFade.id, null, 40],
    [juniorKhang.id, svcClassicCut.id, null, null],
    [juniorKhang.id, svcRelaxWash.id, null, null],
  ] as const) {
    await prisma.staffService.upsert({
      where: { staffId_serviceId: { staffId, serviceId } },
      create: {
        staffId,
        serviceId,
        priceOverrideAmount: priceOverride,
        durationOverrideMinutes: durationOverride,
      },
      update: {
        priceOverrideAmount: priceOverride,
        durationOverrideMinutes: durationOverride,
      },
    });
  }

  // 2. Lumi Hair Studio (Hair Salon)
  let salonBiz = await prisma.business.findFirst({
    where: { slug: 'lumi-hair-studio', deletedAt: null },
  });
  if (!salonBiz) {
    salonBiz = await prisma.business.create({
      data: {
        ownerId: salonOwner.id,
        name: 'Lumi Hair Studio',
        slug: 'lumi-hair-studio',
        category: BusinessCategory.HAIR_SALON,
        description: 'Hair Salon chuyên uốn phục hồi, nhuộm thời trang và thiết kế tóc nữ.',
        phone: '02839112233',
        email: 'booking@lumihair.vn',
        status: BusinessStatus.ACTIVE,
      },
    });
  }

  await prisma.businessMember.upsert({
    where: {
      businessId_userId: { businessId: salonBiz.id, userId: salonOwner.id },
    },
    create: {
      businessId: salonBiz.id,
      userId: salonOwner.id,
      role: BusinessMemberRole.OWNER,
    },
    update: { isActive: true, role: BusinessMemberRole.OWNER },
  });

  let salonBranch = await prisma.branch.findFirst({
    where: { businessId: salonBiz.id, slug: 'binh-thanh', deletedAt: null },
  });
  if (!salonBranch) {
    salonBranch = await prisma.branch.create({
      data: {
        businessId: salonBiz.id,
        name: 'Lumi Hair — Bình Thạnh',
        slug: 'binh-thanh',
        addressLine: '88 Điện Biên Phủ',
        district: 'Quận Bình Thạnh',
        city: 'TP. Hồ Chí Minh',
        latitude: 10.7997,
        longitude: 106.7124,
        timezone: 'Asia/Ho_Chi_Minh',
        currency: 'VND',
        slotIntervalMinutes: 30,
        defaultBufferMinutes: 10,
      },
    });
  } else if (salonBranch.latitude === null || salonBranch.longitude === null) {
    salonBranch = await prisma.branch.update({
      where: { id: salonBranch.id },
      data: { latitude: 10.7997, longitude: 106.7124 },
    });
  }

  await ensureOperatingHours(salonBranch.id);

  let salonCat = await prisma.serviceCategory.findFirst({
    where: { businessId: salonBiz.id, name: 'Thiết kế & Hóa chất', deletedAt: null },
  });
  if (!salonCat) {
    salonCat = await prisma.serviceCategory.create({
      data: {
        businessId: salonBiz.id,
        name: 'Thiết kế & Hóa chất',
        sortOrder: 1,
      },
    });
  }

  const svcFemaleCut = await ensureService(salonBiz.id, salonCat.id, {
    name: 'Cắt thiết kế tóc nữ',
    description: 'Tư vấn theo khuôn mặt, cắt tạo tầng layer và sấy tạo kiểu.',
    durationMinutes: 45,
    priceAmount: 250_000,
    sortOrder: 1,
  });

  const svcColor = await ensureService(salonBiz.id, salonCat.id, {
    name: 'Nhuộm màu thời trang',
    description: 'Nhuộm phủ bóng kèm hấp phục hồi keratin.',
    durationMinutes: 120,
    bufferAfterMinutes: 15,
    priceAmount: 850_000,
    sortOrder: 2,
  });

  for (const svc of [svcFemaleCut, svcColor]) {
    await prisma.branchService.upsert({
      where: { branchId_serviceId: { branchId: salonBranch.id, serviceId: svc.id } },
      create: { branchId: salonBranch.id, serviceId: svc.id, isAvailable: true },
      update: { isAvailable: true },
    });
  }

  const stylistLinh = await ensureStaff({
    businessId: salonBiz.id,
    branchId: salonBranch.id,
    displayName: 'Stylist Khánh Linh',
    title: 'Creative Director',
  });

  await ensureStaffSchedules(stylistLinh.id, 1);

  for (const svc of [svcFemaleCut, svcColor]) {
    await prisma.staffService.upsert({
      where: { staffId_serviceId: { staffId: stylistLinh.id, serviceId: svc.id } },
      create: { staffId: stylistLinh.id, serviceId: svc.id },
      update: {},
    });
  }

  // 3. Seed realistic past COMPLETED bookings + Verified Reviews & Favorites (Wave 1)
  const customer2 = await ensureUser({
    email: 'minh.anh@bookly.vn',
    password: 'Customer1234!',
    fullName: 'Phạm Minh Anh',
    phone: '0908887766',
  });

  const ensureCompletedBookingWithReview = async (params: {
    bookingCode: string;
    businessId: string;
    branchId: string;
    staffId: string;
    customerId: string;
    service: { id: string; name: string; durationMinutes: number; priceAmount: number };
    daysAgo: number;
    branchRating: number;
    staffRating: number;
    comment: string;
    ownerReply?: string;
  }) => {
    let booking = await prisma.booking.findUnique({
      where: { bookingCode: params.bookingCode },
    });

    if (!booking) {
      const startAt = new Date(
        Date.now() - params.daysAgo * 24 * 60 * 60 * 1000,
      );
      startAt.setUTCHours(3, 0, 0, 0); // 10:00 ICT
      const endAt = new Date(
        startAt.getTime() + params.service.durationMinutes * 60_000,
      );
      booking = await prisma.booking.create({
        data: {
          bookingCode: params.bookingCode,
          businessId: params.businessId,
          branchId: params.branchId,
          customerId: params.customerId,
          staffId: params.staffId,
          status: BookingStatus.COMPLETED,
          startAt,
          endAt,
          occupiedEndAt: endAt,
          totalDurationMinutes: params.service.durationMinutes,
          bufferAfterMinutes: 0,
          totalPriceAmount: params.service.priceAmount,
          currency: 'VND',
          paymentMethod: PaymentMethod.PAY_AT_STORE,
          paymentStatus: PaymentStatus.PAID,
          items: {
            create: [
              {
                serviceId: params.service.id,
                serviceNameSnapshot: params.service.name,
                durationMinutesSnapshot: params.service.durationMinutes,
                unitPriceSnapshot: params.service.priceAmount,
                sortOrder: 0,
              },
            ],
          },
          statusHistories: {
            create: [
              {
                fromStatus: null,
                toStatus: BookingStatus.CONFIRMED,
                changedBy: params.customerId,
                reason: 'Seeded historical booking',
              },
              {
                fromStatus: BookingStatus.CONFIRMED,
                toStatus: BookingStatus.COMPLETED,
                changedBy: params.customerId,
                reason: 'Completed at store',
              },
            ],
          },
        },
      });
    }

    const existingReview = await prisma.review.findUnique({
      where: { bookingId: booking.id },
    });
    if (!existingReview) {
      await prisma.review.create({
        data: {
          bookingId: booking.id,
          businessId: params.businessId,
          branchId: params.branchId,
          staffId: params.staffId,
          customerId: params.customerId,
          branchRating: params.branchRating,
          staffRating: params.staffRating,
          comment: params.comment,
          ownerReply: params.ownerReply ?? null,
          ownerRepliedAt: params.ownerReply ? new Date() : null,
        },
      });
    }
  };

  await ensureCompletedBookingWithReview({
    bookingCode: 'BK-SEED-Q101',
    businessId: barberBiz.id,
    branchId: branchQ1.id,
    staffId: masterTuan.id,
    customerId: customer.id,
    service: {
      id: svcSkinFade.id,
      name: svcSkinFade.name,
      durationMinutes: 30,
      priceAmount: 180_000,
    },
    daysAgo: 9,
    branchRating: 5,
    staffRating: 5,
    comment:
      'Anh Tuấn cắt Skin Fade rất sắc nét, tư vấn form hợp khuôn mặt. Không gian tiệm sạch sẽ, đúng giờ đặt trên Bookly.',
    ownerReply:
      'Cảm ơn anh Nam đã tin tưởng Classic Saigon Q1! Hẹn gặp lại anh trong lần cắt tiếp theo nhé.',
  });

  await ensureCompletedBookingWithReview({
    bookingCode: 'BK-SEED-Q102',
    businessId: barberBiz.id,
    branchId: branchQ1.id,
    staffId: seniorHuy.id,
    customerId: customer2.id,
    service: {
      id: svcClassicCut.id,
      name: svcClassicCut.name,
      durationMinutes: 30,
      priceAmount: 100_000,
    },
    daysAgo: 5,
    branchRating: 5,
    staffRating: 4,
    comment: 'Cắt gọn đẹp, gội đầu thư giãn rất thoải mái.',
  });

  await ensureCompletedBookingWithReview({
    bookingCode: 'BK-SEED-LM01',
    businessId: salonBiz.id,
    branchId: salonBranch.id,
    staffId: stylistLinh.id,
    customerId: customer2.id,
    service: {
      id: svcFemaleCut.id,
      name: svcFemaleCut.name,
      durationMinutes: 45,
      priceAmount: 250_000,
    },
    daysAgo: 4,
    branchRating: 5,
    staffRating: 5,
    comment:
      'Stylist Khánh Linh cắt layer cực bay, sấy tạo kiểu đẹp tự nhiên. Chắc chắn sẽ quay lại nhuộm tuần tới!',
    ownerReply: 'Cảm ơn Minh Anh rất nhiều, Lumi Hair luôn sẵn sàng đón bạn!',
  });

  // Sync denormalized ratings for seeded entities
  for (const branchId of [branchQ1.id, branchQ7.id, salonBranch.id]) {
    const agg = await prisma.review.aggregate({
      where: { branchId },
      _avg: { branchRating: true },
      _count: { id: true },
    });
    await prisma.branch.update({
      where: { id: branchId },
      data: {
        ratingAvg: agg._avg.branchRating ?? 0,
        reviewCount: agg._count.id,
      },
    });
  }

  for (const businessId of [barberBiz.id, salonBiz.id]) {
    const agg = await prisma.review.aggregate({
      where: { businessId },
      _avg: { branchRating: true },
      _count: { id: true },
    });
    await prisma.business.update({
      where: { id: businessId },
      data: {
        ratingAvg: agg._avg.branchRating ?? 0,
        reviewCount: agg._count.id,
      },
    });
  }

  for (const staffId of [
    masterTuan.id,
    seniorHuy.id,
    juniorKhang.id,
    stylistLinh.id,
  ]) {
    const agg = await prisma.review.aggregate({
      where: { staffId },
      _avg: { staffRating: true },
      _count: { id: true },
    });
    await prisma.staff.update({
      where: { id: staffId },
      data: {
        ratingAvg: agg._avg.staffRating ?? 0,
        reviewCount: agg._count.id,
      },
    });
  }

  await prisma.favoriteBranch.upsert({
    where: {
      userId_branchId: { userId: customer.id, branchId: branchQ1.id },
    },
    create: { userId: customer.id, branchId: branchQ1.id },
    update: {},
  });

  // 4. Seed Vouchers, Loyalty Account & Stylist Portfolio Images (Waves 2 & 3)
  const voucherStart = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const voucherEnd = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);

  await prisma.voucher.upsert({
    where: {
      businessId_code: { businessId: barberBiz.id, code: 'WELCOME20' },
    },
    create: {
      businessId: barberBiz.id,
      code: 'WELCOME20',
      title: 'Giảm 20% trải nghiệm đầu tiên',
      description: 'Giảm 20% tối đa 50.000đ cho đơn từ 100.000đ tại Classic Saigon.',
      discountType: VoucherDiscountType.PERCENTAGE,
      discountValue: 20,
      maxDiscountAmount: 50_000,
      minOrderAmount: 100_000,
      usageLimit: 100,
      startsAt: voucherStart,
      expiresAt: voucherEnd,
      isActive: true,
    },
    update: { isActive: true, expiresAt: voucherEnd },
  });

  await prisma.voucher.upsert({
    where: {
      businessId_code: { businessId: barberBiz.id, code: 'FADE30K' },
    },
    create: {
      businessId: barberBiz.id,
      branchId: branchQ1.id,
      code: 'FADE30K',
      title: 'Ưu đãi Quận 1 — Giảm 30.000đ',
      description: 'Áp dụng riêng cho chi nhánh Quận 1 với hóa đơn từ 150.000đ.',
      discountType: VoucherDiscountType.FIXED_AMOUNT,
      discountValue: 30_000,
      minOrderAmount: 150_000,
      usageLimit: 50,
      startsAt: voucherStart,
      expiresAt: voucherEnd,
      isActive: true,
    },
    update: { isActive: true, expiresAt: voucherEnd },
  });

  await prisma.voucher.upsert({
    where: {
      businessId_code: { businessId: salonBiz.id, code: 'LUMI100K' },
    },
    create: {
      businessId: salonBiz.id,
      code: 'LUMI100K',
      title: 'Giảm 100.000đ dịch vụ hóa chất',
      description: 'Áp dụng cho hóa đơn từ 400.000đ tại Lumi Hair Studio.',
      discountType: VoucherDiscountType.FIXED_AMOUNT,
      discountValue: 100_000,
      minOrderAmount: 400_000,
      usageLimit: 50,
      startsAt: voucherStart,
      expiresAt: voucherEnd,
      isActive: true,
    },
    update: { isActive: true, expiresAt: voucherEnd },
  });

  const existingLoyalty = await prisma.loyaltyAccount.findUnique({
    where: {
      userId_businessId: { userId: customer.id, businessId: barberBiz.id },
    },
  });
  if (!existingLoyalty) {
    await prisma.loyaltyAccount.create({
      data: {
        userId: customer.id,
        businessId: barberBiz.id,
        stampsCount: 3,
        lifetimeStamps: 3,
        pointsBalance: 45,
        transactions: {
          create: [
            {
              stampsDelta: 1,
              pointsDelta: 18,
              reason: 'Hoàn tất lịch hẹn BK-SEED-Q101 tại Classic Saigon — Quận 1',
            },
            {
              stampsDelta: 2,
              pointsDelta: 27,
              reason: 'Tích tem khách hàng thân thiết trước đó',
            },
          ],
        },
      },
    });
  }

  const portfolioSeed: Array<{
    staffId: string;
    url: string;
    caption: string;
    sortOrder: number;
  }> = [
    {
      staffId: masterTuan.id,
      url: 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?w=600&q=80',
      caption: 'Mid Skin Fade & Textured Crop',
      sortOrder: 0,
    },
    {
      staffId: masterTuan.id,
      url: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=600&q=80',
      caption: 'Classic Side Part Pompadour',
      sortOrder: 1,
    },
    {
      staffId: seniorHuy.id,
      url: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=600&q=80',
      caption: 'Taper Fade tự nhiên công sở',
      sortOrder: 0,
    },
    {
      staffId: stylistLinh.id,
      url: 'https://images.unsplash.com/photo-1562322140-8baeececf3df?w=600&q=80',
      caption: 'Layer sóng lơi Hàn Quốc',
      sortOrder: 0,
    },
  ];

  for (const img of portfolioSeed) {
    const exists = await prisma.staffPortfolioImage.findFirst({
      where: { staffId: img.staffId, url: img.url },
    });
    if (!exists) {
      await prisma.staffPortfolioImage.create({ data: img });
    }
  }

  // 5. Expanded Multi-City Seed Catalog (Hà Nội, TP. Hồ Chí Minh, Đà Nẵng)
  const reviewer3 = await ensureUser({
    email: 'duc.huy@bookly.vn',
    password: 'Customer1234!',
    fullName: 'Đỗ Đức Huy',
    phone: '0912345678',
  });
  const reviewer4 = await ensureUser({
    email: 'ngoc.linh@bookly.vn',
    password: 'Customer1234!',
    fullName: 'Vũ Ngọc Linh',
    phone: '0918765432',
  });

  interface ExpandedShopSeed {
    ownerEmail: string;
    ownerName: string;
    ownerPhone: string;
    name: string;
    slug: string;
    category: BusinessCategory;
    description: string;
    phone: string;
    email: string;
    coverUrl: string;
    branches: Array<{
      name: string;
      slug: string;
      addressLine: string;
      ward?: string;
      district: string;
      city: string;
      latitude: number;
      longitude: number;
      autoConfirmBookings: boolean;
      slotIntervalMinutes: number;
      staff: Array<{
        displayName: string;
        title: string;
        dayOff: number;
        portfolioUrls: Array<{ url: string; caption: string }>;
      }>;
    }>;
    categories: Array<{
      name: string;
      services: Array<{
        name: string;
        description: string;
        durationMinutes: number;
        priceAmount: number;
      }>;
    }>;
    vouchers: Array<{
      code: string;
      title: string;
      description: string;
      discountType: VoucherDiscountType;
      discountValue: number;
      maxDiscountAmount?: number;
      minOrderAmount: number;
    }>;
    reviews: Array<{
      bookingCode: string;
      reviewerId: string;
      branchIdx: number;
      staffIdx: number;
      daysAgo: number;
      branchRating: number;
      staffRating: number;
      comment: string;
      ownerReply?: string;
    }>;
  }

  const expandedShops: ExpandedShopSeed[] = [
    {
      ownerEmail: 'owner.hanoigentlemen@bookly.vn',
      ownerName: 'Nguyễn Quang Dũng',
      ownerPhone: '0981112201',
      name: 'Hanoi Gentlemen Barber',
      slug: 'hanoi-gentlemen-barber',
      category: BusinessCategory.BARBER_SHOP,
      description:
        'Hệ thống Barber Shop chuẩn phong cách quý ông Hà Nội — chuyên Skin Fade, Mohican Textured và cạo khăn nóng.',
      phone: '02438551122',
      email: 'booking@hanoigentlemen.vn',
      coverUrl:
        'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?w=1200&q=85',
      branches: [
        {
          name: 'Hanoi Gentlemen — Thanh Xuân',
          slug: 'thanh-xuan',
          addressLine: '216 Nguyễn Xiển',
          ward: 'Phường Hạ Đình',
          district: 'Thanh Xuân',
          city: 'Hà Nội',
          latitude: 20.9856,
          longitude: 105.8065,
          autoConfirmBookings: true,
          slotIntervalMinutes: 15,
          staff: [
            {
              displayName: 'Hoàng Long Master',
              title: 'Master Barber',
              dayOff: 2,
              portfolioUrls: [
                {
                  url: 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?w=600&q=80',
                  caption: 'Low Drop Fade chuẩn form',
                },
                {
                  url: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=600&q=80',
                  caption: 'Side Part 7/3 lịch lãm',
                },
              ],
            },
            {
              displayName: 'Đức Mạnh',
              title: 'Senior Barber',
              dayOff: 3,
              portfolioUrls: [
                {
                  url: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=600&q=80',
                  caption: 'Textured Crop gọn nhẹ mùa hè',
                },
              ],
            },
          ],
        },
        {
          name: 'Hanoi Gentlemen — Hoàn Kiếm',
          slug: 'hoan-kiem',
          addressLine: '64 Hàng Bông',
          ward: 'Phường Hàng Bông',
          district: 'Hoàn Kiếm',
          city: 'Hà Nội',
          latitude: 21.0294,
          longitude: 105.8476,
          autoConfirmBookings: true,
          slotIntervalMinutes: 15,
          staff: [
            {
              displayName: 'Tuấn Anh Barber',
              title: 'Head Barber',
              dayOff: 1,
              portfolioUrls: [
                {
                  url: 'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?w=600&q=80',
                  caption: 'Pompadour cổ điển phố cổ',
                },
              ],
            },
          ],
        },
      ],
      categories: [
        {
          name: 'Cắt & Tạo kiểu',
          services: [
            {
              name: 'Combo Cắt Skin Fade + Gội xả',
              description: 'Tư vấn dáng tóc, fade sắc nét, gội mát và vuốt sáp.',
              durationMinutes: 35,
              priceAmount: 130_000,
            },
            {
              name: 'Cắt Mohican / Textured Crop',
              description: 'Tạo độ phồng tự nhiên dễ vuốt hằng ngày.',
              durationMinutes: 30,
              priceAmount: 110_000,
            },
            {
              name: 'Uốn Premlock / Con sâu',
              description: 'Uốn tạo texture hiện đại giữ nếp 2–3 tháng.',
              durationMinutes: 90,
              priceAmount: 420_000,
            },
          ],
        },
        {
          name: 'Chăm sóc quý ông',
          services: [
            {
              name: 'Cạo râu khăn nóng tinh dầu',
              description: 'Ủ khăn nóng, tạo bọt cạo êm ái và dưỡng ẩm sau cạo.',
              durationMinutes: 20,
              priceAmount: 70_000,
            },
            {
              name: 'Gội đầu thư giãn + Đắp mặt nạ',
              description: 'Massage cổ vai gáy 20 phút kèm mặt nạ cấp ẩm.',
              durationMinutes: 25,
              priceAmount: 80_000,
            },
          ],
        },
      ],
      vouchers: [
        {
          code: 'HN20',
          title: 'Giảm 20% khách mới tại Hà Nội',
          description: 'Giảm 20% tối đa 50.000đ cho đơn từ 100.000đ.',
          discountType: VoucherDiscountType.PERCENTAGE,
          discountValue: 20,
          maxDiscountAmount: 50_000,
          minOrderAmount: 100_000,
        },
        {
          code: 'THANHXUAN35K',
          title: 'Giảm trực tiếp 35.000đ hóa đơn từ 180K',
          description: 'Áp dụng cho mọi dịch vụ cắt và chăm sóc.',
          discountType: VoucherDiscountType.FIXED_AMOUNT,
          discountValue: 35_000,
          minOrderAmount: 180_000,
        },
      ],
      reviews: [
        {
          bookingCode: 'BK-SEED-HN01',
          reviewerId: reviewer3.id,
          branchIdx: 0,
          staffIdx: 0,
          daysAgo: 6,
          branchRating: 5,
          staffRating: 5,
          comment:
            'Gần nhà ở Thanh Liệt qua Nguyễn Xiển cực tiện! Anh Hoàng Long cắt fade rất đều tay, không gian mát mẻ.',
          ownerReply: 'Cảm ơn anh Huy đã ghé Hanoi Gentlemen Thanh Xuân nhé!',
        },
        {
          bookingCode: 'BK-SEED-HN02',
          reviewerId: customer.id,
          branchIdx: 1,
          staffIdx: 0,
          daysAgo: 3,
          branchRating: 5,
          staffRating: 5,
          comment: 'Cơ sở Hàng Bông decor chất, đặt trên Bookly tới cắt luôn không phải chờ.',
        },
      ],
    },
    {
      ownerEmail: 'owner.sorahair@bookly.vn',
      ownerName: 'Phạm Thu Hà',
      ownerPhone: '0982223302',
      name: 'Sora Hair Atelier',
      slug: 'sora-hair-atelier',
      category: BusinessCategory.HAIR_SALON,
      description:
        'Hair Salon thiết kế tóc nữ phong cách Nhật – Hàn: cắt Layer bay bổng, uốn sóng lơi và nhuộm Balayage.',
      phone: '02437952244',
      email: 'hello@sorahair.vn',
      coverUrl:
        'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=1200&q=85',
      branches: [
        {
          name: 'Sora Hair — Cầu Giấy',
          slug: 'cau-giay',
          addressLine: '92 Trần Thái Tông',
          ward: 'Phường Dịch Vọng Hậu',
          district: 'Cầu Giấy',
          city: 'Hà Nội',
          latitude: 21.0308,
          longitude: 105.7885,
          autoConfirmBookings: true,
          slotIntervalMinutes: 30,
          staff: [
            {
              displayName: 'Stylist Minh Thư',
              title: 'Art Director',
              dayOff: 1,
              portfolioUrls: [
                {
                  url: 'https://images.unsplash.com/photo-1562322140-8baeececf3df?w=600&q=80',
                  caption: 'Layer sóng lơi Hàn Quốc',
                },
                {
                  url: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=600&q=80',
                  caption: 'Nhuộm nâu trà sữa không tẩy',
                },
              ],
            },
            {
              displayName: 'Stylist Gia Bảo',
              title: 'Color Specialist',
              dayOff: 4,
              portfolioUrls: [
                {
                  url: 'https://images.unsplash.com/photo-1595476108010-b4d1f102b1b1?w=600&q=80',
                  caption: 'Balayage ánh khói mượt bóng',
                },
              ],
            },
          ],
        },
      ],
      categories: [
        {
          name: 'Thiết kế & Tạo kiểu',
          services: [
            {
              name: 'Cắt Layer Nhật Bản thiết kế',
              description: 'Tư vấn theo tỉ lệ khuôn mặt, gội sạch và sấy tạo phồng.',
              durationMinutes: 45,
              priceAmount: 280_000,
            },
            {
              name: 'Uốn sóng lơi phục hồi Collagen',
              description: 'Thuốc uốn cao cấp ít hư tổn, giữ sóng tự nhiên bồng bềnh.',
              durationMinutes: 120,
              priceAmount: 950_000,
            },
            {
              name: 'Nhuộm màu thời trang + Phủ bóng',
              description: 'Màu lên chuẩn sắc kèm hấp phục hồi Keratin.',
              durationMinutes: 120,
              priceAmount: 890_000,
            },
          ],
        },
      ],
      vouchers: [
        {
          code: 'SORA150K',
          title: 'Giảm 150.000đ dịch vụ Uốn / Nhuộm',
          description: 'Áp dụng cho hóa đơn từ 700.000đ tại Sora Hair Cầu Giấy.',
          discountType: VoucherDiscountType.FIXED_AMOUNT,
          discountValue: 150_000,
          minOrderAmount: 700_000,
        },
      ],
      reviews: [
        {
          bookingCode: 'BK-SEED-SR01',
          reviewerId: reviewer4.id,
          branchIdx: 0,
          staffIdx: 0,
          daysAgo: 4,
          branchRating: 5,
          staffRating: 5,
          comment:
            'Chị Minh Thư cắt layer siêu ưng, nhuộm nâu trà sữa lên màu rất trong và tóc vẫn mềm mượt.',
          ownerReply: 'Sora Hair cảm ơn Ngọc Linh nhiều lắm ạ!',
        },
      ],
    },
    {
      ownerEmail: 'owner.ironblade@bookly.vn',
      ownerName: 'Bùi Hải Đăng',
      ownerPhone: '0983334403',
      name: 'Iron & Blade Barbershop',
      slug: 'iron-blade-barbershop',
      category: BusinessCategory.BARBER_SHOP,
      description:
        'Barbershop phong cách công nghiệp Mỹ ngay trung tâm Đống Đa — chuyên Taper Fade, Buzz Cut và tỉa râu.',
      phone: '02435148899',
      email: 'contact@ironblade.vn',
      coverUrl:
        'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=1200&q=85',
      branches: [
        {
          name: 'Iron & Blade — Đống Đa',
          slug: 'dong-da',
          addressLine: '148 Thái Hà',
          ward: 'Phường Trung Liệt',
          district: 'Đống Đa',
          city: 'Hà Nội',
          latitude: 21.0119,
          longitude: 105.8224,
          autoConfirmBookings: true,
          slotIntervalMinutes: 15,
          staff: [
            {
              displayName: 'Hải Đăng Barber',
              title: 'Founder & Master',
              dayOff: 1,
              portfolioUrls: [
                {
                  url: 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?w=600&q=80',
                  caption: 'High Skin Fade + Line up',
                },
              ],
            },
            {
              displayName: 'Trung Kiên',
              title: 'Barber',
              dayOff: 5,
              portfolioUrls: [],
            },
          ],
        },
      ],
      categories: [
        {
          name: 'Dịch vụ Barber',
          services: [
            {
              name: 'Cắt Fade Mỹ + Vuốt sáp',
              description: 'Cắt fade chuyển tầng mượt mà, cạo viền sắc nét.',
              durationMinutes: 30,
              priceAmount: 120_000,
            },
            {
              name: 'Combo Full Grooming 5 bước',
              description: 'Cắt tóc, cạo râu khăn nóng, gội massage và xịt dưỡng.',
              durationMinutes: 50,
              priceAmount: 190_000,
            },
          ],
        },
      ],
      vouchers: [
        {
          code: 'IRON25K',
          title: 'Giảm 25.000đ đặt lịch online',
          description: 'Áp dụng cho hóa đơn từ 120.000đ tại Iron & Blade.',
          discountType: VoucherDiscountType.FIXED_AMOUNT,
          discountValue: 25_000,
          minOrderAmount: 120_000,
        },
      ],
      reviews: [
        {
          bookingCode: 'BK-SEED-IB01',
          reviewerId: reviewer3.id,
          branchIdx: 0,
          staffIdx: 0,
          daysAgo: 8,
          branchRating: 5,
          staffRating: 5,
          comment: 'Nhạc hay, thợ cắt kỹ, combo 5 bước rất đáng tiền.',
        },
      ],
    },
    {
      ownerEmail: 'owner.maysalon@bookly.vn',
      ownerName: 'Đặng Bảo Châu',
      ownerPhone: '0984445504',
      name: 'Mây Salon & Grooming',
      slug: 'may-salon-grooming',
      category: BusinessCategory.BOTH,
      description:
        'Không gian làm tóc Unisex & gội đầu thảo mộc thư giãn ven Hồ Tây — phục vụ cả nam và nữ.',
      phone: '02437186677',
      email: 'hi@maysalon.vn',
      coverUrl:
        'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=1200&q=85',
      branches: [
        {
          name: 'Mây Salon — Tây Hồ',
          slug: 'tay-ho',
          addressLine: '54 Xuân Diệu',
          ward: 'Phường Quảng An',
          district: 'Tây Hồ',
          city: 'Hà Nội',
          latitude: 21.0642,
          longitude: 105.8258,
          autoConfirmBookings: true,
          slotIntervalMinutes: 30,
          staff: [
            {
              displayName: 'Bảo Châu Stylist',
              title: 'Creative Stylist',
              dayOff: 2,
              portfolioUrls: [
                {
                  url: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=600&q=80',
                  caption: 'Tóc bob layer tối giản',
                },
              ],
            },
            {
              displayName: 'Nhật Minh',
              title: 'Senior Stylist',
              dayOff: 3,
              portfolioUrls: [],
            },
          ],
        },
      ],
      categories: [
        {
          name: 'Tóc & Thảo mộc',
          services: [
            {
              name: 'Cắt thiết kế Unisex',
              description: 'Thiết kế dáng tóc hiện đại cho nam và nữ.',
              durationMinutes: 45,
              priceAmount: 220_000,
            },
            {
              name: 'Gội đầu dưỡng sinh thảo mộc 45p',
              description: 'Nước gội bồ kết thảo dược, bấm huyệt đầu vai cổ.',
              durationMinutes: 45,
              priceAmount: 180_000,
            },
          ],
        },
      ],
      vouchers: [
        {
          code: 'MAY15',
          title: 'Ưu đãi 15% thư giãn cuối tuần',
          description: 'Giảm 15% tối đa 60.000đ cho đơn từ 150.000đ.',
          discountType: VoucherDiscountType.PERCENTAGE,
          discountValue: 15,
          maxDiscountAmount: 60_000,
          minOrderAmount: 150_000,
        },
      ],
      reviews: [
        {
          bookingCode: 'BK-SEED-MY01',
          reviewerId: reviewer4.id,
          branchIdx: 0,
          staffIdx: 0,
          daysAgo: 2,
          branchRating: 5,
          staffRating: 5,
          comment: 'Gội thảo mộc thơm dịu, view Tây Hồ yên tĩnh cực chill.',
        },
      ],
    },
    {
      ownerEmail: 'owner.craftbarber@bookly.vn',
      ownerName: 'Võ Hoàng Phúc',
      ownerPhone: '0905556605',
      name: 'The Craft Barber House',
      slug: 'the-craft-barber-house',
      category: BusinessCategory.BARBER_SHOP,
      description:
        'Bespoke Barber House tại Quận 3 — kết hợp cắt thủ công tỉ mỉ, cạo râu truyền thống và cafe specialty.',
      phone: '02839305566',
      email: 'booking@craftbarber.vn',
      coverUrl:
        'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=1200&q=85',
      branches: [
        {
          name: 'The Craft — Quận 3',
          slug: 'quan-3',
          addressLine: '214 Võ Văn Tần',
          ward: 'Phường 5',
          district: 'Quận 3',
          city: 'TP. Hồ Chí Minh',
          latitude: 10.7755,
          longitude: 106.6897,
          autoConfirmBookings: true,
          slotIntervalMinutes: 15,
          staff: [
            {
              displayName: 'Hoàng Phúc',
              title: 'Master Barber',
              dayOff: 1,
              portfolioUrls: [
                {
                  url: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=600&q=80',
                  caption: 'Executive Contour Cut',
                },
              ],
            },
            {
              displayName: 'Thành Đạt',
              title: 'Senior Barber',
              dayOff: 4,
              portfolioUrls: [],
            },
          ],
        },
      ],
      categories: [
        {
          name: 'Bespoke Barbering',
          services: [
            {
              name: 'The Craft Signature Cut',
              description: 'Cắt kéo + fade thủ công, gội xả, sấy tạo kiểu & cafe miễn phí.',
              durationMinutes: 40,
              priceAmount: 170_000,
            },
            {
              name: 'Uốn xoăn tự nhiên nam',
              description: 'Tạo độ bồng bềnh nhẹ nhàng cho tóc mỏng.',
              durationMinutes: 80,
              priceAmount: 380_000,
            },
          ],
        },
      ],
      vouchers: [
        {
          code: 'CRAFT40K',
          title: 'Giảm 40.000đ trải nghiệm Quận 3',
          description: 'Áp dụng cho hóa đơn từ 160.000đ.',
          discountType: VoucherDiscountType.FIXED_AMOUNT,
          discountValue: 40_000,
          minOrderAmount: 160_000,
        },
      ],
      reviews: [
        {
          bookingCode: 'BK-SEED-CR01',
          reviewerId: customer.id,
          branchIdx: 0,
          staffIdx: 0,
          daysAgo: 7,
          branchRating: 5,
          staffRating: 5,
          comment: 'Không gian cực sang, có cả cafe pour-over trong lúc chờ.',
        },
      ],
    },
    {
      ownerEmail: 'owner.kanso@bookly.vn',
      ownerName: 'Trương Mỹ Duyên',
      ownerPhone: '0906667706',
      name: 'Kanso Hair & Headspa',
      slug: 'kanso-hair-headspa',
      category: BusinessCategory.BOTH,
      description:
        'Salon tóc tối giản phong cách Nhật Bản kết hợp Headspa chăm sóc da đầu chuyên sâu tại Phú Nhuận.',
      phone: '02835178899',
      email: 'hello@kansohair.vn',
      coverUrl:
        'https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?w=1200&q=85',
      branches: [
        {
          name: 'Kanso — Phú Nhuận',
          slug: 'phu-nhuan',
          addressLine: '168 Phan Xích Long',
          ward: 'Phường 2',
          district: 'Phú Nhuận',
          city: 'TP. Hồ Chí Minh',
          latitude: 10.7995,
          longitude: 106.6889,
          autoConfirmBookings: true,
          slotIntervalMinutes: 30,
          staff: [
            {
              displayName: 'Mỹ Duyên',
              title: 'Head Stylist',
              dayOff: 2,
              portfolioUrls: [
                {
                  url: 'https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?w=600&q=80',
                  caption: 'Japanese Soft Layer',
                },
              ],
            },
          ],
        },
      ],
      categories: [
        {
          name: 'Hair & Headspa',
          services: [
            {
              name: 'Cắt tạo kiểu Nhật Bản',
              description: 'Tư vấn form tóc dễ chăm tại nhà cho nam & nữ.',
              durationMinutes: 45,
              priceAmount: 240_000,
            },
            {
              name: 'Japanese Headspa Detox 60p',
              description: 'Soi da đầu, thải độc nang tóc và massage thư giãn sâu.',
              durationMinutes: 60,
              priceAmount: 350_000,
            },
          ],
        },
      ],
      vouchers: [
        {
          code: 'KANSO20',
          title: 'Giảm 20% trải nghiệm Headspa',
          description: 'Giảm 20% tối đa 80.000đ cho đơn từ 200.000đ.',
          discountType: VoucherDiscountType.PERCENTAGE,
          discountValue: 20,
          maxDiscountAmount: 80_000,
          minOrderAmount: 200_000,
        },
      ],
      reviews: [
        {
          bookingCode: 'BK-SEED-KS01',
          reviewerId: customer2.id,
          branchIdx: 0,
          staffIdx: 0,
          daysAgo: 5,
          branchRating: 5,
          staffRating: 5,
          comment: 'Headspa 60 phút xong nhẹ cả đầu, nhân viên siêu nhẹ nhàng.',
        },
      ],
    },
    {
      ownerEmail: 'owner.songhan@bookly.vn',
      ownerName: 'Huỳnh Quốc Bảo',
      ownerPhone: '0907778807',
      name: 'Sông Hàn Barber Club',
      slug: 'song-han-barber-club',
      category: BusinessCategory.BARBER_SHOP,
      description:
        'Barber Club view sông Hàn trung tâm Hải Châu — cắt nhanh chuẩn form, gội massage đá nóng.',
      phone: '02363889900',
      email: 'hello@songhanbarber.vn',
      coverUrl:
        'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?w=1200&q=85',
      branches: [
        {
          name: 'Sông Hàn Barber — Hải Châu',
          slug: 'hai-chau',
          addressLine: '112 Bạch Đằng',
          ward: 'Phường Hải Châu 1',
          district: 'Hải Châu',
          city: 'Đà Nẵng',
          latitude: 16.0678,
          longitude: 108.2242,
          autoConfirmBookings: true,
          slotIntervalMinutes: 15,
          staff: [
            {
              displayName: 'Quốc Bảo Barber',
              title: 'Senior Barber',
              dayOff: 2,
              portfolioUrls: [],
            },
          ],
        },
      ],
      categories: [
        {
          name: 'Cắt & Thư giãn',
          services: [
            {
              name: 'Cắt Skin Fade Đà Nẵng',
              description: 'Cắt fade hiện đại, gội sạch và sấy tạo kiểu.',
              durationMinutes: 30,
              priceAmount: 100_000,
            },
            {
              name: 'Gội đầu massage đá nóng',
              description: 'Thư giãn cổ vai gáy bằng đá nóng 25 phút.',
              durationMinutes: 25,
              priceAmount: 75_000,
            },
          ],
        },
      ],
      vouchers: [
        {
          code: 'DN30K',
          title: 'Ưu đãi khách Đà Nẵng giảm 30.000đ',
          description: 'Áp dụng cho hóa đơn từ 100.000đ.',
          discountType: VoucherDiscountType.FIXED_AMOUNT,
          discountValue: 30_000,
          minOrderAmount: 100_000,
        },
      ],
      reviews: [
        {
          bookingCode: 'BK-SEED-DN01',
          reviewerId: reviewer3.id,
          branchIdx: 0,
          staffIdx: 0,
          daysAgo: 6,
          branchRating: 5,
          staffRating: 5,
          comment: 'Đi công tác Đà Nẵng ghé cắt rất ưng, giá hợp lý.',
        },
      ],
    },
    {
      ownerEmail: 'owner.auradn@bookly.vn',
      ownerName: 'Trần Thảo Nguyên',
      ownerPhone: '0908889908',
      name: 'Aura Hair Lab Đà Nẵng',
      slug: 'aura-hair-lab-da-nang',
      category: BusinessCategory.HAIR_SALON,
      description:
        'Hair Salon hiện đại gần biển Mỹ Khê chuyên phục hồi Olaplex, nhuộm thời trang và tạo kiểu dự tiệc.',
      phone: '02363991122',
      email: 'booking@aurahair.vn',
      coverUrl:
        'https://images.unsplash.com/photo-1595476108010-b4d1f102b1b1?w=1200&q=85',
      branches: [
        {
          name: 'Aura Hair Lab — Sơn Trà',
          slug: 'son-tra',
          addressLine: '286 Võ Nguyên Giáp',
          ward: 'Phường Phước Mỹ',
          district: 'Sơn Trà',
          city: 'Đà Nẵng',
          latitude: 16.0612,
          longitude: 108.2456,
          autoConfirmBookings: true,
          slotIntervalMinutes: 30,
          staff: [
            {
              displayName: 'Thảo Nguyên',
              title: 'Lead Stylist',
              dayOff: 1,
              portfolioUrls: [],
            },
          ],
        },
      ],
      categories: [
        {
          name: 'Thiết kế & Phục hồi',
          services: [
            {
              name: 'Cắt tạo kiểu nữ + Sấy phồng',
              description: 'Thiết kế hợp gương mặt, gội dưỡng mềm mượt.',
              durationMinutes: 45,
              priceAmount: 220_000,
            },
            {
              name: 'Phục hồi Olaplex chuyên sâu',
              description: 'Tái tạo liên kết tóc hư tổn do tẩy nhuộm.',
              durationMinutes: 60,
              priceAmount: 550_000,
            },
          ],
        },
      ],
      vouchers: [
        {
          code: 'AURA100K',
          title: 'Giảm 100.000đ liệu trình phục hồi',
          description: 'Áp dụng cho hóa đơn từ 450.000đ.',
          discountType: VoucherDiscountType.FIXED_AMOUNT,
          discountValue: 100_000,
          minOrderAmount: 450_000,
        },
      ],
      reviews: [
        {
          bookingCode: 'BK-SEED-AU01',
          reviewerId: reviewer4.id,
          branchIdx: 0,
          staffIdx: 0,
          daysAgo: 3,
          branchRating: 5,
          staffRating: 5,
          comment: 'Salon đẹp sáng sủa, phục hồi Olaplex tóc mềm thấy rõ.',
        },
      ],
    },
  ];

  const seededBusinessSlugs = [barberBiz.slug, salonBiz.slug];
  let hanoiGentlemenBizId: string | null = null;

  for (const shop of expandedShops) {
    const owner = await ensureUser({
      email: shop.ownerEmail,
      password: 'Owner1234!',
      fullName: shop.ownerName,
      phone: shop.ownerPhone,
    });

    let biz = await prisma.business.findFirst({
      where: { slug: shop.slug, deletedAt: null },
    });
    if (!biz) {
      biz = await prisma.business.create({
        data: {
          ownerId: owner.id,
          name: shop.name,
          slug: shop.slug,
          category: shop.category,
          description: shop.description,
          phone: shop.phone,
          email: shop.email,
          coverUrl: shop.coverUrl,
          status: BusinessStatus.ACTIVE,
        },
      });
    } else if (!biz.coverUrl) {
      biz = await prisma.business.update({
        where: { id: biz.id },
        data: { coverUrl: shop.coverUrl },
      });
    }

    if (shop.slug === 'hanoi-gentlemen-barber') {
      hanoiGentlemenBizId = biz.id;
    }
    seededBusinessSlugs.push(biz.slug);

    await prisma.businessMember.upsert({
      where: {
        businessId_userId: { businessId: biz.id, userId: owner.id },
      },
      create: {
        businessId: biz.id,
        userId: owner.id,
        role: BusinessMemberRole.OWNER,
      },
      update: { isActive: true, role: BusinessMemberRole.OWNER },
    });

    const createdServices: Array<{
      id: string;
      name: string;
      durationMinutes: number;
      priceAmount: number;
    }> = [];

    for (let cIdx = 0; cIdx < shop.categories.length; cIdx += 1) {
      const catDef = shop.categories[cIdx];
      let cat = await prisma.serviceCategory.findFirst({
        where: { businessId: biz.id, name: catDef.name, deletedAt: null },
      });
      if (!cat) {
        cat = await prisma.serviceCategory.create({
          data: { businessId: biz.id, name: catDef.name, sortOrder: cIdx + 1 },
        });
      }
      for (let sIdx = 0; sIdx < catDef.services.length; sIdx += 1) {
        const svcDef = catDef.services[sIdx];
        const svc = await ensureService(biz.id, cat.id, {
          name: svcDef.name,
          description: svcDef.description,
          durationMinutes: svcDef.durationMinutes,
          priceAmount: svcDef.priceAmount,
          sortOrder: sIdx + 1,
        });
        createdServices.push({
          id: svc.id,
          name: svc.name,
          durationMinutes: svc.durationMinutes,
          priceAmount: svc.priceAmount,
        });
      }
    }

    const createdBranches: Array<{
      id: string;
      staffIds: string[];
    }> = [];

    for (const brDef of shop.branches) {
      let br = await prisma.branch.findFirst({
        where: { businessId: biz.id, slug: brDef.slug, deletedAt: null },
      });
      if (!br) {
        br = await prisma.branch.create({
          data: {
            businessId: biz.id,
            name: brDef.name,
            slug: brDef.slug,
            phone: shop.phone,
            addressLine: brDef.addressLine,
            ward: brDef.ward ?? null,
            district: brDef.district,
            city: brDef.city,
            latitude: brDef.latitude,
            longitude: brDef.longitude,
            timezone: 'Asia/Ho_Chi_Minh',
            currency: 'VND',
            slotIntervalMinutes: brDef.slotIntervalMinutes,
            defaultBufferMinutes: 5,
            autoConfirmBookings: brDef.autoConfirmBookings,
          },
        });
      }
      await ensureOperatingHours(br.id);

      for (const svc of createdServices) {
        await prisma.branchService.upsert({
          where: { branchId_serviceId: { branchId: br.id, serviceId: svc.id } },
          create: { branchId: br.id, serviceId: svc.id, isAvailable: true },
          update: { isAvailable: true },
        });
      }

      const staffIds: string[] = [];
      for (const stDef of brDef.staff) {
        const st = await ensureStaff({
          businessId: biz.id,
          branchId: br.id,
          displayName: stDef.displayName,
          title: stDef.title,
        });
        staffIds.push(st.id);
        await ensureStaffSchedules(st.id, stDef.dayOff);

        for (const svc of createdServices) {
          await prisma.staffService.upsert({
            where: { staffId_serviceId: { staffId: st.id, serviceId: svc.id } },
            create: { staffId: st.id, serviceId: svc.id },
            update: {},
          });
        }

        for (let pIdx = 0; pIdx < stDef.portfolioUrls.length; pIdx += 1) {
          const p = stDef.portfolioUrls[pIdx];
          const exists = await prisma.staffPortfolioImage.findFirst({
            where: { staffId: st.id, url: p.url },
          });
          if (!exists) {
            await prisma.staffPortfolioImage.create({
              data: {
                staffId: st.id,
                url: p.url,
                caption: p.caption,
                sortOrder: pIdx,
              },
            });
          }
        }
      }

      createdBranches.push({ id: br.id, staffIds });
    }

    for (const vDef of shop.vouchers) {
      await prisma.voucher.upsert({
        where: { businessId_code: { businessId: biz.id, code: vDef.code } },
        create: {
          businessId: biz.id,
          code: vDef.code,
          title: vDef.title,
          description: vDef.description,
          discountType: vDef.discountType,
          discountValue: vDef.discountValue,
          maxDiscountAmount: vDef.maxDiscountAmount ?? null,
          minOrderAmount: vDef.minOrderAmount,
          usageLimit: 100,
          startsAt: voucherStart,
          expiresAt: voucherEnd,
          isActive: true,
        },
        update: { isActive: true, expiresAt: voucherEnd },
      });
    }

    for (const rev of shop.reviews) {
      const targetBranch = createdBranches[rev.branchIdx];
      const targetStaffId = targetBranch?.staffIds[rev.staffIdx];
      const primaryService = createdServices[0];
      if (!targetBranch || !targetStaffId || !primaryService) continue;

      await ensureCompletedBookingWithReview({
        bookingCode: rev.bookingCode,
        businessId: biz.id,
        branchId: targetBranch.id,
        staffId: targetStaffId,
        customerId: rev.reviewerId,
        service: primaryService,
        daysAgo: rev.daysAgo,
        branchRating: rev.branchRating,
        staffRating: rev.staffRating,
        comment: rev.comment,
        ownerReply: rev.ownerReply,
      });
    }

    // Sync denormalized rating metrics for every branch, staff, and business
    for (const br of createdBranches) {
      const bAgg = await prisma.review.aggregate({
        where: { branchId: br.id },
        _avg: { branchRating: true },
        _count: { id: true },
      });
      await prisma.branch.update({
        where: { id: br.id },
        data: {
          ratingAvg: bAgg._avg.branchRating ?? 0,
          reviewCount: bAgg._count.id,
        },
      });
      for (const sId of br.staffIds) {
        const sAgg = await prisma.review.aggregate({
          where: { staffId: sId },
          _avg: { staffRating: true },
          _count: { id: true },
        });
        await prisma.staff.update({
          where: { id: sId },
          data: {
            ratingAvg: sAgg._avg.staffRating ?? 0,
            reviewCount: sAgg._count.id,
          },
        });
      }
    }

    const bizAgg = await prisma.review.aggregate({
      where: { businessId: biz.id },
      _avg: { branchRating: true },
      _count: { id: true },
    });
    await prisma.business.update({
      where: { id: biz.id },
      data: {
        ratingAvg: bizAgg._avg.branchRating ?? 0,
        reviewCount: bizAgg._count.id,
      },
    });
  }

  // Give customer a 2nd Loyalty Card in Hanoi (4/5 stamps — 1 visit away from reward!)
  if (hanoiGentlemenBizId) {
    const existingHnLoyalty = await prisma.loyaltyAccount.findUnique({
      where: {
        userId_businessId: {
          userId: customer.id,
          businessId: hanoiGentlemenBizId,
        },
      },
    });
    if (!existingHnLoyalty) {
      await prisma.loyaltyAccount.create({
        data: {
          userId: customer.id,
          businessId: hanoiGentlemenBizId,
          stampsCount: 4,
          lifetimeStamps: 4,
          pointsBalance: 62,
          transactions: {
            create: [
              {
                stampsDelta: 4,
                pointsDelta: 62,
                reason: 'Tích tem 4 lượt cắt tại Hanoi Gentlemen Barber',
              },
            ],
          },
        },
      });
    }
  }

  // 6. Seed Mobile Completeness Pack: Style Profile, Photo Reviews, Service Packages & Chat
  if (!customer.hairType) {
    await prisma.user.update({
      where: { id: customer.id },
      data: {
        hairType: 'Tóc dày, hơi xoăn nhẹ',
        styleNote:
          'Ưa thích Mid Skin Fade 0.5mm hai bên, giữ phần mái dài 6cm dễ vuốt Side Part.',
        allergyNote: 'Da đầu nhạy cảm, hạn chế dầu gội bạc hà quá mạnh',
      },
    });
  }

  // Attach curated photos to seeded reviews that don't have photos yet
  const sampleReviewPhotos = [
    [
      'https://images.unsplash.com/photo-1621605815971-fbc98d665033?w=700&q=80',
      'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=700&q=80',
    ],
    [
      'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=700&q=80',
    ],
    [
      'https://images.unsplash.com/photo-1562322140-8baeececf3df?w=700&q=80',
      'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=700&q=80',
    ],
  ];
  const reviewsWithoutPhotos = await prisma.review.findMany({
    where: { photosCount: 0 },
    orderBy: { createdAt: 'asc' },
    take: 24,
  });
  for (let i = 0; i < reviewsWithoutPhotos.length; i++) {
    // Give ~65% of seeded reviews photos so both "Tất cả" and "Có ảnh" look authentic
    if (i % 3 === 2) continue;
    const photos = sampleReviewPhotos[i % sampleReviewPhotos.length];
    await prisma.review.update({
      where: { id: reviewsWithoutPhotos[i].id },
      data: {
        photoUrls: photos,
        photosCount: photos.length,
      },
    });
  }

  // Seed Service Packages across all active businesses
  const allBusinesses = await prisma.business.findMany({
    where: { deletedAt: null },
    select: { id: true, name: true, category: true, slug: true },
  });
  const seededPackagesByBizId = new Map<string, string>();
  for (const biz of allBusinesses) {
    const existingCount = await prisma.servicePackage.count({
      where: { businessId: biz.id },
    });
    if (existingCount === 0) {
      const isSalon = biz.category === BusinessCategory.HAIR_SALON;
      const pkg1 = await prisma.servicePackage.create({
        data: {
          businessId: biz.id,
          name: isSalon
            ? 'Gói 5 buổi Cắt & Gội Phục hồi'
            : 'Thẻ 5 lượt Cắt Fade & Gội VIP',
          description: isSalon
            ? 'Tiết kiệm 22% cho 5 lần chăm sóc tóc toàn diện tại mọi chi nhánh.'
            : 'Tiết kiệm hơn 20% — áp dụng cho mọi dịch vụ cắt & tạo kiểu trong 6 tháng.',
          totalSessions: 5,
          priceAmount: isSalon ? 1_190_000 : 590_000,
          originalPriceAmount: isSalon ? 1_500_000 : 750_000,
          validityDays: 180,
          sortOrder: 0,
        },
      });
      await prisma.servicePackage.create({
        data: {
          businessId: biz.id,
          name: isSalon
            ? 'Liệu trình 8 buổi Gội Dưỡng Sinh'
            : 'Combo 10 lượt Gội Massage Thư Giãn',
          description:
            'Giải tỏa căng thẳng mỗi tuần với tinh dầu thảo mộc & massage cổ vai gáy.',
          totalSessions: isSalon ? 8 : 10,
          priceAmount: isSalon ? 1_450_000 : 790_000,
          originalPriceAmount: isSalon ? 1_920_000 : 1_000_000,
          validityDays: 240,
          sortOrder: 1,
        },
      });
      seededPackagesByBizId.set(biz.id, pkg1.id);
    } else {
      const firstPkg = await prisma.servicePackage.findFirst({
        where: { businessId: biz.id, isActive: true },
        orderBy: { sortOrder: 'asc' },
      });
      if (firstPkg) seededPackagesByBizId.set(biz.id, firstPkg.id);
    }
  }

  // Give demo customer 2 active Service Packages (Classic Saigon + Hanoi Gentlemen)
  const customerPackageTargets = [
    { bizId: barberBiz.id, used: 2 },
    ...(hanoiGentlemenBizId ? [{ bizId: hanoiGentlemenBizId, used: 1 }] : []),
  ];
  for (const target of customerPackageTargets) {
    const pkgId = seededPackagesByBizId.get(target.bizId);
    if (!pkgId) continue;
    const exists = await prisma.customerPackage.findFirst({
      where: { userId: customer.id, packageId: pkgId },
    });
    if (!exists) {
      const pkg = await prisma.servicePackage.findUnique({ where: { id: pkgId } });
      if (pkg) {
        await prisma.customerPackage.create({
          data: {
            userId: customer.id,
            businessId: pkg.businessId,
            packageId: pkg.id,
            packageNameSnapshot: pkg.name,
            totalSessions: pkg.totalSessions,
            usedSessions: target.used,
            remainingSessions: Math.max(0, pkg.totalSessions - target.used),
            pricePaidAmount: pkg.priceAmount,
            expiresAt: new Date(
              Date.now() + pkg.validityDays * 24 * 60 * 60 * 1000,
            ),
          },
        });
      }
    }
  }

  // Seed 2 welcoming 1-on-1 conversations for demo customer
  const chatBranches = await prisma.branch.findMany({
    where: {
      slug: { in: ['classic-saigon-quan-1', 'hanoi-gentlemen-thanh-xuan'] },
    },
    select: { id: true, businessId: true, name: true },
  });
  for (const br of chatBranches) {
    const existingConv = await prisma.conversation.findUnique({
      where: {
        branchId_customerId: { branchId: br.id, customerId: customer.id },
      },
    });
    if (!existingConv) {
      const welcomeText = `Chào bạn! ${br.name} luôn sẵn sàng tư vấn kiểu tóc hoặc hỗ trợ đổi khung giờ cho bạn.`;
      await prisma.conversation.create({
        data: {
          businessId: br.businessId,
          branchId: br.id,
          customerId: customer.id,
          lastMessageText: welcomeText,
          lastMessageAt: new Date(Date.now() - 15 * 60 * 1000),
          customerUnreadCount: 1,
          messages: {
            create: [
              {
                senderRole: 'SHOP',
                content: welcomeText,
                createdAt: new Date(Date.now() - 15 * 60 * 1000),
              },
            ],
          },
        },
      });
    }
  }

  // Seed realistic 14-day historical + upcoming bookings for Classic Saigon Barber
  // so Admin Analytics charts (daily spline trend, 7x4 peak-hours heatmap, staff leaderboard)
  // reflect rich, lifelike PostgreSQL data without any frontend mocks.
  const trendSeedRows: Array<{
    code: string;
    daysOffset: number; // negative = past, 0 = today, positive = tomorrow
    vnHour: number;
    branchId: string;
    staffId: string;
    customerId: string;
    service: { id: string; name: string; duration: number; price: number };
    status: BookingStatus;
    paymentStatus: PaymentStatus;
  }> = [
    { code: 'BK-TREND-01', daysOffset: -12, vnHour: 10, branchId: branchQ1.id, staffId: masterTuan.id, customerId: customer.id, service: { id: svcSkinFade.id, name: svcSkinFade.name, duration: 30, price: 180_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-02', daysOffset: -12, vnHour: 15, branchId: branchQ1.id, staffId: seniorHuy.id, customerId: customer2.id, service: { id: svcClassicCut.id, name: svcClassicCut.name, duration: 30, price: 120_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-03', daysOffset: -11, vnHour: 11, branchId: branchQ7.id, staffId: juniorKhang.id, customerId: customer.id, service: { id: svcSkinFade.id, name: svcSkinFade.name, duration: 40, price: 150_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-04', daysOffset: -11, vnHour: 18, branchId: branchQ1.id, staffId: masterTuan.id, customerId: customer2.id, service: { id: svcHotTowelShave.id, name: svcHotTowelShave.name, duration: 25, price: 110_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-05', daysOffset: -10, vnHour: 14, branchId: branchQ1.id, staffId: seniorHuy.id, customerId: customer.id, service: { id: svcSkinFade.id, name: svcSkinFade.name, duration: 30, price: 160_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-06', daysOffset: -10, vnHour: 19, branchId: branchQ7.id, staffId: juniorKhang.id, customerId: customer2.id, service: { id: svcRelaxWash.id, name: svcRelaxWash.name, duration: 20, price: 90_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-07', daysOffset: -8, vnHour: 10, branchId: branchQ1.id, staffId: masterTuan.id, customerId: customer2.id, service: { id: svcSkinFade.id, name: svcSkinFade.name, duration: 30, price: 180_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-08', daysOffset: -8, vnHour: 16, branchId: branchQ1.id, staffId: seniorHuy.id, customerId: customer.id, service: { id: svcClassicCut.id, name: svcClassicCut.name, duration: 30, price: 120_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-09', daysOffset: -8, vnHour: 18, branchId: branchQ7.id, staffId: juniorKhang.id, customerId: customer.id, service: { id: svcSkinFade.id, name: svcSkinFade.name, duration: 40, price: 150_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-10', daysOffset: -7, vnHour: 9, branchId: branchQ1.id, staffId: masterTuan.id, customerId: customer.id, service: { id: svcSkinFade.id, name: svcSkinFade.name, duration: 30, price: 180_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-11', daysOffset: -7, vnHour: 13, branchId: branchQ1.id, staffId: seniorHuy.id, customerId: customer2.id, service: { id: svcRelaxWash.id, name: svcRelaxWash.name, duration: 20, price: 90_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-12', daysOffset: -6, vnHour: 15, branchId: branchQ1.id, staffId: masterTuan.id, customerId: customer2.id, service: { id: svcSkinFade.id, name: svcSkinFade.name, duration: 30, price: 180_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-13', daysOffset: -6, vnHour: 19, branchId: branchQ7.id, staffId: juniorKhang.id, customerId: customer.id, service: { id: svcClassicCut.id, name: svcClassicCut.name, duration: 30, price: 110_000 }, status: BookingStatus.CANCELLED, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-TREND-14', daysOffset: -4, vnHour: 11, branchId: branchQ1.id, staffId: masterTuan.id, customerId: customer.id, service: { id: svcSkinFade.id, name: svcSkinFade.name, duration: 30, price: 180_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-15', daysOffset: -4, vnHour: 17, branchId: branchQ1.id, staffId: seniorHuy.id, customerId: customer2.id, service: { id: svcSkinFade.id, name: svcSkinFade.name, duration: 30, price: 160_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-16', daysOffset: -3, vnHour: 14, branchId: branchQ7.id, staffId: juniorKhang.id, customerId: customer.id, service: { id: svcSkinFade.id, name: svcSkinFade.name, duration: 40, price: 150_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-17', daysOffset: -3, vnHour: 18, branchId: branchQ1.id, staffId: masterTuan.id, customerId: customer2.id, service: { id: svcHotTowelShave.id, name: svcHotTowelShave.name, duration: 25, price: 110_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-18', daysOffset: -2, vnHour: 10, branchId: branchQ1.id, staffId: seniorHuy.id, customerId: customer.id, service: { id: svcSkinFade.id, name: svcSkinFade.name, duration: 30, price: 160_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-19', daysOffset: -2, vnHour: 16, branchId: branchQ1.id, staffId: masterTuan.id, customerId: customer2.id, service: { id: svcSkinFade.id, name: svcSkinFade.name, duration: 30, price: 180_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-20', daysOffset: -1, vnHour: 11, branchId: branchQ1.id, staffId: masterTuan.id, customerId: customer.id, service: { id: svcSkinFade.id, name: svcSkinFade.name, duration: 30, price: 180_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-21', daysOffset: -1, vnHour: 15, branchId: branchQ7.id, staffId: juniorKhang.id, customerId: customer2.id, service: { id: svcClassicCut.id, name: svcClassicCut.name, duration: 30, price: 110_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-22', daysOffset: -1, vnHour: 19, branchId: branchQ1.id, staffId: seniorHuy.id, customerId: customer.id, service: { id: svcRelaxWash.id, name: svcRelaxWash.name, duration: 20, price: 90_000 }, status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
    { code: 'BK-TREND-23', daysOffset: 0, vnHour: 14, branchId: branchQ1.id, staffId: masterTuan.id, customerId: customer.id, service: { id: svcSkinFade.id, name: svcSkinFade.name, duration: 30, price: 180_000 }, status: BookingStatus.CONFIRMED, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-TREND-24', daysOffset: 0, vnHour: 16, branchId: branchQ1.id, staffId: seniorHuy.id, customerId: customer2.id, service: { id: svcClassicCut.id, name: svcClassicCut.name, duration: 30, price: 120_000 }, status: BookingStatus.CONFIRMED, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-TREND-25', daysOffset: 0, vnHour: 18, branchId: branchQ7.id, staffId: juniorKhang.id, customerId: customer.id, service: { id: svcSkinFade.id, name: svcSkinFade.name, duration: 40, price: 150_000 }, status: BookingStatus.PENDING, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-TREND-26', daysOffset: 1, vnHour: 10, branchId: branchQ1.id, staffId: masterTuan.id, customerId: customer2.id, service: { id: svcSkinFade.id, name: svcSkinFade.name, duration: 30, price: 180_000 }, status: BookingStatus.CONFIRMED, paymentStatus: PaymentStatus.UNPAID },
  ];

  const todayVnMidnightUtc = new Date();
  todayVnMidnightUtc.setUTCHours(0, 0, 0, 0);

  for (const row of trendSeedRows) {
    const exists = await prisma.booking.findUnique({
      where: { bookingCode: row.code },
    });
    if (exists) continue;
    const startAt = new Date(
      todayVnMidnightUtc.getTime() +
        row.daysOffset * 24 * 60 * 60 * 1000 +
        (row.vnHour - 7) * 60 * 60 * 1000,
    );
    const endAt = new Date(startAt.getTime() + row.service.duration * 60 * 1000);
    await prisma.booking.create({
      data: {
        bookingCode: row.code,
        businessId: barberBiz.id,
        branchId: row.branchId,
        staffId: row.staffId,
        customerId: row.customerId,
        status: row.status,
        paymentMethod: PaymentMethod.PAY_AT_STORE,
        paymentStatus: row.paymentStatus,
        startAt,
        endAt,
        occupiedEndAt: endAt,
        totalDurationMinutes: row.service.duration,
        totalPriceAmount: row.service.price,
        currency: 'VND',
        cancelledAt: row.status === BookingStatus.CANCELLED ? startAt : null,
        items: {
          create: {
            serviceId: row.service.id,
            serviceNameSnapshot: row.service.name,
            durationMinutesSnapshot: row.service.duration,
            unitPriceSnapshot: row.service.price,
            sortOrder: 0,
          },
        },
      },
    });
  }

  // ============================================================================
  // 6. Rich Commercial Dataset Pack (16 Customers, 44 Bookings, 14 Reviews,
  //    7 Waitlist Entries, 10 Loyalty Accounts, 5 Chat Threads, Vouchers & Packages)
  // ============================================================================
  const richCustomerProfiles: Array<{
    email: string;
    fullName: string;
    phone: string;
    hairType: string;
    styleNote: string;
    allergyNote?: string;
    stamps: number;
  }> = [
    { email: 'khach01@bookly.vn', fullName: 'Trần Quốc Bảo', phone: '0901112201', hairType: 'Tóc dày, cứng', styleNote: 'Thích Mid Skin Fade, mái vuốt Side Part', stamps: 5 },
    { email: 'khach02@bookly.vn', fullName: 'Lê Hoàng Phúc', phone: '0901112202', hairType: 'Tóc xoăn nhẹ tự nhiên', styleNote: 'Crop Textured gọn gàng, tỉa mỏng phần đỉnh', stamps: 4 },
    { email: 'khach03@bookly.vn', fullName: 'Nguyễn Thanh Tùng', phone: '0901112203', hairType: 'Tóc mỏng, mềm', styleNote: 'Taper Fade công sở + uốn phồng chân tóc', allergyNote: 'Nhạy cảm với thuốc tẩy amoniac mạnh', stamps: 4 },
    { email: 'khach04@bookly.vn', fullName: 'Phạm Gia Bảo', phone: '0901112204', hairType: 'Tóc thẳng trung bình', styleNote: 'Pompadour cổ điển, cạo râu khăn nóng', stamps: 3 },
    { email: 'khach05@bookly.vn', fullName: 'Võ Minh Trí', phone: '0901112205', hairType: 'Tóc dày, chỉa 2 bên', styleNote: 'Ép side 2 bên + cắt Undercut ngắn', stamps: 3 },
    { email: 'khach06@bookly.vn', fullName: 'Đặng Hữu Nghĩa', phone: '0901112206', hairType: 'Tóc xoăn xoáy trước', styleNote: 'French Crop mái bằng ngắn', stamps: 2 },
    { email: 'khach07@bookly.vn', fullName: 'Bùi Anh Khoa', phone: '0901112207', hairType: 'Tóc dầu, da đầu nhạy cảm', styleNote: 'Gội thảo dược massage cổ vai gáy', allergyNote: 'Dị ứng tinh dầu bạc hà nồng độ cao', stamps: 2 },
    { email: 'khach08@bookly.vn', fullName: 'Huỳnh Tấn Phát', phone: '0901112208', hairType: 'Tóc thẳng dày', styleNote: 'Ivy League gọn nhẹ, không dùng tông đơ sát', stamps: 5 },
    { email: 'khach09@bookly.vn', fullName: 'Dương Quang Vinh', phone: '0901112209', hairType: 'Tóc trung bình', styleNote: 'Low Fade + kẻ vạch nhẹ bên trái', stamps: 1 },
    { email: 'khach10@bookly.vn', fullName: 'Ngô Văn Hiếu', phone: '0901112210', hairType: 'Tóc xoăn lọn to', styleNote: 'Mullet hiện đại, giữ gáy dài vừa', stamps: 3 },
    { email: 'khach11@bookly.vn', fullName: 'Phan Đức Mạnh', phone: '0901112211', hairType: 'Tóc thẳng mềm', styleNote: 'Layer nam Hàn Quốc rẽ ngôi 6/4', stamps: 1 },
    { email: 'khach12@bookly.vn', fullName: 'Trương Nhật Huy', phone: '0901112212', hairType: 'Tóc rễ tre dày', styleNote: 'Buzz Cut 6mm sát gọn thể thao', stamps: 2 },
    { email: 'khach13@bookly.vn', fullName: 'Hoàng Minh Đức', phone: '0901112213', hairType: 'Tóc mỏng đỉnh đầu', styleNote: 'Slick Back nhẹ nhàng tạo độ phồng', stamps: 0 },
    { email: 'khach14@bookly.vn', fullName: 'Lý Gia Hưng', phone: '0901112214', hairType: 'Tóc trung bình', styleNote: 'Mohican ngắn vuốt sáp mờ', stamps: 0 },
    { email: 'khach15@bookly.vn', fullName: 'Mai Xuân Trường', phone: '0901112215', hairType: 'Tóc dày, dễ khô', styleNote: 'Cắt Classic + dưỡng ẩm tinh dầu argan', allergyNote: 'Tránh sáp có hương liệu tổng hợp mạnh', stamps: 1 },
    { email: 'khach16@bookly.vn', fullName: 'Đinh Công Thành', phone: '0901112216', hairType: 'Tóc thẳng cứng', styleNote: 'High Skin Fade sắc nét', stamps: 2 },
  ];

  const richUsers: Array<{ id: string; fullName: string; email: string; phone: string }> = [];
  for (const prof of richCustomerProfiles) {
    const u = await ensureUser({
      email: prof.email,
      password: 'Customer1234!',
      fullName: prof.fullName,
      phone: prof.phone,
    });
    await prisma.user.update({
      where: { id: u.id },
      data: {
        hairType: prof.hairType,
        styleNote: prof.styleNote,
        allergyNote: prof.allergyNote ?? null,
      },
    });
    richUsers.push({
      id: u.id,
      fullName: prof.fullName,
      email: prof.email,
      phone: prof.phone,
    });

    if (prof.stamps > 0) {
      const existingAcc = await prisma.loyaltyAccount.findUnique({
        where: { userId_businessId: { userId: u.id, businessId: barberBiz.id } },
      });
      if (!existingAcc) {
        await prisma.loyaltyAccount.create({
          data: {
            userId: u.id,
            businessId: barberBiz.id,
            stampsCount: prof.stamps,
            lifetimeStamps: prof.stamps + 2,
            pointsBalance: prof.stamps * 15,
            transactions: {
              create: [
                {
                  stampsDelta: prof.stamps,
                  pointsDelta: prof.stamps * 15,
                  reason: 'Tích tem tự động sau các lần cắt tóc tại Classic Saigon',
                },
              ],
            },
          },
        });
      }
    }
  }

  const barberServicesPool = [
    { id: svcSkinFade.id, name: svcSkinFade.name, duration: 30, price: 180_000 },
    { id: svcClassicCut.id, name: svcClassicCut.name, duration: 30, price: 120_000 },
    { id: svcHotTowelShave.id, name: svcHotTowelShave.name, duration: 25, price: 110_000 },
    { id: svcRelaxWash.id, name: svcRelaxWash.name, duration: 20, price: 90_000 },
  ];

  const posMethods = [
    'Hình thức: Tiền mặt',
    'Hình thức: Chuyển khoản VietQR',
    'Hình thức: Quẹt thẻ POS · Tip thợ: 30.000 ₫',
    'Hình thức: Chuyển khoản VietQR · Tip thợ: 50.000 ₫',
    'Hình thức: Tiền mặt · Tip thợ: 20.000 ₫',
  ];

  // 44 rich bookings distributed cleanly across 14 past days, TODAY (9 slots!), and next 4 days
  const richBookingSpecs: Array<{
    code: string;
    daysOffset: number;
    vnHour: number;
    vnMin?: number;
    branchId: string;
    staffId: string;
    custIdx: number;
    svcIndices: number[];
    status: BookingStatus;
    paymentStatus: PaymentStatus;
    walkInName?: string;
    walkInPhone?: string;
    note?: string;
    review?: { branchRating: number; staffRating: number; comment: string; reply?: string };
  }> = [
    // Today (daysOffset = 0) — Rich Timeline across all 3 barbers (avoiding 14:00 Tuan, 16:00 Huy, 18:00 Khang)
    { code: 'BK-RICH-01', daysOffset: 0, vnHour: 9, vnMin: 0, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 0, svcIndices: [0, 3], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[3] },
    { code: 'BK-RICH-02', daysOffset: 0, vnHour: 9, vnMin: 30, branchId: branchQ1.id, staffId: seniorHuy.id, custIdx: 1, svcIndices: [1], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[1] },
    { code: 'BK-RICH-03', daysOffset: 0, vnHour: 10, vnMin: 0, branchId: branchQ7.id, staffId: juniorKhang.id, custIdx: 2, svcIndices: [0], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[0] },
    { code: 'BK-RICH-04', daysOffset: 0, vnHour: 11, vnMin: 0, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 3, svcIndices: [0, 2], status: BookingStatus.IN_PROGRESS, paymentStatus: PaymentStatus.UNPAID, walkInName: 'Anh Hải (Walk-in)', walkInPhone: '0908111999' },
    { code: 'BK-RICH-05', daysOffset: 0, vnHour: 11, vnMin: 30, branchId: branchQ1.id, staffId: seniorHuy.id, custIdx: 4, svcIndices: [1, 3], status: BookingStatus.IN_PROGRESS, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-RICH-06', daysOffset: 0, vnHour: 13, vnMin: 30, branchId: branchQ7.id, staffId: juniorKhang.id, custIdx: 5, svcIndices: [0], status: BookingStatus.CONFIRMED, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-RICH-07', daysOffset: 0, vnHour: 15, vnMin: 30, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 6, svcIndices: [0, 3], status: BookingStatus.CONFIRMED, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-RICH-08', daysOffset: 0, vnHour: 17, vnMin: 30, branchId: branchQ1.id, staffId: seniorHuy.id, custIdx: 7, svcIndices: [0, 2], status: BookingStatus.PENDING, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-RICH-09', daysOffset: 0, vnHour: 19, vnMin: 15, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 8, svcIndices: [1], status: BookingStatus.PENDING, paymentStatus: PaymentStatus.UNPAID, walkInName: 'Chú Hùng Quận 1', walkInPhone: '0919222333' },

    // Upcoming (+1 to +4 days)
    { code: 'BK-RICH-10', daysOffset: 1, vnHour: 11, vnMin: 30, branchId: branchQ1.id, staffId: seniorHuy.id, custIdx: 9, svcIndices: [0, 3], status: BookingStatus.CONFIRMED, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-RICH-11', daysOffset: 1, vnHour: 15, vnMin: 0, branchId: branchQ7.id, staffId: juniorKhang.id, custIdx: 10, svcIndices: [1], status: BookingStatus.PENDING, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-RICH-12', daysOffset: 2, vnHour: 10, vnMin: 0, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 0, svcIndices: [0, 2], status: BookingStatus.CONFIRMED, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-RICH-13', daysOffset: 2, vnHour: 16, vnMin: 30, branchId: branchQ1.id, staffId: seniorHuy.id, custIdx: 11, svcIndices: [0], status: BookingStatus.CONFIRMED, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-RICH-14', daysOffset: 3, vnHour: 14, vnMin: 0, branchId: branchQ7.id, staffId: juniorKhang.id, custIdx: 14, svcIndices: [1, 3], status: BookingStatus.PENDING, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-RICH-15', daysOffset: 4, vnHour: 18, vnMin: 0, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 15, svcIndices: [0], status: BookingStatus.CONFIRMED, paymentStatus: PaymentStatus.UNPAID },

    // Past 1 to 13 days — Dense revenue, VIP spenders, reviews, and a couple of NO_SHOW / CANCELLED for AT_RISK segment
    { code: 'BK-RICH-16', daysOffset: -1, vnHour: 9, vnMin: 30, branchId: branchQ1.id, staffId: seniorHuy.id, custIdx: 0, svcIndices: [0, 2], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[2], review: { branchRating: 5, staffRating: 5, comment: 'Gia Huy cắt Fade rất đều tay, không gian sạch sẽ mùi gỗ dễ chịu!', reply: 'Cảm ơn anh Quốc Bảo luôn tin tưởng Classic Saigon ạ!' } },
    { code: 'BK-RICH-17', daysOffset: -1, vnHour: 13, vnMin: 30, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 1, svcIndices: [0, 3], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[3], review: { branchRating: 5, staffRating: 5, comment: 'Master Tuấn tư vấn form đầu chuẩn, vuốt sáp xong đẹp hẳn.' } },
    { code: 'BK-RICH-18', daysOffset: -1, vnHour: 17, vnMin: 30, branchId: branchQ7.id, staffId: juniorKhang.id, custIdx: 12, svcIndices: [1], status: BookingStatus.NO_SHOW, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-RICH-19', daysOffset: -2, vnHour: 9, vnMin: 0, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 2, svcIndices: [0, 3], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[1], review: { branchRating: 5, staffRating: 5, comment: 'Đặt lịch trên app đúng giờ không phải chờ, gội massage rất đã!', reply: 'Cảm ơn Thanh Tùng đã ghé tiệm, hẹn gặp lại bạn tháng sau!' } },
    { code: 'BK-RICH-20', daysOffset: -2, vnHour: 14, vnMin: 0, branchId: branchQ7.id, staffId: juniorKhang.id, custIdx: 3, svcIndices: [0], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[0], review: { branchRating: 4, staffRating: 5, comment: 'Minh Khang cắt tỉ mỉ, chi nhánh Q7 dễ đậu xe.' } },
    { code: 'BK-RICH-21', daysOffset: -2, vnHour: 18, vnMin: 30, branchId: branchQ1.id, staffId: seniorHuy.id, custIdx: 4, svcIndices: [1, 2], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[4] },
    { code: 'BK-RICH-22', daysOffset: -3, vnHour: 10, vnMin: 0, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 7, svcIndices: [0, 2, 3], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[3], review: { branchRating: 5, staffRating: 5, comment: 'Combo cắt + cạo khăn nóng + gội xứng đáng 10 điểm!', reply: 'Rất vui vì anh Phát hài lòng với gói combo ạ!' } },
    { code: 'BK-RICH-23', daysOffset: -3, vnHour: 16, vnMin: 0, branchId: branchQ1.id, staffId: seniorHuy.id, custIdx: 5, svcIndices: [0], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[1], review: { branchRating: 5, staffRating: 4, comment: 'Nhân viên lễ tân nhiệt tình, cắt gọn gàng.' } },
    { code: 'BK-RICH-24', daysOffset: -3, vnHour: 19, vnMin: 30, branchId: branchQ7.id, staffId: juniorKhang.id, custIdx: 12, svcIndices: [1], status: BookingStatus.NO_SHOW, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-RICH-25', daysOffset: -4, vnHour: 9, vnMin: 30, branchId: branchQ7.id, staffId: juniorKhang.id, custIdx: 6, svcIndices: [1, 3], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[0], review: { branchRating: 5, staffRating: 5, comment: 'Tiệm để ý ghi chú dị ứng tinh dầu rất chu đáo!' } },
    { code: 'BK-RICH-26', daysOffset: -4, vnHour: 14, vnMin: 30, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 0, svcIndices: [0], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[2] },
    { code: 'BK-RICH-27', daysOffset: -5, vnHour: 10, vnMin: 30, branchId: branchQ1.id, staffId: seniorHuy.id, custIdx: 7, svcIndices: [0, 3], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[1], review: { branchRating: 5, staffRating: 5, comment: 'Cắt lần thứ 4 vẫn giữ phong độ ổn định.', reply: 'Cảm ơn khách VIP Tấn Phát nhiều ạ!' } },
    { code: 'BK-RICH-28', daysOffset: -5, vnHour: 15, vnMin: 0, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 9, svcIndices: [0, 2], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[3], review: { branchRating: 5, staffRating: 5, comment: 'Mullet cắt xong nhìn tự nhiên không bị dày gáy.' } },
    { code: 'BK-RICH-29', daysOffset: -5, vnHour: 18, vnMin: 0, branchId: branchQ7.id, staffId: juniorKhang.id, custIdx: 13, svcIndices: [1], status: BookingStatus.CANCELLED, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-RICH-30', daysOffset: -6, vnHour: 9, vnMin: 30, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 1, svcIndices: [0, 2], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[2] },
    { code: 'BK-RICH-31', daysOffset: -6, vnHour: 13, vnMin: 30, branchId: branchQ1.id, staffId: seniorHuy.id, custIdx: 10, svcIndices: [1], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[0], review: { branchRating: 4, staffRating: 5, comment: 'Layer 6/4 đẹp, cuối tuần hơi đông nhưng đúng giờ hẹn.' } },
    { code: 'BK-RICH-32', daysOffset: -7, vnHour: 11, vnMin: 0, branchId: branchQ7.id, staffId: juniorKhang.id, custIdx: 11, svcIndices: [1, 3], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[4], review: { branchRating: 5, staffRating: 5, comment: 'Cắt Buzz Cut siêu nhanh gọn, gội mát lạnh.', reply: 'Cảm ơn Nhật Huy đã ủng hộ chi nhánh Quận 7!' } },
    { code: 'BK-RICH-33', daysOffset: -7, vnHour: 16, vnMin: 30, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 2, svcIndices: [0, 2], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[1], walkInName: 'Anh Long (Đặt hộ)', walkInPhone: '0907555666' },
    { code: 'BK-RICH-34', daysOffset: -8, vnHour: 13, vnMin: 0, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 0, svcIndices: [0, 3], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[3] },
    { code: 'BK-RICH-35', daysOffset: -9, vnHour: 10, vnMin: 0, branchId: branchQ1.id, staffId: seniorHuy.id, custIdx: 3, svcIndices: [0], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[0], review: { branchRating: 5, staffRating: 5, comment: 'Không gian vintage đẹp, cà phê phục vụ miễn phí rất tinh tế.', reply: 'Classic Saigon cảm ơn Gia Bảo rất nhiều!' } },
    { code: 'BK-RICH-36', daysOffset: -9, vnHour: 15, vnMin: 30, branchId: branchQ7.id, staffId: juniorKhang.id, custIdx: 4, svcIndices: [1, 3], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[1] },
    { code: 'BK-RICH-37', daysOffset: -9, vnHour: 19, vnMin: 0, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 7, svcIndices: [0, 2], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[2] },
    { code: 'BK-RICH-38', daysOffset: -10, vnHour: 10, vnMin: 30, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 15, svcIndices: [0, 3], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[4], review: { branchRating: 5, staffRating: 5, comment: 'High Skin Fade nét căng, sẽ giới thiệu đồng nghiệp.' } },
    { code: 'BK-RICH-39', daysOffset: -10, vnHour: 16, vnMin: 0, branchId: branchQ1.id, staffId: seniorHuy.id, custIdx: 13, svcIndices: [1], status: BookingStatus.CANCELLED, paymentStatus: PaymentStatus.UNPAID },
    { code: 'BK-RICH-40', daysOffset: -11, vnHour: 9, vnMin: 30, branchId: branchQ1.id, staffId: seniorHuy.id, custIdx: 1, svcIndices: [0], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[1], walkInName: 'Tuấn Kiệt', walkInPhone: '0933888777' },
    { code: 'BK-RICH-41', daysOffset: -11, vnHour: 15, vnMin: 0, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 9, svcIndices: [0, 3], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[3] },
    { code: 'BK-RICH-42', daysOffset: -12, vnHour: 17, vnMin: 30, branchId: branchQ7.id, staffId: juniorKhang.id, custIdx: 14, svcIndices: [1], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[0], review: { branchRating: 5, staffRating: 4, comment: 'Dịch vụ tốt, giá minh bạch như trên app.' } },
    { code: 'BK-RICH-43', daysOffset: -13, vnHour: 11, vnMin: 0, branchId: branchQ1.id, staffId: masterTuan.id, custIdx: 0, svcIndices: [0, 2, 3], status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID, note: posMethods[2], walkInName: 'Khách VIP Bảo', walkInPhone: '0901112201' },
    { code: 'BK-RICH-44', daysOffset: -13, vnHour: 16, vnMin: 30, branchId: branchQ1.id, staffId: seniorHuy.id, custIdx: 13, svcIndices: [1], status: BookingStatus.CANCELLED, paymentStatus: PaymentStatus.UNPAID },
  ];

  for (const spec of richBookingSpecs) {
    const exists = await prisma.booking.findUnique({
      where: { bookingCode: spec.code },
    });
    if (exists) continue;

    const services = spec.svcIndices.map((i) => barberServicesPool[i]);
    const totalDuration = services.reduce((s, item) => s + item.duration, 0);
    const totalPrice = services.reduce((s, item) => s + item.price, 0);
    const startAt = new Date(
      todayVnMidnightUtc.getTime() +
        spec.daysOffset * 24 * 60 * 60 * 1000 +
        (spec.vnHour - 7) * 60 * 60 * 1000 +
        (spec.vnMin ?? 0) * 60 * 1000,
    );
    const endAt = new Date(startAt.getTime() + totalDuration * 60 * 1000);
    const targetCustomer = richUsers[spec.custIdx];

    try {
      const created = await prisma.booking.create({
        data: {
          bookingCode: spec.code,
          businessId: barberBiz.id,
          branchId: spec.branchId,
          staffId: spec.staffId,
          customerId: targetCustomer.id,
          status: spec.status,
          paymentMethod: PaymentMethod.PAY_AT_STORE,
          paymentStatus: spec.paymentStatus,
          startAt,
          endAt,
          occupiedEndAt: endAt,
          totalDurationMinutes: totalDuration,
          subtotalPriceAmount: totalPrice,
          totalPriceAmount: totalPrice,
          currency: 'VND',
          bookedForName: spec.walkInName ?? null,
          bookedForPhone: spec.walkInPhone ?? null,
          internalNote: spec.note ?? null,
          checkedInAt:
            spec.status === BookingStatus.IN_PROGRESS ||
            spec.status === BookingStatus.COMPLETED
              ? startAt
              : null,
          cancelledAt: spec.status === BookingStatus.CANCELLED ? startAt : null,
          cancellationReason:
            spec.status === BookingStatus.CANCELLED
              ? 'Khách báo bận đột xuất'
              : null,
          items: {
            create: services.map((svc, idx) => ({
              serviceId: svc.id,
              serviceNameSnapshot: svc.name,
              durationMinutesSnapshot: svc.duration,
              unitPriceSnapshot: svc.price,
              sortOrder: idx,
            })),
          },
        },
      });

      if (spec.review && spec.status === BookingStatus.COMPLETED) {
        await prisma.review.create({
          data: {
            bookingId: created.id,
            businessId: barberBiz.id,
            branchId: spec.branchId,
            staffId: spec.staffId,
            customerId: targetCustomer.id,
            branchRating: spec.review.branchRating,
            staffRating: spec.review.staffRating,
            comment: spec.review.comment,
            ownerReply: spec.review.reply ?? null,
            ownerRepliedAt: spec.review.reply ? new Date() : null,
          },
        });
      }
    } catch {
      // Skip safely if an existing manual booking already occupies that exact slot
    }
  }

  // Re-sync ratings after adding rich reviews
  for (const branchId of [branchQ1.id, branchQ7.id]) {
    const agg = await prisma.review.aggregate({
      where: { branchId },
      _avg: { branchRating: true },
      _count: { id: true },
    });
    await prisma.branch.update({
      where: { id: branchId },
      data: {
        ratingAvg: agg._avg.branchRating ?? 0,
        reviewCount: agg._count.id,
      },
    });
  }
  {
    const agg = await prisma.review.aggregate({
      where: { businessId: barberBiz.id },
      _avg: { branchRating: true },
      _count: { id: true },
    });
    await prisma.business.update({
      where: { id: barberBiz.id },
      data: {
        ratingAvg: agg._avg.branchRating ?? 0,
        reviewCount: agg._count.id,
      },
    });
  }

  // Seed 7 Waitlist Entries (ACTIVE, NOTIFIED, BOOKED) for reception console
  const fmtDateOffset = (days: number) => {
    const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`;
  };
  const waitlistSpecs: Array<{
    custIdx: number;
    branchId: string;
    staffId: string | null;
    daysOffset: number;
    time: string;
    serviceIds: string[];
    status: WaitlistStatus;
  }> = [
    { custIdx: 5, branchId: branchQ1.id, staffId: masterTuan.id, daysOffset: 0, time: '17:00', serviceIds: [svcSkinFade.id, svcRelaxWash.id], status: WaitlistStatus.ACTIVE },
    { custIdx: 8, branchId: branchQ1.id, staffId: seniorHuy.id, daysOffset: 0, time: '18:30', serviceIds: [svcSkinFade.id], status: WaitlistStatus.ACTIVE },
    { custIdx: 10, branchId: branchQ7.id, staffId: juniorKhang.id, daysOffset: 1, time: '10:30', serviceIds: [svcClassicCut.id], status: WaitlistStatus.ACTIVE },
    { custIdx: 11, branchId: branchQ1.id, staffId: null, daysOffset: 1, time: '14:00', serviceIds: [svcSkinFade.id, svcHotTowelShave.id], status: WaitlistStatus.NOTIFIED },
    { custIdx: 14, branchId: branchQ1.id, staffId: masterTuan.id, daysOffset: 2, time: '19:00', serviceIds: [svcSkinFade.id], status: WaitlistStatus.NOTIFIED },
    { custIdx: 15, branchId: branchQ7.id, staffId: null, daysOffset: 2, time: '11:00', serviceIds: [svcClassicCut.id, svcRelaxWash.id], status: WaitlistStatus.ACTIVE },
    { custIdx: 2, branchId: branchQ1.id, staffId: masterTuan.id, daysOffset: -1, time: '16:00', serviceIds: [svcSkinFade.id], status: WaitlistStatus.BOOKED },
  ];

  for (const w of waitlistSpecs) {
    const cust = richUsers[w.custIdx];
    const prefDate = fmtDateOffset(w.daysOffset);
    const exists = await prisma.waitlistEntry.findFirst({
      where: {
        businessId: barberBiz.id,
        branchId: w.branchId,
        customerId: cust.id,
        preferredDate: prefDate,
      },
    });
    if (!exists) {
      await prisma.waitlistEntry.create({
        data: {
          businessId: barberBiz.id,
          branchId: w.branchId,
          customerId: cust.id,
          staffId: w.staffId,
          preferredDate: prefDate,
          preferredStartTime: w.time,
          serviceIds: w.serviceIds,
          status: w.status,
          notifiedAt:
            w.status === WaitlistStatus.NOTIFIED ||
            w.status === WaitlistStatus.BOOKED
              ? new Date()
              : null,
        },
      });
    }
  }

  // Seed 5 Rich 1-on-1 Chat Threads for Classic Saigon
  const chatThreadSpecs = [
    {
      custIdx: 0,
      branchId: branchQ1.id,
      unread: 1,
      msgs: [
        { role: 'CUSTOMER' as const, text: 'Chào shop, cuối tuần này Master Tuấn còn trống lúc 10h sáng không ạ?' },
        { role: 'SHOP' as const, text: 'Chào anh Quốc Bảo! Thứ 7 lúc 10h00 Master Tuấn vẫn còn trống anh nhé.' },
        { role: 'CUSTOMER' as const, text: 'Ok shop giữ giúp mình kèm gói gội massage luôn nhé!' },
      ],
    },
    {
      custIdx: 2,
      branchId: branchQ1.id,
      unread: 1,
      msgs: [
        { role: 'CUSTOMER' as const, text: 'Shop ơi tóc mình hơi mỏng muốn uốn phồng nhẹ thì có cần đặt thêm thời gian không?' },
      ],
    },
    {
      custIdx: 4,
      branchId: branchQ7.id,
      unread: 0,
      msgs: [
        { role: 'CUSTOMER' as const, text: 'Chi nhánh Quận 7 có chỗ đậu ô tô phía trước không shop?' },
        { role: 'SHOP' as const, text: 'Dạ có bãi đậu ô tô ngay sát bên hông tiệm miễn phí cho khách ạ!' },
      ],
    },
    {
      custIdx: 7,
      branchId: branchQ1.id,
      unread: 0,
      msgs: [
        { role: 'CUSTOMER' as const, text: 'Mình đủ 5 tem Loyalty rồi, đổi voucher giảm 50k dùng cho đơn tới được luôn đúng không?' },
        { role: 'SHOP' as const, text: 'Đúng rồi anh Phát ơi! Anh bấm đổi tem trên app là nhận mã áp dụng ngay cho lần cắt tiếp theo ạ.' },
      ],
    },
    {
      custIdx: 9,
      branchId: branchQ7.id,
      unread: 0,
      msgs: [
        { role: 'CUSTOMER' as const, text: 'Xin đổi lịch chiều nay sang 18h giúp mình nhé shop.' },
        { role: 'SHOP' as const, text: 'Dạ tiệm đã hỗ trợ cập nhật khung giờ 18h00 cho anh Văn Hiếu rồi ạ!' },
      ],
    },
  ];

  for (let i = 0; i < chatThreadSpecs.length; i++) {
    const spec = chatThreadSpecs[i];
    const cust = richUsers[spec.custIdx];
    const existing = await prisma.conversation.findUnique({
      where: {
        branchId_customerId: { branchId: spec.branchId, customerId: cust.id },
      },
    });
    if (!existing) {
      const lastMsg = spec.msgs[spec.msgs.length - 1];
      const baseTime = Date.now() - (i + 1) * 28 * 60 * 1000;
      await prisma.conversation.create({
        data: {
          businessId: barberBiz.id,
          branchId: spec.branchId,
          customerId: cust.id,
          lastMessageText: lastMsg.text,
          lastMessageAt: new Date(baseTime + spec.msgs.length * 60_000),
          shopUnreadCount: spec.unread,
          customerUnreadCount: 0,
          messages: {
            create: spec.msgs.map((m, idx) => ({
              senderRole: m.role,
              senderUserId: m.role === 'CUSTOMER' ? cust.id : barberOwner.id,
              content: m.text,
              createdAt: new Date(baseTime + idx * 60_000),
            })),
          },
        },
      });
    }
  }

  // Seed 3 Extra Vouchers & 2 Extra Service Packages for Classic Saigon
  const extraVouchers = [
    {
      code: 'VIP50K',
      title: 'Tri ân Khách VIP — Giảm 50.000đ',
      description: 'Dành cho hóa đơn từ 250.000đ tại mọi chi nhánh Classic Saigon.',
      discountType: VoucherDiscountType.FIXED_AMOUNT,
      discountValue: 50_000,
      minOrderAmount: 250_000,
      usageLimit: 60,
      usedCount: 14,
    },
    {
      code: 'COMBO15',
      title: 'Giảm 15% Combo Cắt + Gội + Cạo',
      description: 'Giảm 15% tối đa 60.000đ khi đặt từ 2 dịch vụ trở lên.',
      discountType: VoucherDiscountType.PERCENTAGE,
      discountValue: 15,
      maxDiscountAmount: 60_000,
      minOrderAmount: 200_000,
      usageLimit: 120,
      usedCount: 29,
    },
    {
      code: 'WEEKEND25K',
      title: 'Ưu đãi cuối tuần — Giảm 25.000đ',
      description: 'Áp dụng cho lịch hẹn Thứ 7 & Chủ nhật đặt trước trên Bookly.',
      discountType: VoucherDiscountType.FIXED_AMOUNT,
      discountValue: 25_000,
      minOrderAmount: 150_000,
      usageLimit: 80,
      usedCount: 19,
    },
  ];
  for (const v of extraVouchers) {
    await prisma.voucher.upsert({
      where: { businessId_code: { businessId: barberBiz.id, code: v.code } },
      create: {
        businessId: barberBiz.id,
        code: v.code,
        title: v.title,
        description: v.description,
        discountType: v.discountType,
        discountValue: v.discountValue,
        maxDiscountAmount: v.maxDiscountAmount ?? null,
        minOrderAmount: v.minOrderAmount,
        usageLimit: v.usageLimit,
        usedCount: v.usedCount,
        startsAt: voucherStart,
        expiresAt: voucherEnd,
        isActive: true,
      },
      update: { expiresAt: voucherEnd },
    });
  }

  const extraPackages = [
    {
      name: 'Gói Gentleman Skin Fade (5 buổi)',
      description: '5 lần cắt Skin Fade + tư vấn tạo kiểu chuẩn form, tiết kiệm 20%.',
      totalSessions: 5,
      priceAmount: 720_000,
      originalPriceAmount: 900_000,
      validityDays: 180,
    },
    {
      name: 'Thẻ Cắt & Gội Thư Giãn VIP (8 buổi)',
      description: '8 buổi cắt tóc + gội massage cổ vai gáy + cạo mặt khăn nóng.',
      totalSessions: 8,
      priceAmount: 1_850_000,
      originalPriceAmount: 2_320_000,
      validityDays: 365,
    },
  ];
  for (const pkg of extraPackages) {
    const exists = await prisma.servicePackage.findFirst({
      where: { businessId: barberBiz.id, name: pkg.name },
    });
    if (!exists) {
      await prisma.servicePackage.create({
        data: {
          businessId: barberBiz.id,
          name: pkg.name,
          description: pkg.description,
          totalSessions: pkg.totalSessions,
          priceAmount: pkg.priceAmount,
          originalPriceAmount: pkg.originalPriceAmount,
          validityDays: pkg.validityDays,
          applicableServiceIds: [svcSkinFade.id, svcClassicCut.id, svcRelaxWash.id],
          isActive: true,
        },
      });
    }
  }

  await seedRealisticShopOperations(prisma);

  console.log('Seed completed successfully:', {
    admin: admin.email,
    barberOwner: barberOwner.email,
    salonOwner: salonOwner.email,
    staffUser: staffUser.email,
    customer: customer.email,
    richCustomers: richUsers.length,
    richBookingsTarget: richBookingSpecs.length,
    businesses: seededBusinessSlugs,
  });
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
