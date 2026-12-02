import type {
  AuthResponseData,
  BookingStatus,
  BusinessAnalyticsOverview,
  BusinessMemberRole,
  NotificationItem,
  PaymentStatus,
  ReviewItem,
  StaffPortfolioImageItem,
  UserProfile,
  VoucherDiscountType,
  VoucherItem,
} from '@bookly/shared-types';
import { adminPaginatedRequest, adminRequest } from './httpClient';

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

export interface AdminBranchItem {
  id: string;
  name: string;
  addressLine: string;
  district: string;
  city: string;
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
  name: string;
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

  logout(refreshToken: string) {
    return adminRequest<void>('/auth/logout', {
      method: 'POST',
      body: { refreshToken },
    });
  },

  listMyBusinesses() {
    return adminRequest<MyBusinessItem[]>('/my/businesses');
  },

  getBusinessWithBranches(businessId: string) {
    return adminRequest<{ id: string; name: string; branches: AdminBranchItem[] }>(
      `/businesses/${businessId}`,
    );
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
    params?: { status?: string; search?: string; branchId?: string },
  ) {
    const parts = [
      'page=1',
      'limit=50',
      ...(params?.status ? [`status=${params.status}`] : []),
      ...(params?.search
        ? [`search=${encodeURIComponent(params.search.trim())}`]
        : []),
      ...(params?.branchId ? [`branchId=${params.branchId}`] : []),
    ];
    return adminPaginatedRequest<AdminBookingItem>(
      `/businesses/${businessId}/bookings?${parts.join('&')}`,
    );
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

  completeBooking(bookingId: string, paymentStatus?: PaymentStatus) {
    return adminRequest<AdminBookingItem>(`/bookings/${bookingId}/complete`, {
      method: 'PATCH',
      body: paymentStatus ? { paymentStatus } : {},
    });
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

  listBaseServices(businessId: string) {
    return adminRequest<AdminBaseService[]>(`/businesses/${businessId}/services`);
  },

  createBaseService(
    businessId: string,
    payload: {
      name: string;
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

  listNotifications() {
    return adminPaginatedRequest<NotificationItem>(
      '/notifications?page=1&limit=30',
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

  adminListUsers(search?: string) {
    const qs = search
      ? `?page=1&limit=50&search=${encodeURIComponent(search)}`
      : '?page=1&limit=50';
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
    params?: { unansweredOnly?: boolean },
  ) {
    const qs = params?.unansweredOnly
      ? '?page=1&limit=50&unansweredOnly=true'
      : '?page=1&limit=50';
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
};
