import type { BusinessCategory } from '@bookly/shared-types';
import { apiPaginatedRequest, apiRequest } from './httpClient';
import type {
  PublicBranchDetail,
  PublicBranchServiceItem,
  PublicBusinessItem,
  PublicStaffItem,
} from './types';

function toQueryString(
  params: Record<string, string | number | boolean | undefined>,
) {
  const entries = Object.entries(params).filter(
    ([, v]) => v !== undefined && String(v).trim().length > 0,
  );
  if (entries.length === 0) {
    return '';
  }
  return (
    '?' +
    entries
      .map(
        ([k, v]) =>
          `${encodeURIComponent(k)}=${encodeURIComponent(String(v).trim())}`,
      )
      .join('&')
  );
}

export const businessesApi = {
  listBusinesses(params?: {
    search?: string;
    category?: BusinessCategory;
    city?: string;
    district?: string;
    lat?: number;
    lng?: number;
    availableToday?: boolean;
    sortBy?: 'createdAt' | 'name' | 'rating' | 'nearest';
    page?: number;
    limit?: number;
  }) {
    const qs = toQueryString({
      search: params?.search,
      category: params?.category,
      city: params?.city,
      district: params?.district,
      lat: params?.lat,
      lng: params?.lng,
      availableToday: params?.availableToday ? 'true' : undefined,
      sortBy: params?.sortBy,
      page: params?.page ?? 1,
      limit: params?.limit ?? 20,
    });
    return apiPaginatedRequest<PublicBusinessItem>(`/businesses${qs}`, {
      skipAuth: true,
    });
  },

  getBusinessDetail(businessIdOrSlug: string) {
    return apiRequest<PublicBusinessItem>(
      `/businesses/${encodeURIComponent(businessIdOrSlug)}`,
      { skipAuth: true },
    );
  },

  getBranchDetail(branchId: string) {
    return apiRequest<PublicBranchDetail>(`/branches/${branchId}`, {
      skipAuth: true,
    });
  },

  listBranchServices(branchId: string) {
    return apiRequest<PublicBranchServiceItem[]>(
      `/branches/${branchId}/services`,
      { skipAuth: true },
    );
  },

  listBranchStaff(branchId: string, serviceIds?: string[]) {
    const qs =
      serviceIds && serviceIds.length > 0
        ? `?serviceIds=${encodeURIComponent(serviceIds.join(','))}`
        : '';
    return apiRequest<PublicStaffItem[]>(`/branches/${branchId}/staff${qs}`, {
      skipAuth: true,
    });
  },
};
