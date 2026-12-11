import {
  BookingStatus,
  NotificationType,
  PaymentMethod,
  PaymentStatus,
  PrismaClient,
  WaitlistStatus,
} from '@prisma/client';
import * as argon2 from 'argon2';

/**
 * Populates Classic Saigon Barber with realistic, high-volume shop operations data:
 * - 3 active branches (Quận 1, Quận 7, Thảo Điền) with photos, hours, and holiday closures
 * - 3 service categories & 10 services with 3-tier branch/staff pricing overrides
 * - 8 barbers with 7-day shift schedules, service assignments, portfolios, and time-offs
 * - 43+ customers with hair/style/allergy notes & 30+ loyalty stamp accounts
 * - ~220+ bookings spanning 30 past days, today (packed timeline), and 7 upcoming days
 * - ~55+ verified reviews (answered & unanswered), 18 waitlist entries, 14 chat threads,
 *   sold customer packages, and recent operational notifications.
 *
 * 100% idempotent — safe to run repeatedly without creating duplicates.
 */
export async function seedRealisticShopOperations(prisma: PrismaClient) {
  const barberBiz = await prisma.business.findFirst({
    where: { slug: 'classic-saigon-barber', deletedAt: null },
    include: { branches: { where: { deletedAt: null } } },
  });
  if (!barberBiz) {
    console.warn('classic-saigon-barber not found, skipping realistic seed.');
    return;
  }

  const barberOwner = await prisma.user.findUnique({
    where: { id: barberBiz.ownerId },
  });
  const sharedPasswordHash = await argon2.hash('Customer1234!', {
    type: argon2.argon2id,
  });

  // --------------------------------------------------------------------------
  // 1. Third Branch: Classic Saigon — Thảo Điền (TP. Thủ Đức) + Branch Photos
  // --------------------------------------------------------------------------
  let branchTD = barberBiz.branches.find(
    (b) => b.slug === 'classic-saigon-thao-dien',
  );
  if (!branchTD) {
    branchTD = await prisma.branch.create({
      data: {
        businessId: barberBiz.id,
        name: 'Classic Saigon — Thảo Điền',
        slug: 'classic-saigon-thao-dien',
        phone: '02837448899',
        addressLine: '42 Xuân Thủy',
        ward: 'Phường Thảo Điền',
        district: 'TP. Thủ Đức',
        city: 'TP. Hồ Chí Minh',
        latitude: 10.8042,
        longitude: 106.7335,
        slotIntervalMinutes: 15,
        cancellationDeadlineMinutes: 120,
        autoConfirmBookings: true,
        isActive: true,
      },
    });
  }

  const branchQ1 =
    barberBiz.branches.find((b) => /quận 1|q1/i.test(b.name + b.slug)) ??
    barberBiz.branches[0];
  const branchQ7 =
    barberBiz.branches.find(
      (b) => b.id !== branchQ1.id && /quận 7|q7/i.test(b.name + b.slug),
    ) ??
    barberBiz.branches.find((b) => b.id !== branchQ1.id && b.id !== branchTD.id) ??
    branchQ1;
  const allBranches = Array.from(
    new Map([branchQ1, branchQ7, branchTD].map((b) => [b.id, b])).values(),
  );

  // Ensure operating hours for Thảo Điền
  for (let dayOfWeek = 0; dayOfWeek <= 6; dayOfWeek++) {
    await prisma.branchOperatingHour.upsert({
      where: {
        branchId_dayOfWeek: { branchId: branchTD.id, dayOfWeek },
      },
      create: {
        branchId: branchTD.id,
        dayOfWeek,
        openMinute: 9 * 60,
        closeMinute: 21 * 60,
        isClosed: false,
      },
      update: {},
    });
  }

  // Ensure space gallery images for all 3 branches
  const branchGallerySeeds = [
    {
      branchId: branchQ1.id,
      url: 'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?w=900&q=80',
      altText: 'Khu vực ghế cắt chính Quận 1',
      isCover: true,
    },
    {
      branchId: branchQ1.id,
      url: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=900&q=80',
      altText: 'Quầy chờ cà phê & tư vấn kiểu tóc',
      isCover: false,
    },
    {
      branchId: branchQ7.id,
      url: 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?w=900&q=80',
      altText: 'Không gian hiện đại Quận 7',
      isCover: true,
    },
    {
      branchId: branchTD.id,
      url: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=900&q=80',
      altText: 'Studio Thảo Điền phong cách Gentleman',
      isCover: true,
    },
    {
      branchId: branchTD.id,
      url: 'https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?w=900&q=80',
      altText: 'Khu vực gội thư giãn Thảo Điền',
      isCover: false,
    },
  ];
  for (let i = 0; i < branchGallerySeeds.length; i++) {
    const img = branchGallerySeeds[i];
    const exists = await prisma.branchImage.findFirst({
      where: { branchId: img.branchId, url: img.url },
    });
    if (!exists) {
      await prisma.branchImage.create({
        data: { ...img, sortOrder: i },
      });
    }
  }

  // Seed 2 upcoming holiday closures
  const closureSeeds = [
    {
      branchId: branchQ1.id,
      daysAhead: 25,
      reason: 'Bảo trì hệ thống điện & nâng cấp ghế cắt',
    },
    {
      branchId: branchQ7.id,
      daysAhead: 30,
      reason: 'Nghỉ lễ Tết Dương lịch 2027',
    },
  ];
  for (const cl of closureSeeds) {
    const start = new Date();
    start.setUTCDate(start.getUTCDate() + cl.daysAhead);
    start.setUTCHours(1, 0, 0, 0);
    const end = new Date(start.getTime() + 14 * 60 * 60 * 1000);
    const exists = await prisma.branchClosure.findFirst({
      where: { branchId: cl.branchId, reason: cl.reason },
    });
    if (!exists) {
      await prisma.branchClosure.create({
        data: {
          branchId: cl.branchId,
          startAt: start,
          endAt: end,
          reason: cl.reason,
        },
      });
    }
  }

  // --------------------------------------------------------------------------
  // 2. Service Categories & 6 Additional Real-World Barber Services (Total 10)
  // --------------------------------------------------------------------------
  const ensureCat = async (name: string, sortOrder: number) => {
    const existing = await prisma.serviceCategory.findFirst({
      where: { businessId: barberBiz.id, name, deletedAt: null },
    });
    if (existing) return existing;
    return prisma.serviceCategory.create({
      data: { businessId: barberBiz.id, name, sortOrder, isActive: true },
    });
  };

  const catCut = await ensureCat('Cắt & Tạo kiểu', 1);
  const catChem = await ensureCat('Uốn, Ép Side & Nhuộm', 2);
  const catCare = await ensureCat('Chăm sóc & Thư giãn', 3);

  const extraServiceDefs = [
    {
      name: 'Cắt tóc Pompadour Cổ Điển',
      categoryId: catCut.id,
      durationMinutes: 40,
      priceAmount: 190_000,
      description: 'Tư vấn form đầu, cắt kéo thủ công, sấy tạo phồng Pompadour & vuốt pomade.',
      q1Override: 210_000,
    },
    {
      name: 'Ép Side Nếp Hàn Quốc',
      categoryId: catChem.id,
      durationMinutes: 45,
      priceAmount: 220_000,
      description: 'Hạ phần tóc chỉa hai bên bằng thuốc ép dịu nhẹ giúp ôm form gọn tự nhiên.',
      q1Override: 240_000,
    },
    {
      name: 'Uốn Con Sâu / Premlock',
      categoryId: catChem.id,
      durationMinutes: 75,
      priceAmount: 450_000,
      description: 'Uốn tạo kết cấu sóng cá tính, kèm dưỡng phục hồi keratin sau uốn.',
      q1Override: 480_000,
    },
    {
      name: 'Nhuộm Nâu Khói / Thời Trang',
      categoryId: catChem.id,
      durationMinutes: 60,
      priceAmount: 380_000,
      description: 'Nhuộm màu tôn da bằng thuốc nhập khẩu không gây rát da đầu.',
      q1Override: null,
    },
    {
      name: 'Lấy Ráy Tai & Đắp Mặt Nạ Thải Độc',
      categoryId: catCare.id,
      durationMinutes: 30,
      priceAmount: 130_000,
      description: 'Vệ sinh tai êm ái, đắp mặt nạ than hoạt tính & massage mặt thư giãn.',
      q1Override: null,
    },
    {
      name: 'Combo Gentleman Full 5 Bước',
      categoryId: catCut.id,
      durationMinutes: 60,
      priceAmount: 290_000,
      description: 'Cắt tạo kiểu + Cạo mặt khăn nóng + Gội massage cổ vai gáy + Đắp mặt nạ + Vuốt sáp.',
      q1Override: 320_000,
    },
  ];

  for (let i = 0; i < extraServiceDefs.length; i++) {
    const def = extraServiceDefs[i];
    let svc = await prisma.service.findFirst({
      where: { businessId: barberBiz.id, name: def.name, deletedAt: null },
    });
    if (!svc) {
      svc = await prisma.service.create({
        data: {
          businessId: barberBiz.id,
          categoryId: def.categoryId,
          name: def.name,
          description: def.description,
          durationMinutes: def.durationMinutes,
          priceAmount: def.priceAmount,
          currency: 'VND',
          isActive: true,
          sortOrder: 10 + i,
        },
      });
    }
    for (const br of allBranches) {
      await prisma.branchService.upsert({
        where: { branchId_serviceId: { branchId: br.id, serviceId: svc.id } },
        create: {
          branchId: br.id,
          serviceId: svc.id,
          isAvailable: true,
          priceOverrideAmount:
            br.id === branchQ1.id && def.q1Override ? def.q1Override : null,
        },
        update: {},
      });
    }
  }

  // Ensure ALL base services are attached to Thảo Điền and categorized
  const allServices = await prisma.service.findMany({
    where: { businessId: barberBiz.id, deletedAt: null, isActive: true },
  });
  for (const svc of allServices) {
    if (!svc.categoryId) {
      const targetCat =
        /gội|cạo/i.test(svc.name) ? catCare.id : catCut.id;
      await prisma.service.update({
        where: { id: svc.id },
        data: { categoryId: targetCat },
      });
    }
    await prisma.branchService.upsert({
      where: {
        branchId_serviceId: { branchId: branchTD.id, serviceId: svc.id },
      },
      create: {
        branchId: branchTD.id,
        serviceId: svc.id,
        isAvailable: true,
      },
      update: {},
    });
  }

  // --------------------------------------------------------------------------
  // 3. Expand Team to 8 Barbers across 3 Branches + Schedules + Time-Offs
  // --------------------------------------------------------------------------
  const extraStaffDefs = [
    {
      displayName: 'Quốc Khánh',
      title: 'Senior Barber · Fade & Crop',
      branchId: branchQ1.id,
      dayOff: 2,
      portfolioUrl: 'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?w=600&q=80',
      portfolioCaption: 'Low Drop Fade & Comma Hair',
    },
    {
      displayName: 'Thành Đạt',
      title: 'Stylist Hóa Chất · Uốn & Ép Side',
      branchId: branchQ1.id,
      dayOff: 3,
      portfolioUrl: 'https://images.unsplash.com/photo-1519345182560-3f2917c472ef?w=600&q=80',
      portfolioCaption: 'Premlock Textured & Ép Side',
    },
    {
      displayName: 'Hoàng Sơn',
      title: 'Senior Barber · Classic & Beard',
      branchId: branchQ7.id,
      dayOff: 1,
      portfolioUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&q=80',
      portfolioCaption: 'Executive Side Part & Beard Trim',
    },
    {
      displayName: 'Đức Anh',
      title: 'Master Barber · Thảo Điền Lead',
      branchId: branchTD.id,
      dayOff: 2,
      portfolioUrl: 'https://images.unsplash.com/photo-1534030347209-467a5b0ad3e6?w=600&q=80',
      portfolioCaption: 'Modern Pompadour Signature',
    },
    {
      displayName: 'Trọng Nghĩa',
      title: 'Barber · Taper & Layer Nam',
      branchId: branchTD.id,
      dayOff: 4,
      portfolioUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=600&q=80',
      portfolioCaption: 'Korean Two-Block Layer',
    },
  ];

  for (const st of extraStaffDefs) {
    let staff = await prisma.staff.findFirst({
      where: {
        businessId: barberBiz.id,
        displayName: st.displayName,
        deletedAt: null,
      },
    });
    if (!staff) {
      staff = await prisma.staff.create({
        data: {
          businessId: barberBiz.id,
          branchId: st.branchId,
          displayName: st.displayName,
          title: st.title,
          isBookable: true,
          isActive: true,
        },
      });
    }

    for (let dayOfWeek = 0; dayOfWeek <= 6; dayOfWeek++) {
      await prisma.staffSchedule.upsert({
        where: { staffId_dayOfWeek: { staffId: staff.id, dayOfWeek } },
        create: {
          staffId: staff.id,
          dayOfWeek,
          isWorking: dayOfWeek !== st.dayOff,
          startMinute: dayOfWeek !== st.dayOff ? 9 * 60 : null,
          endMinute: dayOfWeek !== st.dayOff ? 21 * 60 : null,
          breakStartMinute: dayOfWeek !== st.dayOff ? 12 * 60 : null,
          breakEndMinute: dayOfWeek !== st.dayOff ? 13 * 60 : null,
        },
        update: {},
      });
    }

    const imgExists = await prisma.staffPortfolioImage.findFirst({
      where: { staffId: staff.id, url: st.portfolioUrl },
    });
    if (!imgExists) {
      await prisma.staffPortfolioImage.create({
        data: {
          staffId: staff.id,
          url: st.portfolioUrl,
          caption: st.portfolioCaption,
          sortOrder: 0,
        },
      });
    }
  }

  const allStaff = await prisma.staff.findMany({
    where: { businessId: barberBiz.id, deletedAt: null, isActive: true },
    orderBy: { createdAt: 'asc' },
  });

  // Assign all 10 services to all 8 barbers so any booking combination is valid
  for (const st of allStaff) {
    for (const svc of allServices) {
      await prisma.staffService.upsert({
        where: { staffId_serviceId: { staffId: st.id, serviceId: svc.id } },
        create: { staffId: st.id, serviceId: svc.id },
        update: {},
      });
    }
  }

  // Seed 4 Staff Time-Offs
  for (let i = 0; i < Math.min(4, allStaff.length); i++) {
    const st = allStaff[i];
    const reason = i % 2 === 0 ? 'Nghỉ phép gia đình' : 'Tham gia workshop nâng tay nghề';
    const exists = await prisma.staffTimeOff.findFirst({
      where: { staffId: st.id, reason },
    });
    if (!exists) {
      const start = new Date();
      start.setUTCDate(start.getUTCDate() + 10 + i * 3);
      start.setUTCHours(2, 0, 0, 0);
      const end = new Date(start.getTime() + 10 * 60 * 60 * 1000);
      await prisma.staffTimeOff.create({
        data: { staffId: st.id, startAt: start, endAt: end, reason },
      });
    }
  }

  // --------------------------------------------------------------------------
  // 4. Add 27 More Real Vietnamese Customers (Total 45+ CRM Customers)
  // --------------------------------------------------------------------------
  const moreCustomerNames = [
    ['Nguyễn Minh Nhật', 'Tóc dày thẳng', 'Mid Fade + Vuốt Side Part 7/3', null],
    ['Trần Hữu Phước', 'Tóc xoăn nhẹ', 'Textured Crop gọn gàng', null],
    ['Lê Đình Khôi', 'Tóc mềm mỏng', 'Layer rẽ ngôi 6/4 + Uốn nhẹ', 'Nhạy cảm với mùi thuốc uốn nồng'],
    ['Phạm Văn Toàn', 'Tóc cứng chỉa', 'Ép side + Undercut 2 phân', null],
    ['Hoàng Gia Huy', 'Tóc trung bình', 'Taper Fade công sở', null],
    ['Vũ Tiến Dũng', 'Tóc dày', 'Pompadour cổ điển + Cạo râu', null],
    ['Đỗ Quang Hải', 'Tóc thẳng', 'Ivy League gọn nhẹ', null],
    ['Bùi Hoàng Việt', 'Tóc dầu', 'Combo cắt + Gội thảo dược', 'Da đầu dễ kích ứng dầu gội bạc hà mạnh'],
    ['Ngô Bảo Long', 'Tóc xoăn', 'Premlock trẻ trung', null],
    ['Dương Thành Nam', 'Tóc dày cứng', 'High Skin Fade sắc nét', null],
    ['Lý Minh Khôi', 'Tóc mềm', 'Mullet nhẹ Hàn Quốc', null],
    ['Trương Văn Lâm', 'Tóc trung bình', 'Classic Cut + Lấy ráy tai', null],
    ['Phan Trọng Nhân', 'Tóc dày', 'Mohican ngắn thể thao', null],
    ['Huỳnh Đức Thịnh', 'Tóc thẳng', 'Slick Back lịch lãm', null],
    ['Võ Anh Tuấn', 'Tóc chỉa 2 bên', 'Ép side + Crop ngắn', null],
    ['Đặng Quốc Trung', 'Tóc mỏng', 'Layer tự nhiên giữ độ phồng', null],
    ['Mai Thanh Sơn', 'Tóc cứng', 'Buzz Cut 9mm + Cạo viền nét', null],
    ['Đinh Văn Tùng', 'Tóc trung bình', 'Mid Fade + Nhuộm nâu khói', null],
    ['Cao Minh Quân', 'Tóc xoăn nhẹ', 'Comma Hair rẽ ngôi 7/3', null],
    ['Tạ Hoàng Nam', 'Tóc dày', 'Combo Gentleman Full 5 bước', null],
    ['Châu Gia Bảo', 'Tóc thẳng mềm', 'Two-Block nhẹ nhàng', null],
    ['Lưu Nhật Minh', 'Tóc dầu', 'Cắt ngắn + Đắp mặt nạ than hoạt tính', null],
    ['Hồ Quang Trung', 'Tóc dày cứng', 'Low Fade + Kẻ vạch mảnh', null],
    ['Tô Anh Đức', 'Tóc mỏng', 'Uốn phồng chân tóc', 'Tránh sáp bóng dầu'],
    ['Quách Tấn Lộc', 'Tóc thẳng', 'Side Part cổ điển', null],
    ['Kiều Minh Khang', 'Tóc trung bình', 'Skin Fade + Gội massage', null],
    ['Nghiêm Xuân Tú', 'Tóc dày', 'Pompadour + Cạo mặt khăn nóng', null],
  ] as const;

  for (let i = 0; i < moreCustomerNames.length; i++) {
    const idx = 17 + i;
    const email = `khach${idx}@bookly.vn`;
    const [fullName, hairType, styleNote, allergyNote] = moreCustomerNames[i];
    const phone = `090233${String(1000 + idx)}`;
    let u = await prisma.user.findFirst({ where: { email, deletedAt: null } });
    if (!u) {
      u = await prisma.user.create({
        data: {
          email,
          phone,
          passwordHash: sharedPasswordHash,
          fullName,
          hairType,
          styleNote,
          allergyNote,
          emailVerifiedAt: new Date(),
        },
      });
    }
    const stamps = (i % 5) + 1;
    const existingLoyalty = await prisma.loyaltyAccount.findUnique({
      where: { userId_businessId: { userId: u.id, businessId: barberBiz.id } },
    });
    if (!existingLoyalty && i < 18) {
      await prisma.loyaltyAccount.create({
        data: {
          userId: u.id,
          businessId: barberBiz.id,
          stampsCount: stamps,
          lifetimeStamps: stamps + (i % 4),
          pointsBalance: stamps * 18,
          transactions: {
            create: [
              {
                stampsDelta: stamps,
                pointsDelta: stamps * 18,
                reason: 'Tích tem định kỳ từ các lịch hẹn hoàn tất tại Classic Saigon',
              },
            ],
          },
        },
      });
    }
  }

  const allCustomers = await prisma.user.findMany({
    where: {
      deletedAt: null,
      email: {
        startsWith: 'khach',
      },
    },
    orderBy: { email: 'asc' },
  });

  // --------------------------------------------------------------------------
  // 5. Generate ~220 Realistic Bookings (30 Past Days + Today + 7 Future Days)
  // --------------------------------------------------------------------------
  const todayMidnightUtc = new Date();
  todayMidnightUtc.setUTCHours(0, 0, 0, 0);

  // Preload existing booked intervals per staff to avoid any overlap cleanly
  const existingBookings = await prisma.booking.findMany({
    where: { businessId: barberBiz.id, deletedAt: null },
    select: { staffId: true, startAt: true, occupiedEndAt: true, bookingCode: true },
  });
  const existingCodes = new Set(existingBookings.map((b) => b.bookingCode));
  const staffIntervals = new Map<string, Array<{ s: number; e: number }>>();
  for (const b of existingBookings) {
    const arr = staffIntervals.get(b.staffId) ?? [];
    arr.push({ s: b.startAt.getTime(), e: b.occupiedEndAt.getTime() });
    staffIntervals.set(b.staffId, arr);
  }

  const hasConflict = (staffId: string, startMs: number, endMs: number) => {
    const arr = staffIntervals.get(staffId) ?? [];
    return arr.some((iv) => startMs < iv.e && endMs > iv.s);
  };
  const reserveInterval = (staffId: string, startMs: number, endMs: number) => {
    const arr = staffIntervals.get(staffId) ?? [];
    arr.push({ s: startMs, e: endMs });
    staffIntervals.set(staffId, arr);
  };

  // Deterministic pseudo-random generator so every run produces identical realistic patterns
  let rngState = 20261205;
  const nextRand = () => {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 0xffffffff;
  };
  const pick = <T>(arr: readonly T[]): T =>
    arr[Math.floor(nextRand() * arr.length)];

  const vouchers = await prisma.voucher.findMany({
    where: { businessId: barberBiz.id, isActive: true },
  });

  const posPayNotes = [
    'Hình thức: Chuyển khoản VietQR',
    'Hình thức: Tiền mặt',
    'Hình thức: Quẹt thẻ POS · Tip thợ: 30.000 ₫',
    'Hình thức: Chuyển khoản VietQR · Tip thợ: 50.000 ₫',
    'Hình thức: Tiền mặt · Tip thợ: 20.000 ₫',
    'Hình thức: Chuyển khoản VietQR · Khách rất hài lòng',
  ];

  const reviewComments = [
    'Cắt cực kỳ tỉ mỉ, đường fade mịn và form giữ đẹp cả tuần!',
    'Không gian sang trọng, nhân viên lễ tân chào đón rất chuyên nghiệp.',
    'Đặt lịch qua Bookly đúng giờ không phải chờ đợi, rất hài lòng.',
    'Thợ tư vấn đúng form mặt, cắt xong nhìn gọn và trẻ hơn hẳn.',
    'Gội massage cổ vai gáy siêu đã, cạo mặt khăn nóng thư giãn tuyệt vời.',
    'Ép side ôm gọn tự nhiên, không bị khô tóc. Sẽ giới thiệu bạn bè!',
    'Chi nhánh Thảo Điền rộng rãi, nhạc chill và phục vụ cà phê miễn phí.',
    'Giá công khai minh bạch trên app, thanh toán VietQR nhanh gọn.',
    'Uốn nhẹ tạo độ phồng đẹp tự nhiên, sáng ngủ dậy vuốt tay là vào nếp.',
    'Thợ nhớ đúng kiểu tóc lần trước của mình, dịch vụ xứng đáng 5 sao!',
    'Cuối tuần hơi đông nhưng điều phối lịch rất chuẩn, không bị trễ giờ.',
    'Combo Gentleman 5 bước cực kỳ đáng tiền cho cuối tuần thư giãn.',
  ];

  const ownerReplies = [
    'Classic Saigon chân thành cảm ơn anh đã tin tưởng ủng hộ ạ!',
    'Rất vui vì anh hài lòng với kiểu tóc mới. Hẹn gặp lại anh lần tới!',
    'Cảm ơn đánh giá 5 sao của anh — đội ngũ sẽ luôn giữ vững phong độ!',
    'Cảm ơn anh đã góp ý và ủng hộ chuỗi Classic Saigon ạ!',
  ];

  const walkInNames = [
    'Anh Minh (Khách vãng lai)',
    'Chú Thành Quận 1',
    'Anh Khải (Đặt qua hotline)',
    'Bạn Nam (Khách mới tại quầy)',
    'Anh Quân (Khách công tác)',
  ];

  // Realistic peak-hour weighted slots (Vietnam hours)
  const slotHoursPool = [
    9, 9.5, 10, 10, 10.5, 11, 11, 13.5, 14, 14.5, 15, 15.5, 16, 16, 16.5, 17,
    17.5, 18, 18, 18.5, 19, 19.5, 20,
  ];

  let seq = 1;
  let createdBookingsCount = 0;
  let createdReviewsCount = 0;

  // Iterate from -29 days ago up to +7 days ahead
  for (let daysOffset = -29; daysOffset <= 7; daysOffset++) {
    const dayUtc = new Date(
      todayMidnightUtc.getTime() + daysOffset * 24 * 60 * 60 * 1000,
    );
    const vnDow = dayUtc.getUTCDay(); // 0=CN, 5=T6, 6=T7
    const isWeekend = vnDow === 0 || vnDow === 5 || vnDow === 6;

    // Volume per day: today = 10 extra (on top of 12 existing = 22!), weekends = 9..11, weekdays = 5..7, future = 4..6
    const targetForDay =
      daysOffset === 0
        ? 10
        : daysOffset > 0
          ? isWeekend
            ? 6
            : 4
          : isWeekend
            ? 9 + Math.floor(nextRand() * 3)
            : 5 + Math.floor(nextRand() * 3);

    for (let k = 0; k < targetForDay; k++) {
      const code = `BK-SHOP-${String(seq).padStart(3, '0')}`;
      seq += 1;
      if (existingCodes.has(code)) continue;

      // Pick staff & primary service (+ optional add-on service 40% of the time)
      const staff = pick(allStaff);
      const primarySvc = pick(allServices);
      const chosenServices = [primarySvc];
      if (nextRand() < 0.42) {
        const addon = pick(allServices);
        if (addon.id !== primarySvc.id) {
          chosenServices.push(addon);
        }
      }

      const totalDuration = chosenServices.reduce(
        (s, item) => s + item.durationMinutes,
        0,
      );
      const subtotal = chosenServices.reduce(
        (s, item) => s + item.priceAmount,
        0,
      );

      // Find non-overlapping slot on this day for this staff
      let pickedStartAt: Date | null = null;
      let pickedEndAt: Date | null = null;
      for (let attempt = 0; attempt < 14; attempt++) {
        const hFloat = pick(slotHoursPool);
        const h = Math.floor(hFloat);
        const m = Math.round((hFloat - h) * 60);
        const startAt = new Date(
          todayMidnightUtc.getTime() +
            daysOffset * 24 * 60 * 60 * 1000 +
            (h - 7) * 60 * 60 * 1000 +
            m * 60 * 1000,
        );
        const endAt = new Date(startAt.getTime() + totalDuration * 60 * 1000);
        if (!hasConflict(staff.id, startAt.getTime(), endAt.getTime())) {
          pickedStartAt = startAt;
          pickedEndAt = endAt;
          break;
        }
      }
      if (!pickedStartAt || !pickedEndAt) continue;

      // Determine realistic status based on day offset & hour
      let status: BookingStatus;
      let paymentStatus: PaymentStatus;
      const r = nextRand();
      if (daysOffset < 0) {
        if (r < 0.84) {
          status = BookingStatus.COMPLETED;
          paymentStatus = PaymentStatus.PAID;
        } else if (r < 0.94) {
          status = BookingStatus.CANCELLED;
          paymentStatus = PaymentStatus.UNPAID;
        } else {
          status = BookingStatus.NO_SHOW;
          paymentStatus = PaymentStatus.UNPAID;
        }
      } else if (daysOffset === 0) {
        const vnHour = (pickedStartAt.getUTCHours() + 7) % 24;
        if (vnHour < 11) {
          status = BookingStatus.COMPLETED;
          paymentStatus = PaymentStatus.PAID;
        } else if (vnHour < 13) {
          status = BookingStatus.IN_PROGRESS;
          paymentStatus = PaymentStatus.UNPAID;
        } else if (r < 0.72) {
          status = BookingStatus.CONFIRMED;
          paymentStatus = PaymentStatus.UNPAID;
        } else {
          status = BookingStatus.PENDING;
          paymentStatus = PaymentStatus.UNPAID;
        }
      } else {
        status = r < 0.75 ? BookingStatus.CONFIRMED : BookingStatus.PENDING;
        paymentStatus = PaymentStatus.UNPAID;
      }

      // Optional voucher discount on ~18% of completed/confirmed bookings
      let discountAmount = 0;
      let voucherId: string | null = null;
      let voucherCodeSnapshot: string | null = null;
      if (
        vouchers.length > 0 &&
        subtotal >= 200_000 &&
        nextRand() < 0.18 &&
        status !== BookingStatus.CANCELLED
      ) {
        const v = pick(vouchers);
        discountAmount =
          v.discountType === 'PERCENTAGE'
            ? Math.min(
                Math.round((subtotal * v.discountValue) / 100),
                v.maxDiscountAmount ?? 50_000,
              )
            : Math.min(v.discountValue, subtotal);
        voucherId = v.id;
        voucherCodeSnapshot = v.code;
      }
      const totalPrice = Math.max(0, subtotal - discountAmount);

      const cust = pick(allCustomers);
      const isWalkIn = nextRand() < 0.12;

      try {
        const created = await prisma.booking.create({
          data: {
            bookingCode: code,
            businessId: barberBiz.id,
            branchId: staff.branchId,
            staffId: staff.id,
            customerId: cust.id,
            status,
            paymentMethod: PaymentMethod.PAY_AT_STORE,
            paymentStatus,
            startAt: pickedStartAt,
            endAt: pickedEndAt,
            occupiedEndAt: pickedEndAt,
            totalDurationMinutes: totalDuration,
            subtotalPriceAmount: subtotal,
            discountAmount,
            totalPriceAmount: totalPrice,
            voucherId,
            voucherCodeSnapshot,
            currency: 'VND',
            bookedForName: isWalkIn ? pick(walkInNames) : null,
            bookedForPhone: isWalkIn ? `0908${Math.floor(100000 + nextRand() * 899999)}` : null,
            internalNote:
              status === BookingStatus.COMPLETED ? pick(posPayNotes) : null,
            checkedInAt:
              status === BookingStatus.COMPLETED ||
              status === BookingStatus.IN_PROGRESS
                ? pickedStartAt
                : null,
            cancelledAt:
              status === BookingStatus.CANCELLED ? pickedStartAt : null,
            cancellationReason:
              status === BookingStatus.CANCELLED
                ? 'Khách bận công việc đột xuất'
                : null,
            items: {
              create: chosenServices.map((svc, idx) => ({
                serviceId: svc.id,
                serviceNameSnapshot: svc.name,
                durationMinutesSnapshot: svc.durationMinutes,
                unitPriceSnapshot: svc.priceAmount,
                sortOrder: idx,
              })),
            },
          },
        });

        reserveInterval(staff.id, pickedStartAt.getTime(), pickedEndAt.getTime());
        createdBookingsCount += 1;

        // Add verified review on ~32% of completed bookings (~55 reviews!)
        if (status === BookingStatus.COMPLETED && nextRand() < 0.34) {
          const replied = nextRand() < 0.68;
          await prisma.review.create({
            data: {
              bookingId: created.id,
              businessId: barberBiz.id,
              branchId: staff.branchId,
              staffId: staff.id,
              customerId: cust.id,
              branchRating: nextRand() < 0.85 ? 5 : 4,
              staffRating: nextRand() < 0.88 ? 5 : 4,
              comment: pick(reviewComments),
              ownerReply: replied ? pick(ownerReplies) : null,
              ownerRepliedAt: replied ? new Date() : null,
            },
          });
          createdReviewsCount += 1;
        }
      } catch {
        // Ignore any edge exclusion collision safely
      }
    }
  }

  // Re-sync ratings across all 3 branches, business, and all 8 staff
  for (const br of allBranches) {
    const agg = await prisma.review.aggregate({
      where: { branchId: br.id },
      _avg: { branchRating: true },
      _count: { id: true },
    });
    await prisma.branch.update({
      where: { id: br.id },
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
  for (const st of allStaff) {
    const agg = await prisma.review.aggregate({
      where: { staffId: st.id },
      _avg: { staffRating: true },
      _count: { id: true },
    });
    await prisma.staff.update({
      where: { id: st.id },
      data: {
        ratingAvg: agg._avg.staffRating ?? 0,
        reviewCount: agg._count.id,
      },
    });
  }

  // --------------------------------------------------------------------------
  // 6. More Waitlist Entries (Total ~18) across all 3 branches
  // --------------------------------------------------------------------------
  const fmtDateOffset = (days: number) => {
    const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`;
  };

  for (let i = 0; i < 12; i++) {
    const cust = allCustomers[(16 + i) % allCustomers.length];
    const br = allBranches[i % allBranches.length];
    const brStaff = allStaff.filter((s) => s.branchId === br.id);
    const prefDate = fmtDateOffset(i % 5);
    const exists = await prisma.waitlistEntry.findFirst({
      where: {
        businessId: barberBiz.id,
        branchId: br.id,
        customerId: cust.id,
        preferredDate: prefDate,
      },
    });
    if (!exists) {
      const status =
        i < 6
          ? WaitlistStatus.ACTIVE
          : i < 9
            ? WaitlistStatus.NOTIFIED
            : i < 11
              ? WaitlistStatus.BOOKED
              : WaitlistStatus.CANCELLED;
      await prisma.waitlistEntry.create({
        data: {
          businessId: barberBiz.id,
          branchId: br.id,
          customerId: cust.id,
          staffId: i % 3 === 0 ? null : brStaff[i % brStaff.length]?.id ?? null,
          preferredDate: prefDate,
          preferredStartTime: ['10:00', '14:30', '17:00', '18:30', '19:30'][i % 5],
          serviceIds: [allServices[i % allServices.length].id],
          status,
          notifiedAt:
            status === WaitlistStatus.NOTIFIED || status === WaitlistStatus.BOOKED
              ? new Date()
              : null,
        },
      });
    }
  }

  // --------------------------------------------------------------------------
  // 7. More Realistic 1-on-1 Chat Conversations (Total 14 Threads)
  // --------------------------------------------------------------------------
  const extraChats = [
    { idx: 18, br: branchTD, unread: 1, customerMsg: 'Thảo Điền tối nay 19h còn trống ghế ép side không shop ơi?', shopReply: null },
    { idx: 19, br: branchQ1, unread: 1, customerMsg: 'Nhóm mình 3 anh em muốn đặt cắt cùng lúc sáng Chủ nhật được không?', shopReply: null },
    { idx: 20, br: branchQ7, unread: 0, customerMsg: 'Mình vừa mua gói Gentleman 5 buổi, khi đến tiệm có cần mang mã gì không?', shopReply: 'Anh chỉ cần đọc SĐT hoặc đưa mã QR đặt lịch là lễ tân trừ buổi tự động ạ!' },
    { idx: 21, br: branchTD, unread: 0, customerMsg: 'Bên mình có bán sáp vuốt tóc khô giữ nếp cả ngày không shop?', shopReply: 'Dạ tại quầy có sẵn dòng sáp Matte Clay giữ nếp 12h, anh ghé thử trực tiếp nhé!' },
    { idx: 22, br: branchQ1, unread: 0, customerMsg: 'Hôm qua Quốc Khánh cắt đẹp quá, cảm ơn tiệm nhiều!', shopReply: 'Cảm ơn anh nhiều lắm ạ, tiệm sẽ gửi lời khen ngay tới Quốc Khánh!' },
    { idx: 23, br: branchQ7, unread: 1, customerMsg: 'Cho mình hỏi uốn con sâu mất tầm bao lâu vậy shop?', shopReply: null },
    { idx: 24, br: branchTD, unread: 0, customerMsg: 'Tóc mình hơi thưa phần mái thì nên cắt kiểu nào hợp vậy ạ?', shopReply: 'Anh thử kiểu Textured Crop hoặc uốn phồng chân tóc nhẹ rất tự nhiên, Đức Anh sẽ tư vấn kỹ khi anh tới nhé!' },
    { idx: 25, br: branchQ1, unread: 0, customerMsg: 'Mình có mã VIP50K thì áp dụng chung với combo 5 bước được không?', shopReply: 'Dạ hoàn toàn áp dụng được cho hóa đơn từ 250k anh nhé!' },
    { idx: 26, br: branchTD, unread: 0, customerMsg: 'Mình tới trễ khoảng 10 phút do kẹt xe cầu Sài Gòn, shop giữ ghế giúp mình nha!', shopReply: 'Dạ không sao anh ơi, tiệm đã note giữ ghế cho anh rồi ạ. Anh đi cẩn thận nhé!' },
  ];

  for (let i = 0; i < extraChats.length; i++) {
    const item = extraChats[i];
    const cust = allCustomers[item.idx % allCustomers.length];
    const exists = await prisma.conversation.findUnique({
      where: {
        branchId_customerId: { branchId: item.br.id, customerId: cust.id },
      },
    });
    if (!exists) {
      const t0 = Date.now() - (i + 2) * 42 * 60 * 1000;
      const messagesData = [
        {
          senderRole: 'CUSTOMER' as const,
          senderUserId: cust.id,
          content: item.customerMsg,
          createdAt: new Date(t0),
        },
        ...(item.shopReply
          ? [
              {
                senderRole: 'SHOP' as const,
                senderUserId: barberOwner?.id ?? null,
                content: item.shopReply,
                createdAt: new Date(t0 + 4 * 60_000),
              },
            ]
          : []),
      ];
      const last = messagesData[messagesData.length - 1];
      await prisma.conversation.create({
        data: {
          businessId: barberBiz.id,
          branchId: item.br.id,
          customerId: cust.id,
          lastMessageText: last.content,
          lastMessageAt: last.createdAt,
          shopUnreadCount: item.unread,
          customerUnreadCount: 0,
          messages: { create: messagesData },
        },
      });
    }
  }

  // --------------------------------------------------------------------------
  // 8. Sold Customer Packages (so "Đã bán" counter looks realistic)
  // --------------------------------------------------------------------------
  const shopPackages = await prisma.servicePackage.findMany({
    where: { businessId: barberBiz.id, isActive: true },
  });
  for (let i = 0; i < Math.min(10, allCustomers.length); i++) {
    if (shopPackages.length === 0) break;
    const pkg = shopPackages[i % shopPackages.length];
    const cust = allCustomers[i];
    const exists = await prisma.customerPackage.findFirst({
      where: {
        businessId: barberBiz.id,
        userId: cust.id,
        packageId: pkg.id,
      },
    });
    if (!exists) {
      const used = Math.min(pkg.totalSessions - 1, (i % 3) + 1);
      await prisma.customerPackage.create({
        data: {
          userId: cust.id,
          businessId: barberBiz.id,
          packageId: pkg.id,
          packageNameSnapshot: pkg.name,
          totalSessions: pkg.totalSessions,
          usedSessions: used,
          remainingSessions: pkg.totalSessions - used,
          pricePaidAmount: pkg.priceAmount,
          status: 'ACTIVE',
          expiresAt: new Date(
            Date.now() + pkg.validityDays * 24 * 60 * 60 * 1000,
          ),
        },
      });
    }
  }

  // --------------------------------------------------------------------------
  // 9. Operational Notifications for Owner Inbox
  // --------------------------------------------------------------------------
  if (barberOwner) {
    const existingNotifCount = await prisma.notification.count({
      where: { userId: barberOwner.id },
    });
    if (existingNotifCount < 6) {
      const notifSeeds: Array<{
        type: NotificationType;
        title: string;
        body: string;
        read: boolean;
      }> = [
        {
          type: NotificationType.BOOKING_CREATED,
          title: 'Lịch hẹn mới tại Classic Saigon — Quận 1',
          body: 'Khách Huỳnh Tấn Phát vừa đặt Combo Skin Fade + Cạo mặt khăn nóng lúc 17:30 hôm nay.',
          read: false,
        },
        {
          type: NotificationType.BOOKING_CREATED,
          title: 'Lịch hẹn mới tại Classic Saigon — Thảo Điền',
          body: 'Khách Nguyễn Minh Nhật đặt Ép Side Nếp Hàn Quốc cùng Master Đức Anh.',
          read: false,
        },
        {
          type: NotificationType.WAITLIST_SLOT_OPENED,
          title: 'Hệ thống đã báo slot trống cho Danh sách chờ',
          body: '2 khách hàng đang chờ khung giờ chiều tại Quận 1 đã nhận thông báo tự động.',
          read: false,
        },
        {
          type: NotificationType.BOOKING_CONFIRMED,
          title: 'Tự động xác nhận 6 lịch hẹn cuối tuần',
          body: 'Chính sách tự động xác nhận đã duyệt nhanh 6 lịch đặt trước cho Thứ 7 & Chủ Nhật.',
          read: true,
        },
        {
          type: NotificationType.BOOKING_RESCHEDULED,
          title: 'Khách Ngô Văn Hiếu đổi giờ lịch hẹn',
          body: 'Lịch hẹn tại Quận 7 được dời sang 18:00 theo yêu cầu khách hàng.',
          read: true,
        },
        {
          type: NotificationType.BOOKING_CANCELLED,
          title: 'Lịch hẹn bị hủy trước hạn',
          body: 'Khách Lý Gia Hưng hủy lịch tại Quận 7 (lý do: bận công việc đột xuất).',
          read: true,
        },
      ];
      for (let i = 0; i < notifSeeds.length; i++) {
        const n = notifSeeds[i];
        await prisma.notification.create({
          data: {
            userId: barberOwner.id,
            type: n.type,
            title: n.title,
            body: n.body,
            readAt: n.read ? new Date(Date.now() - (i + 1) * 3600_000) : null,
            createdAt: new Date(Date.now() - i * 45 * 60_000),
          },
        });
      }
    }
  }

  console.log('Realistic shop dataset added:', {
    branches: allBranches.length,
    services: allServices.length,
    staff: allStaff.length,
    customersPool: allCustomers.length,
    newBookingsInserted: createdBookingsCount,
    newReviewsInserted: createdReviewsCount,
  });
}
