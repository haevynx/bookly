import {
  BusinessCategory,
  BusinessMemberRole,
  BusinessStatus,
  PlatformRole,
  PrismaClient,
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
        timezone: 'Asia/Ho_Chi_Minh',
        currency: 'VND',
        slotIntervalMinutes: 15,
        defaultBufferMinutes: 5,
        autoConfirmBookings: true,
      },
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
        timezone: 'Asia/Ho_Chi_Minh',
        currency: 'VND',
        slotIntervalMinutes: 15,
        defaultBufferMinutes: 0,
        autoConfirmBookings: false,
      },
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
        timezone: 'Asia/Ho_Chi_Minh',
        currency: 'VND',
        slotIntervalMinutes: 30,
        defaultBufferMinutes: 10,
      },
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
