import { apiPaginatedRequest, apiRequest } from './httpClient';
import type { BookingDetailItem, BranchAvailabilityResponse } from './types';

export const bookingsApi = {
  getAvailability(params: {
    branchId: string;
    date: string;
    serviceIds: string[];
    staffId?: string | null;
  }) {
    const query = [
      `date=${encodeURIComponent(params.date)}`,
      `serviceIds=${encodeURIComponent(params.serviceIds.join(','))}`,
      ...(params.staffId ? [`staffId=${encodeURIComponent(params.staffId)}`] : []),
    ].join('&');

    return apiRequest<BranchAvailabilityResponse>(
      `/branches/${params.branchId}/availability?${query}`,
      { skipAuth: true },
    );
  },

  createBooking(
    payload: {
      branchId: string;
      serviceIds: string[];
      staffId?: string | null;
      startAt: string;
      customerNote?: string;
      voucherCode?: string;
      customerPackageId?: string;
      bookedForName?: string;
      bookedForPhone?: string;
    },
    idempotencyKey: string,
  ) {
    return apiRequest<BookingDetailItem>('/bookings', {
      method: 'POST',
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
      body: payload,
    });
  },

  listMyBookings(params?: {
    scope?: 'upcoming' | 'past';
    page?: number;
    limit?: number;
  }) {
    const parts = [
      ...(params?.scope ? [`scope=${params.scope}`] : []),
      `page=${params?.page ?? 1}`,
      `limit=${params?.limit ?? 20}`,
    ];
    return apiPaginatedRequest<BookingDetailItem>(
      `/bookings/my?${parts.join('&')}`,
    );
  },

  getBookingDetail(bookingId: string) {
    return apiRequest<BookingDetailItem>(`/bookings/${bookingId}`);
  },

  cancelBooking(bookingId: string, reason?: string) {
    return apiRequest<BookingDetailItem>(`/bookings/${bookingId}/cancel`, {
      method: 'PATCH',
      body: reason ? { reason } : {},
    });
  },

  rescheduleBooking(
    bookingId: string,
    payload: { startAt: string; staffId?: string | null; reason?: string },
  ) {
    return apiRequest<BookingDetailItem>(`/bookings/${bookingId}/reschedule`, {
      method: 'PATCH',
      body: payload,
    });
  },
};
