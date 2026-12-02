import type { LoyaltyAccountSummary, VoucherItem } from '@bookly/shared-types';
import { apiRequest } from './httpClient';

export const loyaltyApi = {
  listMyLoyalty() {
    return apiRequest<LoyaltyAccountSummary[]>('/loyalty/my');
  },

  redeemReward(businessId: string) {
    return apiRequest<VoucherItem>(`/loyalty/${businessId}/redeem`, {
      method: 'POST',
    });
  },
};
