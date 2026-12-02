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
} from '@prisma/client';
import * as argon2 from 'argon2';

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

  console.log('Seed completed successfully:', {
    admin: admin.email,
    barberOwner: barberOwner.email,
    salonOwner: salonOwner.email,
    staffUser: staffUser.email,
    customer: customer.email,
    businesses: [barberBiz.slug, salonBiz.slug],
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
