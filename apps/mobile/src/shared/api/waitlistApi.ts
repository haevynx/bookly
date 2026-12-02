import type { WaitlistEntryItem } from '@bookly/shared-types';
import { apiRequest } from './httpClient';

export const waitlistApi = {
  joinWaitlist(payload: {
    branchId: string;
    serviceIds: string[];
    staffId?: string | null;
    preferredDate: string;
    preferredStartTime?: string;
  }) {
    return apiRequest<WaitlistEntryItem>('/waitlist', {
      method: 'POST',
      body: payload,
    });
  },

  listMyWaitlist() {
    return apiRequest<WaitlistEntryItem[]>('/waitlist/my');
  },

  cancelWaitlist(entryId: string) {
    return apiRequest<void>(`/waitlist/${entryId}`, {
      method: 'DELETE',
    });
  },
};
