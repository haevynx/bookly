import type { UserProfile } from '@bookly/shared-types';
import { apiRequest } from './httpClient';

export const usersApi = {
  getMe() {
    return apiRequest<UserProfile>('/users/me');
  },

  updateMe(payload: {
    fullName?: string;
    phone?: string | null;
    avatarUrl?: string | null;
  }) {
    return apiRequest<UserProfile>('/users/me', {
      method: 'PATCH',
      body: payload,
    });
  },

  changePassword(payload: { currentPassword: string; newPassword: string }) {
    return apiRequest<{ message: string }>('/users/me/password', {
      method: 'PATCH',
      body: payload,
    });
  },
};
