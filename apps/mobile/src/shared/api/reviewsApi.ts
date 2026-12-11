import type { BranchReviewsSummary, ReviewItem } from '@bookly/shared-types';
import { apiRequest } from './httpClient';

export interface BranchReviewsResponse {
  summary: BranchReviewsSummary;
  reviews: ReviewItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const reviewsApi = {
  uploadReviewPhoto(dataUrl: string) {
    return apiRequest<{ url: string }>('/reviews/upload-photo', {
      method: 'POST',
      body: { dataUrl },
    });
  },

  createReview(
    bookingId: string,
    payload: {
      branchRating: number;
      staffRating: number;
      comment?: string;
      photoUrls?: string[];
    },
  ) {
    return apiRequest<ReviewItem>(`/bookings/${bookingId}/review`, {
      method: 'POST',
      body: payload,
    });
  },

  listBranchReviews(
    branchId: string,
    params?: {
      page?: number;
      limit?: number;
      staffId?: string;
      withPhotos?: boolean;
    },
  ) {
    const parts = [
      `page=${params?.page ?? 1}`,
      `limit=${params?.limit ?? 10}`,
      ...(params?.staffId ? [`staffId=${params.staffId}`] : []),
      ...(params?.withPhotos ? ['withPhotos=true'] : []),
    ];
    return apiRequest<BranchReviewsResponse>(
      `/branches/${branchId}/reviews?${parts.join('&')}`,
      { skipAuth: true },
    );
  },
};
