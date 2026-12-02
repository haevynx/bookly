import { type AppLanguage, useAppStore } from '../store/useAppStore';

export interface Translations {
  tabs: {
    home: string;
    search: string;
    appointments: string;
    notifications: string;
    profile: string;
  };
  common: {
    back: string;
    close: string;
    cancel: string;
    reset: string;
    apply: string;
    save: string;
    retry: string;
    all: string;
    optional: string;
    fixed: string;
    loading: string;
    allAreas: string;
  };
  settings: {
    title: string;
    subtitle: string;
    appearanceSection: string;
    themeLabel: string;
    themeSystem: string;
    themeLight: string;
    themeDark: string;
    languageLabel: string;
    languageSubtitle: string;
    securitySection: string;
    biometricTitle: (label: string) => string;
    biometricReady: string;
    biometricUnavailable: string;
    notificationsSection: string;
    remindersTitle: string;
    remindersSub: string;
    promoTitle: string;
    promoSub: string;
    appSection: string;
    replayOnboarding: string;
    replayOnboardingSub: string;
    version: string;
    devServer: string;
    applyApiUrl: string;
    footer: string;
    dangerSection: string;
    deleteAccount: string;
    deleteAccountSub: string;
    deleteSheetTitle: string;
    deleteSheetDesc: string;
    deletePasswordLabel: string;
    deletePasswordPlaceholder: string;
    deleteConfirmBtn: string;
    deleteKeepBtn: string;
    deleteSuccessTitle: string;
    deleteSuccessMsg: string;
  };
  offline: {
    title: string;
    subtitle: string;
  };
  home: {
    discoverTitle: string;
    searchPlaceholder: string;
    featured: string;
    curated: string;
    exploreNearby: string;
    shopsCount: (n: number) => string;
    branchesOpen: (n: number) => string;
    viewAndBook: string;
    instantConfirm: string;
    login: string;
    emptyAreaTitle: string;
    emptyAreaDesc: string;
    viewAllAreas: string;
  };
  search: {
    title: string;
    subtitle: string;
    placeholder: string;
    filterTitle: string;
    categoryLabel: string;
    sortLabel: string;
    sortDefault: string;
    sortBranches: string;
    sortName: string;
    instantSwitchTitle: string;
    instantSwitchSub: string;
    viewResults: (n: number) => string;
    emptyTitle: string;
    emptyDesc: string;
    resetFilters: string;
  };
  appointments: {
    title: string;
    subtitle: string;
    upcoming: string;
    past: string;
    detail: string;
    rebook: string;
    rebookLoading: string;
    rebookSectionTitle: string;
    rebookHint: string;
    guestTitle: string;
    guestDesc: string;
    loginNow: string;
    emptyUpcoming: string;
    emptyPast: string;
    emptyDesc: string;
  };
  notifications: {
    title: string;
    guestSub: string;
    unreadCount: (n: number) => string;
    allReadSub: string;
    markAllRead: string;
    all: string;
    unread: string;
    today: string;
    yesterday: string;
    earlier: string;
    guestTitle: string;
    guestDesc: string;
    emptyUnreadTitle: string;
    emptyUnreadDesc: string;
    emptyAllTitle: string;
    emptyAllDesc: string;
  };
  profile: {
    title: string;
    accountSection: string;
    editProfile: string;
    editProfileSub: string;
    changePassword: string;
    changePasswordSub: string;
    myBookings: string;
    myBookingsSub: string;
    savedWaitlist: string;
    savedWaitlistSub: string;
    appSection: string;
    settings: string;
    settingsSub: string;
    help: string;
    helpSub: string;
    logout: string;
    logoutSheetTitle: string;
    logoutSheetDesc: string;
    logoutThisDevice: string;
    logoutAllDevices: string;
    guestTitle: string;
    guestDesc: string;
    login: string;
    register: string;
  };
  auth: {
    loginTitle: string;
    loginSub: string;
    registerTitle: string;
    registerSub: string;
    forgotTitle: string;
    forgotSub: string;
    email: string;
    password: string;
    fullName: string;
    phone: string;
    forgotLink: string;
    loginBtn: string;
    biometricBtn: (label: string) => string;
    registerBtn: string;
    sendResetBtn: string;
    noAccount: string;
    registerNow: string;
    hasAccount: string;
    loginNow: string;
    rememberedPassword: string;
    backToLogin: string;
  };
  bookingFlow: {
    chooseBranch: string;
    branchesActive: (n: number) => string;
    locationsCount: (n: number) => string;
    viewPricesAndBook: string;
    instantConfirm: string;
    manualConfirm: string;
    branchAddress: string;
    directions: string;
    callBranch: string;
    bookingPolicy: string;
    payAtStoreLine: string;
    cancelDeadlineLine: (mins: number) => string;
    autoConfirmLine: string;
    manualConfirmLine: string;
    teamSection: string;
    staffCount: (n: number) => string;
    servicesSection: string;
    servicesCount: (n: number) => string;
    reviewsSection: string;
    verifiedReviewsCount: (n: number) => string;
    noReviewsYet: string;
    hoursSection: string;
    closed: string;
    priceFrom: string;
    bookNow: string;
    selectServicesTitle: string;
    selectServicesSub: (branchName: string | undefined, max: number) => string;
    continueStaff: string;
    selectStaffTitle: string;
    selectStaffSub: string;
    anyStaffTitle: string;
    anyStaffDesc: string;
    recommendedBadge: string;
    recentPortfolio: string;
    continueSlot: string;
    selectSlotTitle: string;
    stylistAuto: string;
    noSlotsTitle: string;
    noSlotsDesc: string;
    joinWaitlistBtn: string;
    joiningWaitlistBtn: string;
    confirmSlotBtn: (time: string) => string;
    pickSlotHint: string;
    confirmTitle: string;
    confirmSub: string;
    shopAndTime: string;
    selectedServices: string;
    voucherSection: string;
    noteSection: string;
    loginToBook: string;
    confirmBookNow: string;
    successTitle: string;
    successSub: string;
    viewBookingDetail: string;
    addToCalendar: string;
    backHome: string;
    rescheduleTitle: string;
    rescheduleConfirm: (time: string) => string;
    reschedulePickHint: string;
  };
}

const vi: Translations = {
  tabs: {
    home: 'Khám phá',
    search: 'Tìm kiếm',
    appointments: 'Lịch hẹn',
    notifications: 'Thông báo',
    profile: 'Tài khoản',
  },
  common: {
    back: 'Quay lại',
    close: 'Đóng',
    cancel: 'Hủy',
    reset: 'Đặt lại',
    apply: 'Áp dụng',
    save: 'Lưu thay đổi',
    retry: 'Thử lại',
    all: 'Tất cả',
    optional: 'Không bắt buộc',
    fixed: 'Cố định',
    loading: 'Đang tải...',
    allAreas: 'Tất cả khu vực',
  },
  settings: {
    title: 'Cài đặt',
    subtitle: 'Tùy chỉnh trải nghiệm Bookly',
    appearanceSection: 'Giao diện & Ngôn ngữ',
    themeLabel: 'Chế độ hiển thị',
    themeSystem: 'Hệ thống',
    themeLight: 'Sáng',
    themeDark: 'Tối',
    languageLabel: 'Ngôn ngữ',
    languageSubtitle: 'Chuyển đổi giao diện Tiếng Việt / English',
    securitySection: 'Bảo mật',
    biometricTitle: (label) => `Đăng nhập bằng ${label}`,
    biometricReady: 'Khóa và mở lại phiên Bookly an toàn bằng Keychain',
    biometricUnavailable: 'Thiết bị chưa bật sinh trắc học hoặc mật mã',
    notificationsSection: 'Thông báo',
    remindersTitle: 'Nhắc lịch hẹn',
    remindersSub: 'Thông báo xác nhận, đổi giờ và hủy lịch',
    promoTitle: 'Gợi ý cửa hàng mới',
    promoSub: 'Cập nhật Barber & Salon nổi bật gần bạn',
    appSection: 'Ứng dụng',
    replayOnboarding: 'Xem lại giới thiệu ứng dụng',
    replayOnboardingSub: 'Mở lại màn hình Onboarding & Welcome',
    version: 'Phiên bản ứng dụng',
    devServer: 'Cấu hình máy chủ (Dev)',
    applyApiUrl: 'Áp dụng API URL',
    footer: 'Bookly · Nền tảng đặt lịch Barber Shop & Hair Salon',
    dangerSection: 'Quản lý tài khoản',
    deleteAccount: 'Xóa tài khoản vĩnh viễn',
    deleteAccountSub: 'Ẩn danh thông tin cá nhân và đăng xuất mọi thiết bị',
    deleteSheetTitle: 'Xóa tài khoản Bookly',
    deleteSheetDesc:
      'Hành động này không thể hoàn tác. Thông tin cá nhân của bạn sẽ bị ẩn danh và mọi phiên đăng nhập sẽ bị thu hồi ngay lập tức.',
    deletePasswordLabel: 'Mật khẩu hiện tại để xác nhận',
    deletePasswordPlaceholder: 'Nhập mật khẩu của bạn',
    deleteConfirmBtn: 'Xóa tài khoản vĩnh viễn',
    deleteKeepBtn: 'Giữ lại tài khoản',
    deleteSuccessTitle: 'Đã xóa tài khoản',
    deleteSuccessMsg: 'Tài khoản Bookly của bạn đã được đóng an toàn.',
  },
  offline: {
    title: 'Mất kết nối máy chủ',
    subtitle: 'Kiểm tra Wi-Fi hoặc mạng di động rồi thử lại',
  },
  home: {
    discoverTitle: 'Khám phá',
    searchPlaceholder: 'Tìm Barber, Hair Salon, dịch vụ...',
    featured: 'Điểm đến nổi bật',
    curated: 'Chọn lọc',
    exploreNearby: 'Khám phá gần bạn',
    shopsCount: (n) => `${n} cửa hàng`,
    branchesOpen: (n) => `${n} cơ sở đang mở`,
    viewAndBook: 'Xem & Đặt lịch',
    instantConfirm: 'Xác nhận ngay',
    login: 'Đăng nhập',
    emptyAreaTitle: 'Chưa có cửa hàng ở khu vực này',
    emptyAreaDesc: 'Thử mở rộng ra toàn bộ khu vực hoặc đổi bộ lọc danh mục.',
    viewAllAreas: 'Xem tất cả khu vực',
  },
  search: {
    title: 'Tìm kiếm',
    subtitle: 'Barber Shop & Hair Salon theo tên, khu vực và bộ lọc',
    placeholder: 'Tên tiệm, dịch vụ, đường...',
    filterTitle: 'Bộ lọc tìm kiếm',
    categoryLabel: 'Danh mục cửa hàng',
    sortLabel: 'Sắp xếp kết quả',
    sortDefault: 'Đề xuất',
    sortBranches: 'Nhiều cơ sở nhất',
    sortName: 'Tên A–Z',
    instantSwitchTitle: 'Xác nhận tự động ngay',
    instantSwitchSub: 'Chỉ hiện tiệm xác nhận lịch tức thì không cần chờ duyệt',
    viewResults: (n) => `Xem ${n} kết quả`,
    emptyTitle: 'Không tìm thấy cửa hàng phù hợp',
    emptyDesc: 'Thử từ khóa khác hoặc đặt lại khu vực & bộ lọc.',
    resetFilters: 'Đặt lại bộ lọc',
  },
  appointments: {
    title: 'Lịch hẹn',
    subtitle: 'Theo dõi lịch sắp tới và lịch sử sử dụng dịch vụ',
    upcoming: 'Sắp tới',
    past: 'Lịch sử',
    detail: 'Chi tiết',
    rebook: 'Đặt lại',
    rebookLoading: 'Đang mở...',
    rebookSectionTitle: 'Đặt lại nhanh',
    rebookHint:
      'Tự động chọn lại chi nhánh, dịch vụ và chuyên viên cũ để bạn chỉ cần chọn ngày & giờ mới.',
    guestTitle: 'Đăng nhập để xem lịch hẹn',
    guestDesc: 'Các lịch hẹn sắp tới và lịch sử cắt tóc của bạn sẽ hiển thị tại đây.',
    loginNow: 'Đăng nhập ngay',
    emptyUpcoming: 'Chưa có lịch hẹn sắp tới',
    emptyPast: 'Chưa có lịch sử đặt hẹn',
    emptyDesc: 'Khám phá các Barber Shop & Hair Salon để đặt lịch ngay.',
  },
  notifications: {
    title: 'Thông báo',
    guestSub: 'Cập nhật lịch hẹn và trạng thái từ cửa hàng',
    unreadCount: (n) => `${n} chưa đọc`,
    allReadSub: 'Bạn đã xem tất cả thông báo',
    markAllRead: 'Đọc tất cả',
    all: 'Tất cả',
    unread: 'Chưa đọc',
    today: 'Hôm nay',
    yesterday: 'Hôm qua',
    earlier: 'Trước đó',
    guestTitle: 'Đăng nhập để xem thông báo',
    guestDesc: 'Nhận cập nhật ngay khi cửa hàng xác nhận hoặc thay đổi lịch hẹn.',
    emptyUnreadTitle: 'Không có thông báo chưa đọc',
    emptyUnreadDesc: 'Mọi cập nhật mới từ cửa hàng đã được bạn xem qua.',
    emptyAllTitle: 'Chưa có thông báo nào',
    emptyAllDesc: 'Các cập nhật đặt lịch, xác nhận và hủy lịch sẽ xuất hiện tại đây.',
  },
  profile: {
    title: 'Tài khoản',
    accountSection: 'Tài khoản',
    editProfile: 'Chỉnh sửa hồ sơ',
    editProfileSub: 'Họ tên & số điện thoại liên hệ',
    changePassword: 'Đổi mật khẩu & Bảo mật',
    changePasswordSub: 'Cập nhật mật khẩu tài khoản',
    myBookings: 'Lịch hẹn của tôi',
    myBookingsSub: 'Xem lịch sắp tới và lịch sử',
    savedWaitlist: 'Đã lưu & Danh sách chờ',
    savedWaitlistSub: 'Tiệm yêu thích và thông báo slot trống',
    appSection: 'Ứng dụng',
    settings: 'Cài đặt',
    settingsSub: 'Giao diện, ngôn ngữ, sinh trắc học & thông báo',
    help: 'Trợ giúp & Hỗ trợ',
    helpSub: 'Câu hỏi thường gặp & liên hệ Bookly',
    logout: 'Đăng xuất',
    logoutSheetTitle: 'Đăng xuất tài khoản',
    logoutSheetDesc:
      'Chọn đăng xuất trên thiết bị này hoặc thu hồi phiên trên mọi thiết bị đã đăng nhập.',
    logoutThisDevice: 'Đăng xuất thiết bị này',
    logoutAllDevices: 'Đăng xuất khỏi mọi thiết bị',
    guestTitle: 'Chào mừng đến với Bookly',
    guestDesc:
      'Đăng nhập để đặt lịch nhanh chóng, lưu thông tin cá nhân và theo dõi mọi cuộc hẹn.',
    login: 'Đăng nhập',
    register: 'Tạo tài khoản mới',
  },
  auth: {
    loginTitle: 'Đăng nhập',
    loginSub: 'Chào mừng trở lại. Tiếp tục đặt lịch và theo dõi cuộc hẹn của bạn.',
    registerTitle: 'Tạo tài khoản',
    registerSub: 'Đặt lịch Barber & Salon chuẩn chỉnh chỉ trong 30 giây.',
    forgotTitle: 'Khôi phục mật khẩu',
    forgotSub: 'Nhập email đã đăng ký để nhận hướng dẫn đặt lại mật khẩu tài khoản.',
    email: 'Email',
    password: 'Mật khẩu',
    fullName: 'Họ và tên',
    phone: 'Số điện thoại',
    forgotLink: 'Quên mật khẩu?',
    loginBtn: 'Đăng nhập',
    biometricBtn: (label) => `Đăng nhập bằng ${label}`,
    registerBtn: 'Tạo tài khoản',
    sendResetBtn: 'Gửi yêu cầu khôi phục',
    noAccount: 'Chưa có tài khoản Bookly?',
    registerNow: 'Đăng ký ngay',
    hasAccount: 'Đã có tài khoản Bookly?',
    loginNow: 'Đăng nhập',
    rememberedPassword: 'Đã nhớ mật khẩu?',
    backToLogin: 'Quay lại đăng nhập',
  },
  bookingFlow: {
    chooseBranch: 'Chọn chi nhánh',
    branchesActive: (n) => `${n} cơ sở hoạt động`,
    locationsCount: (n) => `${n} địa điểm`,
    viewPricesAndBook: 'Xem bảng giá, chuyên viên & đặt lịch',
    instantConfirm: 'Xác nhận ngay',
    manualConfirm: 'Chờ duyệt',
    branchAddress: 'Địa chỉ chi nhánh',
    directions: 'Chỉ đường',
    callBranch: 'Gọi chi nhánh',
    bookingPolicy: 'Chính sách đặt lịch',
    payAtStoreLine: 'Thanh toán trực tiếp tại cửa hàng (không cần cọc)',
    cancelDeadlineLine: (mins) =>
      `Miễn phí hủy/đổi lịch trước ít nhất ${mins} phút`,
    autoConfirmLine: 'Xác nhận tự động ngay khi giữ chỗ thành công',
    manualConfirmLine: 'Cửa hàng xác nhận lịch hẹn trực tiếp qua thông báo',
    teamSection: 'Đội ngũ chuyên viên',
    staffCount: (n) => `${n} chuyên viên`,
    servicesSection: 'Bảng giá dịch vụ',
    servicesCount: (n) => `${n} dịch vụ`,
    reviewsSection: 'Đánh giá từ khách hàng',
    verifiedReviewsCount: (n) => `${n} đánh giá xác thực`,
    noReviewsYet:
      'Chưa có đánh giá nào khớp bộ lọc này. Hãy đặt lịch và chia sẻ trải nghiệm của bạn!',
    hoursSection: 'Giờ mở cửa',
    closed: 'Đóng cửa',
    priceFrom: 'Giá chỉ từ',
    bookNow: 'Đặt lịch ngay',
    selectServicesTitle: 'Chọn dịch vụ',
    selectServicesSub: (branchName, max) =>
      branchName
        ? `${branchName} · Tối đa ${max} dịch vụ`
        : `Chọn tối đa ${max} dịch vụ`,
    continueStaff: 'Tiếp tục: Chọn chuyên viên',
    selectStaffTitle: 'Chọn chuyên viên',
    selectStaffSub: 'Chuyên viên thực hiện được toàn bộ dịch vụ bạn chọn',
    anyStaffTitle: 'Bất kỳ chuyên viên nào',
    anyStaffDesc:
      'Tự động chọn thợ trống lịch sớm nhất với nhiều khung giờ nhất.',
    recommendedBadge: 'Khuyên dùng',
    recentPortfolio: 'Tác phẩm gần đây',
    continueSlot: 'Tiếp tục: Chọn ngày & giờ',
    selectSlotTitle: 'Chọn ngày & giờ',
    stylistAuto: 'Chuyên viên: Tự động phân bổ',
    noSlotsTitle: 'Không còn khung giờ trống',
    noSlotsDesc:
      'Chi nhánh hoặc nhân viên đã kín lịch trong ngày này. Bạn có thể chọn ngày khác hoặc đăng ký nhận thông báo ngay khi có người hủy lịch.',
    joinWaitlistBtn: 'Nhận báo khi có slot trống',
    joiningWaitlistBtn: 'Đang đăng ký...',
    confirmSlotBtn: (time) => `Xác nhận khung giờ ${time}`,
    pickSlotHint: 'Chọn 1 khung giờ để tiếp tục',
    confirmTitle: 'Xác nhận đặt lịch',
    confirmSub: 'Kiểm tra kỹ thông tin trước khi giữ chỗ',
    shopAndTime: 'Cửa hàng & thời gian',
    selectedServices: 'Dịch vụ đã chọn',
    voucherSection: 'Mã giảm giá & Ưu đãi',
    noteSection: 'Ghi chú',
    loginToBook: 'Đăng nhập để hoàn tất đặt lịch',
    confirmBookNow: 'Xác nhận đặt lịch ngay',
    successTitle: 'Giữ chỗ thành công',
    successSub: 'Lịch hẹn của bạn đã được lưu trên hệ thống Bookly',
    viewBookingDetail: 'Xem chi tiết lịch hẹn',
    addToCalendar: 'Thêm vào Lịch điện thoại',
    backHome: 'Về trang chủ',
    rescheduleTitle: 'Đổi khung giờ',
    rescheduleConfirm: (time) => `Xác nhận đổi sang ${time}`,
    reschedulePickHint: 'Chọn khung giờ mới',
  },
};

const en: Translations = {
  tabs: {
    home: 'Explore',
    search: 'Search',
    appointments: 'Bookings',
    notifications: 'Inbox',
    profile: 'Account',
  },
  common: {
    back: 'Back',
    close: 'Close',
    cancel: 'Cancel',
    reset: 'Reset',
    apply: 'Apply',
    save: 'Save changes',
    retry: 'Try again',
    all: 'All',
    optional: 'Optional',
    fixed: 'Fixed',
    loading: 'Loading...',
    allAreas: 'All areas',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Customize your Bookly experience',
    appearanceSection: 'Appearance & Language',
    themeLabel: 'Appearance',
    themeSystem: 'System',
    themeLight: 'Light',
    themeDark: 'Dark',
    languageLabel: 'Language',
    languageSubtitle: 'Switch between Vietnamese and English',
    securitySection: 'Security',
    biometricTitle: (label) => `Sign in with ${label}`,
    biometricReady: 'Securely unlock your Bookly session via Keychain',
    biometricUnavailable: 'Biometrics or device passcode is not enabled',
    notificationsSection: 'Notifications',
    remindersTitle: 'Appointment reminders',
    remindersSub: 'Updates for confirmations, reschedules & cancellations',
    promoTitle: 'New shop highlights',
    promoSub: 'Featured Barber Shops & Hair Salons near you',
    appSection: 'Application',
    replayOnboarding: 'Replay app intro',
    replayOnboardingSub: 'Revisit the Onboarding & Welcome screens',
    version: 'App version',
    devServer: 'Server Configuration (Dev)',
    applyApiUrl: 'Apply API URL',
    footer: 'Bookly · Barber Shop & Hair Salon Booking',
    dangerSection: 'Account management',
    deleteAccount: 'Delete account permanently',
    deleteAccountSub: 'Anonymize personal data and sign out all devices',
    deleteSheetTitle: 'Delete Bookly account',
    deleteSheetDesc:
      'This action cannot be undone. Your personal details will be anonymized and all active sessions will be revoked immediately.',
    deletePasswordLabel: 'Current password to confirm',
    deletePasswordPlaceholder: 'Enter your password',
    deleteConfirmBtn: 'Delete account permanently',
    deleteKeepBtn: 'Keep my account',
    deleteSuccessTitle: 'Account deleted',
    deleteSuccessMsg: 'Your Bookly account has been closed safely.',
  },
  offline: {
    title: 'Server unreachable',
    subtitle: 'Check your Wi-Fi or mobile connection and retry',
  },
  home: {
    discoverTitle: 'Explore',
    searchPlaceholder: 'Search Barber, Hair Salon, services...',
    featured: 'Featured spots',
    curated: 'Curated',
    exploreNearby: 'Explore nearby',
    shopsCount: (n) => `${n} shops`,
    branchesOpen: (n) => `${n} branches open`,
    viewAndBook: 'View & Book',
    instantConfirm: 'Instant confirm',
    login: 'Sign in',
    emptyAreaTitle: 'No shops in this area yet',
    emptyAreaDesc: 'Try expanding to all areas or switching category filters.',
    viewAllAreas: 'View all areas',
  },
  search: {
    title: 'Search',
    subtitle: 'Find Barber Shops & Hair Salons by name, area & filters',
    placeholder: 'Shop name, service, street...',
    filterTitle: 'Search filters',
    categoryLabel: 'Category',
    sortLabel: 'Sort by',
    sortDefault: 'Recommended',
    sortBranches: 'Most branches',
    sortName: 'Name A–Z',
    instantSwitchTitle: 'Instant confirmation only',
    instantSwitchSub: 'Show shops that confirm bookings automatically',
    viewResults: (n) => `Show ${n} results`,
    emptyTitle: 'No matching shops found',
    emptyDesc: 'Try another keyword or reset your area and filters.',
    resetFilters: 'Reset filters',
  },
  appointments: {
    title: 'Bookings',
    subtitle: 'Track upcoming appointments and past visits',
    upcoming: 'Upcoming',
    past: 'History',
    detail: 'Details',
    rebook: 'Book again',
    rebookLoading: 'Opening...',
    rebookSectionTitle: 'Quick rebook',
    rebookHint:
      'Pre-fills this branch, services, and stylist so you only need to pick a new date and time.',
    guestTitle: 'Sign in to view bookings',
    guestDesc: 'Your upcoming appointments and booking history will appear here.',
    loginNow: 'Sign in now',
    emptyUpcoming: 'No upcoming appointments',
    emptyPast: 'No booking history yet',
    emptyDesc: 'Explore Barber Shops & Hair Salons to book your next visit.',
  },
  notifications: {
    title: 'Inbox',
    guestSub: 'Live booking updates and confirmations from shops',
    unreadCount: (n) => `${n} unread`,
    allReadSub: 'You are all caught up',
    markAllRead: 'Mark all read',
    all: 'All',
    unread: 'Unread',
    today: 'Today',
    yesterday: 'Yesterday',
    earlier: 'Earlier',
    guestTitle: 'Sign in to view notifications',
    guestDesc: 'Get instant updates when shops confirm or update your bookings.',
    emptyUnreadTitle: 'No unread notifications',
    emptyUnreadDesc: 'You have read all updates from your shops.',
    emptyAllTitle: 'No notifications yet',
    emptyAllDesc: 'Booking confirmations, reschedules, and alerts appear here.',
  },
  profile: {
    title: 'Account',
    accountSection: 'Account',
    editProfile: 'Edit profile',
    editProfileSub: 'Full name & contact phone number',
    changePassword: 'Password & Security',
    changePasswordSub: 'Update your account password',
    myBookings: 'My bookings',
    myBookingsSub: 'View upcoming visits and history',
    savedWaitlist: 'Saved & Waitlist',
    savedWaitlistSub: 'Favorite shops and active slot alerts',
    appSection: 'App',
    settings: 'Settings',
    settingsSub: 'Appearance, language, biometrics & notifications',
    help: 'Help & Support',
    helpSub: 'FAQs & contact Bookly support',
    logout: 'Sign out',
    logoutSheetTitle: 'Sign out of Bookly',
    logoutSheetDesc:
      'Sign out of this device or revoke sessions across all signed-in devices.',
    logoutThisDevice: 'Sign out of this device',
    logoutAllDevices: 'Sign out of all devices',
    guestTitle: 'Welcome to Bookly',
    guestDesc:
      'Sign in to book appointments in 30 seconds and manage all your visits.',
    login: 'Sign in',
    register: 'Create account',
  },
  auth: {
    loginTitle: 'Sign in',
    loginSub: 'Welcome back. Manage your appointments effortlessly.',
    registerTitle: 'Create account',
    registerSub: 'Book trusted Barber Shops & Hair Salons in 30 seconds.',
    forgotTitle: 'Reset password',
    forgotSub: 'Enter your registered email to receive reset instructions.',
    email: 'Email',
    password: 'Password',
    fullName: 'Full name',
    phone: 'Phone number',
    forgotLink: 'Forgot password?',
    loginBtn: 'Sign in',
    biometricBtn: (label) => `Sign in with ${label}`,
    registerBtn: 'Create account',
    sendResetBtn: 'Send reset instructions',
    noAccount: 'New to Bookly?',
    registerNow: 'Create account',
    hasAccount: 'Already have an account?',
    loginNow: 'Sign in',
    rememberedPassword: 'Remembered your password?',
    backToLogin: 'Back to sign in',
  },
  bookingFlow: {
    chooseBranch: 'Select a branch',
    branchesActive: (n) => `${n} active branches`,
    locationsCount: (n) => `${n} locations`,
    viewPricesAndBook: 'View services, stylists & book',
    instantConfirm: 'Instant confirm',
    manualConfirm: 'Approval required',
    branchAddress: 'Branch address',
    directions: 'Directions',
    callBranch: 'Call branch',
    bookingPolicy: 'Booking policy',
    payAtStoreLine: 'Pay directly at the store (no deposit required)',
    cancelDeadlineLine: (mins) =>
      `Free reschedule or cancellation at least ${mins} min prior`,
    autoConfirmLine: 'Automatically confirmed immediately upon booking',
    manualConfirmLine: 'Confirmed directly by the shop via notification',
    teamSection: 'Specialists',
    staffCount: (n) => `${n} specialists`,
    servicesSection: 'Service menu',
    servicesCount: (n) => `${n} services`,
    reviewsSection: 'Verified customer reviews',
    verifiedReviewsCount: (n) => `${n} verified reviews`,
    noReviewsYet:
      'No reviews match this filter yet. Book a visit and share your experience!',
    hoursSection: 'Opening hours',
    closed: 'Closed',
    priceFrom: 'Starting from',
    bookNow: 'Book now',
    selectServicesTitle: 'Select services',
    selectServicesSub: (branchName, max) =>
      branchName ? `${branchName} · Up to ${max} services` : `Up to ${max} services`,
    continueStaff: 'Continue: Choose specialist',
    selectStaffTitle: 'Choose specialist',
    selectStaffSub: 'Specialists qualified for all your selected services',
    anyStaffTitle: 'Any available specialist',
    anyStaffDesc:
      'Automatically assigns the earliest available specialist with the most slots.',
    recommendedBadge: 'Recommended',
    recentPortfolio: 'Recent work',
    continueSlot: 'Continue: Date & time',
    selectSlotTitle: 'Select date & time',
    stylistAuto: 'Specialist: Auto-assigned',
    noSlotsTitle: 'No available time slots',
    noSlotsDesc:
      'Fully booked on this day. Pick another day or join the waitlist to get notified immediately when someone cancels.',
    joinWaitlistBtn: 'Notify me if a slot opens',
    joiningWaitlistBtn: 'Joining waitlist...',
    confirmSlotBtn: (time) => `Confirm ${time} slot`,
    pickSlotHint: 'Pick a time slot to continue',
    confirmTitle: 'Confirm booking',
    confirmSub: 'Review your details before reserving',
    shopAndTime: 'Shop & time',
    selectedServices: 'Selected services',
    voucherSection: 'Vouchers & promotions',
    noteSection: 'Note',
    loginToBook: 'Sign in to complete booking',
    confirmBookNow: 'Confirm & book now',
    successTitle: 'Booking confirmed',
    successSub: 'Your appointment has been saved on Bookly',
    viewBookingDetail: 'View booking details',
    addToCalendar: 'Add to calendar',
    backHome: 'Back to home',
    rescheduleTitle: 'Reschedule slot',
    rescheduleConfirm: (time) => `Confirm move to ${time}`,
    reschedulePickHint: 'Select a new time slot',
  },
};

const DICTIONARIES: Record<AppLanguage, Translations> = { vi, en };

export function useI18n(): {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: Translations;
} {
  const language = useAppStore((s) => s.language);
  const setLanguage = useAppStore((s) => s.setLanguage);
  return {
    language,
    setLanguage,
    t: DICTIONARIES[language],
  };
}
