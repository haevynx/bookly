import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

export interface PushNotificationPayload {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

/**
 * Dispatches remote push notifications to registered mobile devices.
 *
 * - When `FCM_SERVER_KEY` is configured in environment variables, sends real
 *   HTTP push payloads to FCM and automatically deactivates invalid tokens.
 * - When unconfigured (local dev / CI), logs structured delivery diagnostics
 *   without throwing so booking and waitlist flows remain resilient.
 */
@Injectable()
export class PushDispatcherService {
  private readonly logger = new Logger(PushDispatcherService.name);

  constructor(private readonly prisma: PrismaService) {}

  async sendToUsers(
    userIds: string[],
    payload: PushNotificationPayload,
  ): Promise<void> {
    if (userIds.length === 0) return;

    const devices = await this.prisma.deviceToken.findMany({
      where: {
        userId: { in: userIds },
        isActive: true,
      },
      select: {
        id: true,
        token: true,
        platform: true,
      },
    });

    if (devices.length === 0) return;

    const fcmServerKey = process.env.FCM_SERVER_KEY?.trim();
    if (!fcmServerKey) {
      this.logger.debug(
        `[PushDispatcher] Queued "${payload.title}" to ${devices.length} device(s) (FCM_SERVER_KEY not set — local log mode)`,
      );
      return;
    }

    const stringData: Record<string, string> = {};
    if (payload.data) {
      for (const [k, v] of Object.entries(payload.data)) {
        if (v !== undefined && v !== null) {
          stringData[k] = typeof v === 'string' ? v : JSON.stringify(v);
        }
      }
    }

    const staleTokenIds: string[] = [];

    await Promise.allSettled(
      devices.map(async (device) => {
        try {
          const response = await fetch('https://fcm.googleapis.com/fcm/send', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `key=${fcmServerKey}`,
            },
            body: JSON.stringify({
              to: device.token,
              notification: {
                title: payload.title,
                body: payload.body,
                sound: 'default',
              },
              data: stringData,
            }),
          });

          if (response.ok) {
            const json = (await response.json()) as {
              results?: Array<{ error?: string }>;
            };
            const firstErr = json.results?.[0]?.error;
            if (
              firstErr === 'NotRegistered' ||
              firstErr === 'InvalidRegistration'
            ) {
              staleTokenIds.push(device.id);
            }
          }
        } catch (err) {
          this.logger.warn(
            `[PushDispatcher] Delivery failed for ${device.platform} token ${device.id}: ${
              err instanceof Error ? err.message : String(err)
            }`,
          );
        }
      }),
    );

    if (staleTokenIds.length > 0) {
      await this.prisma.deviceToken.updateMany({
        where: { id: { in: staleTokenIds } },
        data: { isActive: false },
      });
    }
  }
}
