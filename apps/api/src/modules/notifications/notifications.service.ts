import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  DevicePlatform,
  DeviceTokenItem,
  NotificationItem,
  NotificationType,
} from '@bookly/shared-types';
import type { PaginatedResult } from '../../common/interceptors/response-transform.interceptor';
import { PrismaService } from '../../database/prisma.service';
import { ListNotificationsQueryDto } from './dto/list-notifications-query.dto';
import { RegisterDeviceTokenDto } from './dto/register-device-token.dto';
import { PushDispatcherService } from './push-dispatcher.service';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pushDispatcher: PushDispatcherService,
  ) {}

  async listMyNotifications(
    userId: string,
    query: ListNotificationsQueryDto,
  ): Promise<PaginatedResult<NotificationItem>> {
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(query.unreadOnly ? { readAt: null } : {}),
    };

    const skip = (query.page - 1) * query.limit;

    const [rows, total, unreadCount] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({
        where: { userId, readAt: null },
      }),
    ]);

    return {
      items: rows.map((row) => this.serialize(row)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
        unreadCount,
      },
    };
  }

  async markAsRead(
    userId: string,
    notificationId: string,
  ): Promise<NotificationItem> {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Notification not found',
      });
    }

    if (existing.readAt) {
      return this.serialize(existing);
    }

    const updated = await this.prisma.notification.update({
      where: { id: existing.id },
      data: { readAt: new Date() },
    });

    return this.serialize(updated);
  }

  async markAllAsRead(userId: string): Promise<{ updatedCount: number }> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });

    return { updatedCount: result.count };
  }

  async createForUsers(
    userIds: string[],
    payload: {
      type: NotificationType;
      title: string;
      body: string;
      data?: Record<string, unknown>;
    },
  ): Promise<void> {
    const uniqueUserIds = Array.from(new Set(userIds.filter(Boolean)));
    if (uniqueUserIds.length === 0) {
      return;
    }

    await this.prisma.notification.createMany({
      data: uniqueUserIds.map((userId) => ({
        userId,
        type: payload.type,
        title: payload.title,
        body: payload.body,
        data: (payload.data ?? undefined) as Prisma.InputJsonValue | undefined,
      })),
    });

    // Fire-and-forget remote push dispatch (resilient even when FCM is unconfigured)
    void this.pushDispatcher.sendToUsers(uniqueUserIds, {
      title: payload.title,
      body: payload.body,
      data: {
        type: payload.type,
        ...(payload.data ?? {}),
      },
    });
  }

  async registerDeviceToken(
    userId: string,
    dto: RegisterDeviceTokenDto,
  ): Promise<DeviceTokenItem> {
    const now = new Date();
    const record = await this.prisma.deviceToken.upsert({
      where: { token: dto.token },
      create: {
        userId,
        platform: dto.platform,
        token: dto.token,
        deviceName: dto.deviceName ?? null,
        appVersion: dto.appVersion ?? null,
        isActive: true,
        lastSeenAt: now,
      },
      update: {
        userId,
        platform: dto.platform,
        deviceName: dto.deviceName ?? null,
        appVersion: dto.appVersion ?? null,
        isActive: true,
        lastSeenAt: now,
      },
    });

    return {
      id: record.id,
      platform: record.platform as DevicePlatform,
      deviceName: record.deviceName,
      appVersion: record.appVersion,
      isActive: record.isActive,
      lastSeenAt: record.lastSeenAt.toISOString(),
    };
  }

  async unregisterDeviceToken(
    userId: string,
    token: string,
  ): Promise<{ deactivatedCount: number }> {
    const res = await this.prisma.deviceToken.updateMany({
      where: { userId, token, isActive: true },
      data: { isActive: false },
    });
    return { deactivatedCount: res.count };
  }

  private serialize(row: {
    id: string;
    type: string;
    title: string;
    body: string;
    data: Prisma.JsonValue | null;
    readAt: Date | null;
    createdAt: Date;
  }): NotificationItem {
    return {
      id: row.id,
      type: row.type as NotificationType,
      title: row.title,
      body: row.body,
      data:
        row.data && typeof row.data === 'object' && !Array.isArray(row.data)
          ? (row.data as Record<string, unknown>)
          : null,
      readAt: row.readAt ? row.readAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
