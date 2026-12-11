import type {
  AuthResponseData,
  BookingStatus,
  BusinessAnalyticsOverview,
  BusinessCategory,
  BusinessCustomerDetail,
  BusinessCustomerSummary,
  BusinessMemberItem,
  BusinessMemberRole,
  BusinessStatus,
  BusinessWaitlistItem,
  ChatMessageItem,
  ConversationItem,
  ForgotPasswordResponse,
  NotificationItem,
  PaymentStatus,
  ReviewItem,
  ServiceCategoryItem,
  ServicePackageItem,
  StaffPortfolioImageItem,
  UserProfile,
  VoucherDiscountType,
  VoucherItem,
  WaitlistStatus,
} from '@bookly/shared-types';
import {
  adminPaginatedRequest,
  adminRequest,
  adminUploadFile,
} from './httpClient';

export interface UploadedMediaItem {
  url: string;
  mediaType: 'image' | 'video';
  mimeType: string;
  sizeBytes: number;
  originalName: string;
}

export type MediaUploadFolder =
  | 'branding'
  | 'branches'
  | 'portfolio'
  | 'chat'
  | 'general';

export function resolveAdminMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed;
  }
  const configuredApi =
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    'http://localhost:3000/api/v1';
  // If using same-origin relative proxy ("/api/v1"), keep "/uploads/..." relative too
  if (configuredApi.startsWith('/')) {
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }
  const apiBase = configuredApi
    .replace(/\/api\/v\d+\/?$/i, '')
    .replace(/\/+$/, '');
  return `${apiBase}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

export interface AdminConversationItem extends ConversationItem {
  customer: {
    id: string;
    fullName: string;
    phone: string | null;
    email: string;
  };
}

export interface AdminServicePackageItem extends ServicePackageItem {
  branchName: string | null;
  soldCount: number;
  createdAt: string;
}

export interface AdminOperatingHourItem {
  dayOfWeek: number;
  openMinute: number | null;
  closeMinute: number | null;
  isClosed: boolean;
}

export interface AdminBranchClosureItem {
  id: string;
  startAt: string;
  endAt: string;
  reason: string | null;
}

export interface AdminStaffScheduleItem {
  dayOfWeek: number;
  startMinute: number | null;
  endMinute: number | null;
  breakStartMinute: number | null;
  breakEndMinute: number | null;
  isWorking: boolean;
}

export interface AdminStaffTimeOffItem {
  id: string;
  startAt: string;
  endAt: string;
  reason: string | null;
}

export interface PlatformBusinessItem {
  id: string;
  name: string;
  slug: string;
  category: string;
  status: BusinessStatus;
  phone: string | null;
  ratingAvg: number;
  reviewCount: number;
  owner: { id: string; fullName: string; email: string };
  branchesCount: number;
  bookingsCount: number;
  staffCount: number;
  createdAt: string;
}

export interface MyBusinessItem {
  membershipId: string;
  role: BusinessMemberRole;
  branchId: string | null;
  business: {
    id: string;
    name: string;
    slug: string;
    category: string;
    status: string;
  };
}

export interface AdminBranchImageItem {
  id: string;
  url: string;
  altText?: string | null;
  sortOrder?: number;
  isCover?: boolean;
}

export interface AdminBranchItem {
  id: string;
  name: string;
  slug?: string;
  phone?: string | null;
  addressLine: string;
  ward?: string | null;
  district: string;
  city: string;
  slotIntervalMinutes?: number;
  cancellationDeadlineMinutes?: number;
  autoConfirmBookings?: boolean;
  isActive?: boolean;
  ratingAvg?: number;
  reviewCount?: number;
  images?: AdminBranchImageItem[];
}

export interface AdminBusinessDetail {
  id: string;
  name: string;
  slug: string;
  category: BusinessCategory;
  description?: string | null;
  logoUrl?: string | null;
  coverUrl?: string | null;
  phone?: string | null;
  email?: string | null;
  status: BusinessStatus;
  branches: AdminBranchItem[];
}

export interface AdminAvailabilitySlot {
  startAt: string;
  endAt: string;
  localStartTime: string;
  localEndTime: string;
  availableStaffIds: string[];
}

export interface AdminBranchAvailability {
  branchId: string;
  date: string;
  timezone: string;
  totalDurationMinutes: number;
  slots: AdminAvailabilitySlot[];
}

export interface AdminBranchServiceConfig {
  branchId: string;
  serviceId: string;
  isAvailable: boolean;
  priceOverrideAmount: number | null;
  durationOverrideMinutes: number | null;
  effectivePriceAmount: number;
  effectiveDurationMinutes: number;
  service: {
    id: string;
    name: string;
    durationMinutes: number;
    priceAmount: number;
    currency: string;
    isActive: boolean;
  };
}

export interface AdminBaseService {
  id: string;
  categoryId?: string | null;
  category?: { id: string; name: string } | null;
  name: string;
  description?: string | null;
  durationMinutes: number;
  priceAmount: number;
  currency: string;
  isActive: boolean;
}

export interface AdminStaffItem {
  id: string;
  displayName: string;
  title: string | null;
  isBookable: boolean;
  isActive: boolean;
  branch: { id: string; name: string };
  portfolioImages?: StaffPortfolioImageItem[];
  staffServices: Array<{
    serviceId: string;
    priceOverrideAmount: number | null;
    durationOverrideMinutes: number | null;
    service: { id: string; name: string };
  }>;
}

export interface AdminBookingItem {
  id: string;
  bookingCode: string;
  status: BookingStatus;
  startAt: string;
  endAt: string;
  totalDurationMinutes: number;
  totalPriceAmount: number;
  discountAmount?: number;
  voucherCodeSnapshot?: string | null;
  packageNameSnapshot?: string | null;
  bookedForName?: string | null;
  bookedForPhone?: string | null;
  checkedInAt?: string | null;
  paymentStatus: PaymentStatus;
  customerNote: string | null;
  internalNote: string | null;
  branch: { id: string; name: string };
  staff: { id: string; displayName: string };
  customer?: { id: string; fullName: string; phone: string | null; email: string };
  items: Array<{
    id: string;
    serviceName: string;
    durationMinutes: number;
    unitPrice: number;
  }>;
}

export const adminApi = {
  login(email: string, password: string) {
    return adminRequest<AuthResponseData>('/auth/login', {
      method: 'POST',
      body: { email, password },
      skipAuth: true,
    });
  },

  register(payload: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
  }) {
    return adminRequest<AuthResponseData>('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
  },

  forgotPassword(email: string) {
    return adminRequest<ForgotPasswordResponse>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
      skipAuth: true,
    });
  },

  resetPassword(payload: { email: string; code: string; newPassword: string }) {
    return adminRequest<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
  },

  logout(refreshToken: string) {
    return adminRequest<void>('/auth/logout', {
      method: 'POST',
      body: { refreshToken },
    });
  },

  logoutAll() {
    return adminRequest<void>('/auth/logout-all', {
      method: 'POST',
    });
  },

  getMe() {
    return adminRequest<UserProfile>('/users/me');
  },

  uploadMedia(file: File, folder: MediaUploadFolder = 'general') {
    return adminUploadFile<UploadedMediaItem>(
      `/media/upload?folder=${folder}`,
      file,
    );
  },

  uploadMyAvatar(dataUrl: string) {
    return adminRequest<UserProfile>('/users/me/avatar', {
      method: 'POST',
      body: { dataUrl },
    });
  },

  removeMyAvatar() {
    return adminRequest<UserProfile>('/users/me/avatar', {
      method: 'DELETE',
    });
  },

  updateMe(payload: { fullName?: string; phone?: string }) {
    return adminRequest<UserProfile>('/users/me', {
      method: 'PATCH',
      body: payload,
    });
  },

  changeMyPassword(payload: { currentPassword: string; newPassword: string }) {
    return adminRequest<{ message: string }>('/users/me/password', {
      method: 'PATCH',
      body: payload,
    });
  },

  createBusiness(payload: {
    name: string;
    category: BusinessCategory;
    description?: string;
    phone?: string;
    email?: string;
  }) {
    return adminRequest<{ id: string; name: string }>('/businesses', {
      method: 'POST',
      body: payload,
    });
  },

  updateBusiness(
    businessId: string,
    payload: {
      name?: string;
      category?: BusinessCategory;
      description?: string;
      phone?: string;
      email?: string;
      logoUrl?: string;
      coverUrl?: string;
    },
  ) {
    return adminRequest<AdminBusinessDetail>(`/businesses/${businessId}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  listMyBusinesses() {
    return adminRequest<MyBusinessItem[]>('/my/businesses');
  },

  getBusinessWithBranches(businessId: string) {
    return adminRequest<AdminBusinessDetail>(`/businesses/${businessId}`);
  },

  getAnalyticsOverview(
    businessId: string,
    params?: { branchId?: string; from?: string; to?: string },
  ) {
    const parts = [
      ...(params?.branchId ? [`branchId=${params.branchId}`] : []),
      ...(params?.from ? [`from=${params.from}`] : []),
      ...(params?.to ? [`to=${params.to}`] : []),
    ];
    const qs = parts.length > 0 ? `?${parts.join('&')}` : '';
    return adminRequest<BusinessAnalyticsOverview>(
      `/businesses/${businessId}/analytics/overview${qs}`,
    );
  },

  listBusinessBookings(
    businessId: string,
    params?: {
      status?: string;
      search?: string;
      branchId?: string;
      staffId?: string;
      dateFrom?: string;
      dateTo?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const parts = [
      `page=${params?.page ?? 1}`,
      `limit=${params?.limit ?? 50}`,
      ...(params?.status ? [`status=${params.status}`] : []),
      ...(params?.search
        ? [`search=${encodeURIComponent(params.search.trim())}`]
        : []),
      ...(params?.branchId ? [`branchId=${params.branchId}`] : []),
      ...(params?.staffId ? [`staffId=${params.staffId}`] : []),
      ...(params?.dateFrom
        ? [`dateFrom=${encodeURIComponent(params.dateFrom)}`]
        : []),
      ...(params?.dateTo
        ? [`dateTo=${encodeURIComponent(params.dateTo)}`]
        : []),
    ];
    return adminPaginatedRequest<AdminBookingItem>(
      `/businesses/${businessId}/bookings?${parts.join('&')}`,
    );
  },

  getBranchAvailability(
    branchId: string,
    params: { date: string; serviceIds: string[]; staffId?: string },
  ) {
    const query = new URLSearchParams();
    query.set('date', params.date);
    query.set('serviceIds', params.serviceIds.join(','));
    if (params.staffId) {
      query.set('staffId', params.staffId);
    }
    return adminRequest<AdminBranchAvailability>(
      `/branches/${branchId}/availability?${query.toString()}`,
    );
  },

  createBooking(
    payload: {
      branchId: string;
      serviceIds: string[];
      staffId?: string | null;
      startAt: string;
      customerNote?: string;
      bookedForName?: string;
      bookedForPhone?: string;
    },
    idempotencyKey?: string,
  ) {
    return adminRequest<AdminBookingItem>('/bookings', {
      method: 'POST',
      body: payload,
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    });
  },

  rescheduleBooking(
    bookingId: string,
    payload: { startAt: string; staffId?: string; reason?: string },
  ) {
    return adminRequest<AdminBookingItem>(`/bookings/${bookingId}/reschedule`, {
      method: 'PATCH',
      body: payload,
    });
  },

  confirmBooking(bookingId: string) {
    return adminRequest<AdminBookingItem>(`/bookings/${bookingId}/confirm`, {
      method: 'PATCH',
    });
  },

  rejectBooking(bookingId: string, reason: string) {
    return adminRequest<AdminBookingItem>(`/bookings/${bookingId}/reject`, {
      method: 'PATCH',
      body: { reason },
    });
  },

  startBooking(bookingId: string) {
    return adminRequest<AdminBookingItem>(`/bookings/${bookingId}/start`, {
      method: 'PATCH',
    });
  },

  completeBooking(
    bookingId: string,
    payload?: PaymentStatus | { paymentStatus?: PaymentStatus; internalNote?: string },
  ) {
    const body =
      typeof payload === 'string'
        ? { paymentStatus: payload }
        : payload ?? {};
    return adminRequest<AdminBookingItem>(`/bookings/${bookingId}/complete`, {
      method: 'PATCH',
      body,
    });
  },

  updateInternalNote(bookingId: string, internalNote: string | null) {
    return adminRequest<AdminBookingItem>(
      `/bookings/${bookingId}/internal-note`,
      {
        method: 'PATCH',
        body: { internalNote },
      },
    );
  },

  markNoShow(bookingId: string) {
    return adminRequest<AdminBookingItem>(`/bookings/${bookingId}/no-show`, {
      method: 'PATCH',
    });
  },

  cancelBooking(bookingId: string, reason: string) {
    return adminRequest<AdminBookingItem>(`/bookings/${bookingId}/cancel`, {
      method: 'PATCH',
      body: { reason },
    });
  },

  updatePaymentStatus(bookingId: string, paymentStatus: PaymentStatus) {
    return adminRequest<AdminBookingItem>(
      `/bookings/${bookingId}/payment-status`,
      {
        method: 'PATCH',
        body: { paymentStatus },
      },
    );
  },

  listServiceCategories(businessId: string) {
    return adminRequest<ServiceCategoryItem[]>(
      `/businesses/${businessId}/service-categories`,
    );
  },

  createServiceCategory(
    businessId: string,
    payload: { name: string; sortOrder?: number },
  ) {
    return adminRequest<ServiceCategoryItem>(
      `/businesses/${businessId}/service-categories`,
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  updateServiceCategory(
    businessId: string,
    categoryId: string,
    payload: { name?: string; sortOrder?: number; isActive?: boolean },
  ) {
    return adminRequest<ServiceCategoryItem>(
      `/businesses/${businessId}/service-categories/${categoryId}`,
      {
        method: 'PATCH',
        body: payload,
      },
    );
  },

  deleteServiceCategory(businessId: string, categoryId: string) {
    return adminRequest<void>(
      `/businesses/${businessId}/service-categories/${categoryId}`,
      { method: 'DELETE' },
    );
  },

  listBaseServices(businessId: string) {
    return adminRequest<AdminBaseService[]>(`/businesses/${businessId}/services`);
  },

  createBaseService(
    businessId: string,
    payload: {
      name: string;
      description?: string;
      categoryId?: string | null;
      durationMinutes: number;
      priceAmount: number;
      enableForAllBranches: boolean;
    },
  ) {
    return adminRequest<AdminBaseService>(
      `/businesses/${businessId}/services`,
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  updateBaseService(
    businessId: string,
    serviceId: string,
    payload: {
      name?: string;
      description?: string;
      categoryId?: string | null;
      durationMinutes?: number;
      priceAmount?: number;
      isActive?: boolean;
    },
  ) {
    return adminRequest<AdminBaseService>(
      `/businesses/${businessId}/services/${serviceId}`,
      {
        method: 'PATCH',
        body: payload,
      },
    );
  },

  deleteBaseService(businessId: string, serviceId: string) {
    return adminRequest<void>(
      `/businesses/${businessId}/services/${serviceId}`,
      { method: 'DELETE' },
    );
  },

  listBranchServices(businessId: string, branchId: string) {
    return adminRequest<AdminBranchServiceConfig[]>(
      `/businesses/${businessId}/branches/${branchId}/services`,
    );
  },

  upsertBranchService(
    businessId: string,
    branchId: string,
    serviceId: string,
    payload: {
      isAvailable?: boolean;
      priceOverrideAmount?: number | null;
      durationOverrideMinutes?: number | null;
    },
  ) {
    return adminRequest<AdminBranchServiceConfig>(
      `/businesses/${businessId}/branches/${branchId}/services/${serviceId}`,
      {
        method: 'PATCH',
        body: payload,
      },
    );
  },

  listStaff(businessId: string) {
    return adminRequest<AdminStaffItem[]>(`/businesses/${businessId}/staff`);
  },

  createStaff(
    businessId: string,
    payload: { branchId: string; displayName: string; title?: string },
  ) {
    return adminRequest<AdminStaffItem>(`/businesses/${businessId}/staff`, {
      method: 'POST',
      body: payload,
    });
  },

  listNotifications(params?: {
    page?: number;
    limit?: number;
    unreadOnly?: boolean;
  }) {
    const parts = [
      `page=${params?.page ?? 1}`,
      `limit=${params?.limit ?? 20}`,
      ...(params?.unreadOnly ? ['unreadOnly=true'] : []),
    ];
    return adminPaginatedRequest<NotificationItem>(
      `/notifications?${parts.join('&')}`,
    );
  },

  markNotificationRead(id: string) {
    return adminRequest<NotificationItem>(`/notifications/${id}/read`, {
      method: 'PATCH',
    });
  },

  markAllNotificationsRead() {
    return adminRequest<{ updatedCount: number }>('/notifications/read-all', {
      method: 'PATCH',
    });
  },

  adminListUsers(search?: string, page = 1, limit = 25) {
    const qs = search
      ? `?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}`
      : `?page=${page}&limit=${limit}`;
    return adminPaginatedRequest<UserProfile>(`/admin/users${qs}`);
  },

  adminUpdateUserStatus(userId: string, isActive: boolean) {
    return adminRequest<UserProfile>(`/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: { isActive },
    });
  },

  listBusinessReviews(
    businessId: string,
    params?: { unansweredOnly?: boolean; page?: number; limit?: number },
  ) {
    const page = params?.page ?? 1;
    const limit = params?.limit ?? 20;
    const qs = params?.unansweredOnly
      ? `?page=${page}&limit=${limit}&unansweredOnly=true`
      : `?page=${page}&limit=${limit}`;
    return adminPaginatedRequest<ReviewItem>(
      `/businesses/${businessId}/reviews${qs}`,
    );
  },

  replyToReview(businessId: string, reviewId: string, reply: string) {
    return adminRequest<ReviewItem>(
      `/businesses/${businessId}/reviews/${reviewId}/reply`,
      {
        method: 'PATCH',
        body: { reply },
      },
    );
  },

  checkInBooking(businessId: string, bookingCode: string) {
    return adminRequest<AdminBookingItem>(
      `/businesses/${businessId}/bookings/check-in`,
      {
        method: 'POST',
        body: { bookingCode },
      },
    );
  },

  listBusinessVouchers(businessId: string) {
    return adminRequest<VoucherItem[]>(`/businesses/${businessId}/vouchers`);
  },

  createVoucher(
    businessId: string,
    payload: {
      code: string;
      title: string;
      description?: string;
      branchId?: string;
      discountType: VoucherDiscountType;
      discountValue: number;
      maxDiscountAmount?: number;
      minOrderAmount?: number;
      usageLimit?: number;
      startsAt: string;
      expiresAt: string;
    },
  ) {
    return adminRequest<VoucherItem>(`/businesses/${businessId}/vouchers`, {
      method: 'POST',
      body: payload,
    });
  },

  toggleVoucherStatus(businessId: string, voucherId: string, isActive: boolean) {
    return adminRequest<VoucherItem>(
      `/businesses/${businessId}/vouchers/${voucherId}/status`,
      {
        method: 'PATCH',
        body: { isActive },
      },
    );
  },

  addStaffPortfolioImage(
    businessId: string,
    staffId: string,
    payload: { url: string; caption?: string },
  ) {
    return adminRequest<StaffPortfolioImageItem>(
      `/businesses/${businessId}/staff/${staffId}/portfolio`,
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  deleteStaffPortfolioImage(
    businessId: string,
    staffId: string,
    imageId: string,
  ) {
    return adminRequest<void>(
      `/businesses/${businessId}/staff/${staffId}/portfolio/${imageId}`,
      {
        method: 'DELETE',
      },
    );
  },

  // --- Chat (Business 1-on-1 Inbox) ---
  listBusinessConversations(businessId: string) {
    return adminRequest<{
      conversations: AdminConversationItem[];
      totalUnread: number;
    }>(`/businesses/${businessId}/chat/conversations`);
  },

  listBusinessConversationMessages(businessId: string, conversationId: string) {
    return adminRequest<{
      conversation: AdminConversationItem;
      messages: ChatMessageItem[];
    }>(`/businesses/${businessId}/chat/conversations/${conversationId}/messages`);
  },

  sendShopMessage(
    businessId: string,
    conversationId: string,
    payload: { content?: string; imageDataUrl?: string; mediaUrl?: string },
  ) {
    return adminRequest<ChatMessageItem>(
      `/businesses/${businessId}/chat/conversations/${conversationId}/messages`,
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  // --- Service Packages (Multi-Session Combos) ---
  listBusinessPackages(businessId: string) {
    return adminRequest<AdminServicePackageItem[]>(
      `/businesses/${businessId}/packages`,
    );
  },

  createServicePackage(
    businessId: string,
    payload: {
      name: string;
      description?: string;
      branchId?: string;
      totalSessions: number;
      priceAmount: number;
      originalPriceAmount: number;
      validityDays?: number;
    },
  ) {
    return adminRequest<AdminServicePackageItem>(
      `/businesses/${businessId}/packages`,
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  updatePackageStatus(businessId: string, packageId: string, isActive: boolean) {
    return adminRequest<{ id: string; isActive: boolean }>(
      `/businesses/${businessId}/packages/${packageId}/status`,
      {
        method: 'PATCH',
        body: { isActive },
      },
    );
  },

  // --- Branches, Operating Hours & Holiday Closures ---
  createBranch(
    businessId: string,
    payload: {
      name: string;
      phone?: string;
      addressLine: string;
      district: string;
      city: string;
      slotIntervalMinutes?: number;
      cancellationDeadlineMinutes?: number;
      autoConfirmBookings?: boolean;
    },
  ) {
    return adminRequest<AdminBranchItem>(`/businesses/${businessId}/branches`, {
      method: 'POST',
      body: payload,
    });
  },

  updateBranch(
    businessId: string,
    branchId: string,
    payload: {
      name?: string;
      phone?: string;
      addressLine?: string;
      district?: string;
      city?: string;
      slotIntervalMinutes?: number;
      cancellationDeadlineMinutes?: number;
      autoConfirmBookings?: boolean;
      isActive?: boolean;
    },
  ) {
    return adminRequest<AdminBranchItem>(
      `/businesses/${businessId}/branches/${branchId}`,
      {
        method: 'PATCH',
        body: payload,
      },
    );
  },

  async getBranchOperatingHours(branchId: string): Promise<AdminOperatingHourItem[]> {
    const res = await adminRequest<
      AdminOperatingHourItem[] | { operatingHours?: AdminOperatingHourItem[] }
    >(`/branches/${branchId}/operating-hours`);
    if (Array.isArray(res)) return res;
    return Array.isArray(res?.operatingHours) ? res.operatingHours : [];
  },

  async upsertBranchOperatingHours(
    businessId: string,
    branchId: string,
    items: Array<{
      dayOfWeek: number;
      openTime?: string | null;
      closeTime?: string | null;
      isClosed: boolean;
    }>,
  ): Promise<AdminOperatingHourItem[]> {
    const res = await adminRequest<
      AdminOperatingHourItem[] | { operatingHours?: AdminOperatingHourItem[] }
    >(`/businesses/${businessId}/branches/${branchId}/operating-hours`, {
      method: 'PUT',
      body: { items },
    });
    if (Array.isArray(res)) return res;
    return Array.isArray(res?.operatingHours) ? res.operatingHours : [];
  },

  listBranchClosures(businessId: string, branchId: string) {
    return adminRequest<AdminBranchClosureItem[]>(
      `/businesses/${businessId}/branches/${branchId}/closures`,
    );
  },

  createBranchClosure(
    businessId: string,
    branchId: string,
    payload: { startAt: string; endAt: string; reason?: string },
  ) {
    return adminRequest<AdminBranchClosureItem>(
      `/businesses/${businessId}/branches/${branchId}/closures`,
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  deleteBranchClosure(
    businessId: string,
    branchId: string,
    closureId: string,
  ) {
    return adminRequest<void>(
      `/businesses/${businessId}/branches/${branchId}/closures/${closureId}`,
      { method: 'DELETE' },
    );
  },

  // --- Staff Schedules, Time Off & Service Assignments ---
  updateStaff(
    businessId: string,
    staffId: string,
    payload: {
      displayName?: string;
      title?: string;
      isBookable?: boolean;
      isActive?: boolean;
    },
  ) {
    return adminRequest<AdminStaffItem>(
      `/businesses/${businessId}/staff/${staffId}`,
      {
        method: 'PATCH',
        body: payload,
      },
    );
  },

  assignStaffServices(
    businessId: string,
    staffId: string,
    items: Array<{
      serviceId: string;
      priceOverrideAmount?: number | null;
      durationOverrideMinutes?: number | null;
    }>,
  ) {
    return adminRequest<unknown>(
      `/businesses/${businessId}/staff/${staffId}/services`,
      {
        method: 'PUT',
        body: { items },
      },
    );
  },

  listStaffSchedules(businessId: string, staffId: string) {
    return adminRequest<AdminStaffScheduleItem[]>(
      `/businesses/${businessId}/staff/${staffId}/schedules`,
    );
  },

  upsertStaffSchedules(
    businessId: string,
    staffId: string,
    items: Array<{
      dayOfWeek: number;
      startTime?: string | null;
      endTime?: string | null;
      breakStartTime?: string | null;
      breakEndTime?: string | null;
      isWorking: boolean;
    }>,
  ) {
    return adminRequest<AdminStaffScheduleItem[]>(
      `/businesses/${businessId}/staff/${staffId}/schedules`,
      {
        method: 'PUT',
        body: { items },
      },
    );
  },

  listStaffTimeOffs(businessId: string, staffId: string) {
    return adminRequest<AdminStaffTimeOffItem[]>(
      `/businesses/${businessId}/staff/${staffId}/time-offs`,
    );
  },

  createStaffTimeOff(
    businessId: string,
    staffId: string,
    payload: { startAt: string; endAt: string; reason?: string },
  ) {
    return adminRequest<AdminStaffTimeOffItem>(
      `/businesses/${businessId}/staff/${staffId}/time-offs`,
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  deleteStaffTimeOff(businessId: string, staffId: string, timeOffId: string) {
    return adminRequest<void>(
      `/businesses/${businessId}/staff/${staffId}/time-offs/${timeOffId}`,
      { method: 'DELETE' },
    );
  },

  // --- Platform Admin: Businesses ---
  adminListBusinesses(params?: { search?: string; status?: string }) {
    const parts = [
      ...(params?.search
        ? [`search=${encodeURIComponent(params.search.trim())}`]
        : []),
      ...(params?.status ? [`status=${params.status}`] : []),
    ];
    const qs = parts.length > 0 ? `?${parts.join('&')}` : '';
    return adminRequest<PlatformBusinessItem[]>(`/admin/businesses${qs}`);
  },

  adminUpdateBusinessStatus(businessId: string, status: BusinessStatus) {
    return adminRequest<{ id: string; status: BusinessStatus }>(
      `/admin/businesses/${businessId}/status`,
      {
        method: 'PATCH',
        body: { status },
      },
    );
  },

  // --- CRM Customers, Loyalty & Waitlist ---
  listBusinessCustomers(
    businessId: string,
    params?: { search?: string; segment?: string },
  ) {
    const parts = [
      ...(params?.search
        ? [`search=${encodeURIComponent(params.search.trim())}`]
        : []),
      ...(params?.segment ? [`segment=${params.segment}`] : []),
    ];
    const qs = parts.length > 0 ? `?${parts.join('&')}` : '';
    return adminRequest<BusinessCustomerSummary[]>(
      `/businesses/${businessId}/customers${qs}`,
    );
  },

  getBusinessCustomerDetail(businessId: string, customerId: string) {
    return adminRequest<BusinessCustomerDetail>(
      `/businesses/${businessId}/customers/${customerId}`,
    );
  },

  adjustCustomerLoyalty(
    businessId: string,
    customerId: string,
    payload: { stampsDelta: number; reason: string },
  ) {
    return adminRequest<{ stampsCount: number; lifetimeStamps: number }>(
      `/businesses/${businessId}/customers/${customerId}/loyalty-adjust`,
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  listBusinessWaitlist(
    businessId: string,
    params?: { branchId?: string; status?: WaitlistStatus },
  ) {
    const parts = [
      ...(params?.branchId ? [`branchId=${params.branchId}`] : []),
      ...(params?.status ? [`status=${params.status}`] : []),
    ];
    const qs = parts.length > 0 ? `?${parts.join('&')}` : '';
    return adminRequest<BusinessWaitlistItem[]>(
      `/businesses/${businessId}/waitlist${qs}`,
    );
  },

  updateBusinessWaitlistStatus(
    businessId: string,
    entryId: string,
    status: WaitlistStatus,
  ) {
    return adminRequest<{
      id: string;
      status: WaitlistStatus;
      notifiedAt: string | null;
    }>(`/businesses/${businessId}/waitlist/${entryId}/status`, {
      method: 'PATCH',
      body: { status },
    });
  },

  // --- Branch Images, Delete Branch & Business Members ---
  deleteBranch(businessId: string, branchId: string) {
    return adminRequest<void>(
      `/businesses/${businessId}/branches/${branchId}`,
      { method: 'DELETE' },
    );
  },

  addBranchImage(
    businessId: string,
    branchId: string,
    payload: { url: string; altText?: string; isCover?: boolean },
  ) {
    return adminRequest<AdminBranchImageItem>(
      `/businesses/${businessId}/branches/${branchId}/images`,
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  deleteBranchImage(businessId: string, branchId: string, imageId: string) {
    return adminRequest<void>(
      `/businesses/${businessId}/branches/${branchId}/images/${imageId}`,
      { method: 'DELETE' },
    );
  },

  listBusinessMembers(businessId: string) {
    return adminRequest<BusinessMemberItem[]>(
      `/businesses/${businessId}/members`,
    );
  },

  addBusinessMember(
    businessId: string,
    payload: { email: string; role: BusinessMemberRole; branchId?: string },
  ) {
    return adminRequest<BusinessMemberItem>(
      `/businesses/${businessId}/members`,
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  removeBusinessMember(businessId: string, memberId: string) {
    return adminRequest<void>(
      `/businesses/${businessId}/members/${memberId}`,
      { method: 'DELETE' },
    );
  },
};
