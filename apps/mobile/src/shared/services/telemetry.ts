import { Platform } from 'react-native';
import { useAppStore } from '../store/useAppStore';

export interface ClientErrorReport {
  screen?: string;
  message: string;
  stack?: string;
  context?: Record<string, unknown>;
}

/**
 * Lightweight production crash & error telemetry client.
 *
 * Dispatches unhandled React / runtime errors to `POST /api/v1/telemetry/client-errors`
 * with a short timeout so it never blocks UI recovery or throws secondary errors.
 */
export async function reportClientError(
  report: ClientErrorReport,
): Promise<void> {
  try {
    const baseUrl = useAppStore.getState().apiBaseUrl;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5_000);

    try {
      await fetch(`${baseUrl}/telemetry/client-errors`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          platform: Platform.OS === 'ios' ? 'ios' : 'android',
          appVersion: '1.0.0',
          screen: report.screen,
          message: report.message.slice(0, 4000),
          stack: report.stack?.slice(0, 12000),
          context: report.context,
        }),
      });
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // Telemetry must never crash the app
  }
}
