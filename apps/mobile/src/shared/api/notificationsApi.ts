import type {
  ApiPaginatedResponse,
  DevicePlatform,
  DeviceTokenItem,
  NotificationItem,
} from '@bookly/shared-types';
import { apiPaginatedRequest, apiRequest } from './httpClient';

export interface NotificationsPaginatedResponse
  extends ApiPaginatedResponse<NotificationItem> {
  meta: ApiPaginatedResponse<NotificationItem>['meta'] & {
    unreadCount?: number;
  };
}

export const notificationsApi = {
  list(params?: { unreadOnly?: boolean; page?: number; limit?: number }) {
    const parts = [
      ...(params?.unreadOnly ? ['unreadOnly=true'] : []),
      `page=${params?.page ?? 1}`,
      `limit=${params?.limit ?? 30}`,
    ];
    return apiPaginatedRequest<NotificationItem>(
      `/notifications?${parts.join('&')}`,
    ) as Promise<NotificationsPaginatedResponse>;
  },

  markAsRead(notificationId: string) {
    return apiRequest<NotificationItem>(
      `/notifications/${notificationId}/read`,
      { method: 'PATCH' },
    );
  },

  markAllAsRead() {
    return apiRequest<{ updatedCount: number }>('/notifications/read-all', {
      method: 'PATCH',
    });
  },

  registerDeviceToken(payload: {
    platform: DevicePlatform;
    token: string;
    deviceName?: string;
    appVersion?: string;
  }) {
    return apiRequest<DeviceTokenItem>('/notifications/device-tokens', {
      method: 'POST',
      body: payload,
    });
  },

  unregisterDeviceToken(token: string) {
    return apiRequest<{ deactivatedCount: number }>(
      '/notifications/device-tokens',
      {
        method: 'DELETE',
        body: { token },
      },
    );
  },
};
