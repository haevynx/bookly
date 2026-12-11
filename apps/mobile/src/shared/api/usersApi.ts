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
    hairType?: string | null;
    styleNote?: string | null;
    allergyNote?: string | null;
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

  deleteMe(password: string) {
    return apiRequest<{ message: string }>('/users/me', {
      method: 'DELETE',
      body: { password },
    });
  },

  uploadAvatar(dataUrl: string) {
    return apiRequest<UserProfile>('/users/me/avatar', {
      method: 'POST',
      body: { dataUrl },
    });
  },

  removeAvatar() {
    return apiRequest<UserProfile>('/users/me/avatar', {
      method: 'DELETE',
    });
  },
};
