import type { FavoriteBranchItem } from '@bookly/shared-types';
import { apiRequest } from './httpClient';

export const favoritesApi = {
  listMyFavorites() {
    return apiRequest<FavoriteBranchItem[]>('/favorites');
  },

  addFavorite(branchId: string) {
    return apiRequest<{ branchId: string; favorited: boolean }>(
      `/favorites/${branchId}`,
      { method: 'POST' },
    );
  },

  removeFavorite(branchId: string) {
    return apiRequest<void>(`/favorites/${branchId}`, {
      method: 'DELETE',
    });
  },
};
