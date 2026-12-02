import type {
  ApiErrorDetail,
  ApiErrorResponse,
  ApiPaginatedResponse,
  ApiSuccessResponse,
  AuthResponseData,
} from '@bookly/shared-types';
import {
  hasBiometricRefreshToken,
  loadBiometricRefreshToken,
} from '../storage/tokenStorage';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';

const DEFAULT_TIMEOUT_MS = 15_000;
const HEALTH_CHECK_TIMEOUT_MS = 6_000;

export class ApiClientError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];

  constructor(params: {
    statusCode: number;
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.statusCode = params.statusCode;
    this.code = params.code;
    this.details = params.details ?? [];
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  skipAuth?: boolean;
  skipRefreshRetry?: boolean;
  timeoutMs?: number;
}

function markOnlineIfNeeded(): void {
  if (useAppStore.getState().isOffline) {
    useAppStore.getState().setIsOffline(false);
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
    });
    markOnlineIfNeeded();
    return response;
  } catch (error) {
    const lang = useAppStore.getState().language;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiClientError({
        statusCode: 0,
        code: 'REQUEST_TIMEOUT',
        message:
          lang === 'vi'
            ? 'Kết nối máy chủ quá thời gian chờ. Vui lòng thử lại.'
            : 'Request timed out. Please try again.',
      });
    }

    useAppStore.getState().setIsOffline(true);
    throw new ApiClientError({
      statusCode: 0,
      code: 'NETWORK_ERROR',
      message:
        lang === 'vi'
          ? 'Không thể kết nối máy chủ. Kiểm tra Wi-Fi hoặc mạng di động.'
          : 'Unable to reach server. Please check your internet connection.',
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function checkApiConnectivity(): Promise<boolean> {
  const baseUrl = useAppStore.getState().apiBaseUrl;
  try {
    const response = await fetchWithTimeout(
      `${baseUrl}/health`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
      },
      HEALTH_CHECK_TIMEOUT_MS,
    );
    if (response.ok) {
      useAppStore.getState().setIsOffline(false);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

// Single-flight lock so concurrent 401 responses share ONE /auth/refresh call
// instead of racing and triggering backend TOKEN_REUSE_DETECTED.
let inflightRefreshPromise: Promise<string | null> | null = null;

async function performSingleFlightRefresh(): Promise<string | null> {
  if (inflightRefreshPromise) {
    return inflightRefreshPromise;
  }

  inflightRefreshPromise = (async () => {
    const authState = useAuthStore.getState();
    const currentRefreshToken =
      authState.refreshToken ?? (await authState.loadStoredRefreshToken());

    if (!currentRefreshToken) {
      await authState.clearSession();
      return null;
    }

    const baseUrl = useAppStore.getState().apiBaseUrl;

    try {
      const response = await fetchWithTimeout(`${baseUrl}/auth/refresh`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken: currentRefreshToken }),
      });

      if (!response.ok) {
        await authState.clearSession();
        return null;
      }

      const json =
        (await response.json()) as ApiSuccessResponse<AuthResponseData>;
      await authState.setSession(json.data);
      return json.data.tokens.accessToken;
    } catch {
      return null;
    } finally {
      inflightRefreshPromise = null;
    }
  })();

  return inflightRefreshPromise;
}

async function rawRequest<TResponse>(
  path: string,
  options: RequestOptions = {},
): Promise<TResponse> {
  const baseUrl = useAppStore.getState().apiBaseUrl;
  const authState = useAuthStore.getState();

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.body !== undefined
      ? { 'Content-Type': 'application/json' }
      : {}),
    ...(options.headers ?? {}),
  };

  if (!options.skipAuth && authState.accessToken) {
    headers.Authorization = `Bearer ${authState.accessToken}`;
  }

  const response = await fetchWithTimeout(
    `${baseUrl}${path}`,
    {
      method: options.method ?? 'GET',
      headers,
      body:
        options.body !== undefined ? JSON.stringify(options.body) : undefined,
    },
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  );

  if (
    response.status === 401 &&
    !options.skipAuth &&
    !options.skipRefreshRetry
  ) {
    const refreshedAccessToken = await performSingleFlightRefresh();
    if (refreshedAccessToken) {
      return rawRequest<TResponse>(path, {
        ...options,
        skipRefreshRetry: true,
        headers: {
          ...(options.headers ?? {}),
          Authorization: `Bearer ${refreshedAccessToken}`,
        },
      });
    }
  }

  if (response.status === 204) {
    return undefined as TResponse;
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      throw new ApiClientError({
        statusCode: response.status,
        code: 'INVALID_RESPONSE',
        message: `Unexpected server response (HTTP ${response.status})`,
      });
    }
  }

  if (!response.ok) {
    const errPayload = parsed as ApiErrorResponse | null;
    throw new ApiClientError({
      statusCode: response.status,
      code: errPayload?.error?.code ?? 'HTTP_ERROR',
      message:
        errPayload?.error?.message ??
        `Request failed with HTTP ${response.status}`,
      details: errPayload?.error?.details ?? [],
    });
  }

  return parsed as TResponse;
}

export async function apiRequest<TData>(
  path: string,
  options: RequestOptions = {},
): Promise<TData> {
  const envelope = await rawRequest<ApiSuccessResponse<TData> | undefined>(
    path,
    options,
  );
  if (!envelope) {
    return undefined as TData;
  }
  return envelope.data;
}

export async function apiPaginatedRequest<TItem>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiPaginatedResponse<TItem>> {
  return rawRequest<ApiPaginatedResponse<TItem>>(path, options);
}

export async function restoreSessionFromKeychain(): Promise<boolean> {
  await useAppStore.getState().hydratePreferences();

  // If user enabled Biometric Lock, require Face ID / Touch ID before restoring session
  if (useAppStore.getState().biometricLoginEnabled) {
    const hasBioVault = await hasBiometricRefreshToken();
    if (hasBioVault) {
      const unlocked = await loginWithBiometrics();
      if (!unlocked) {
        useAuthStore.getState().finishBootstrapAsGuest();
      }
      return unlocked;
    }
  }

  const token = await performSingleFlightRefresh();
  if (!token) {
    useAuthStore.getState().finishBootstrapAsGuest();
    return false;
  }
  return true;
}

/**
 * Unlocks the hardware-backed biometric Keychain refresh token via Face ID / Touch ID
 * and rotates it with /auth/refresh to establish a fresh authenticated session.
 */
export async function loginWithBiometrics(): Promise<boolean> {
  const lang = useAppStore.getState().language;
  const bioCreds = await loadBiometricRefreshToken({
    title: lang === 'vi' ? 'Đăng nhập Bookly' : 'Sign in to Bookly',
    subtitle:
      lang === 'vi'
        ? 'Xác thực sinh trắc học để vào tài khoản của bạn'
        : 'Authenticate with biometrics to unlock your account',
    cancel: lang === 'vi' ? 'Dùng mật khẩu' : 'Use password',
  });

  if (!bioCreds?.refreshToken) {
    return false;
  }

  const baseUrl = useAppStore.getState().apiBaseUrl;
  try {
    const response = await fetchWithTimeout(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refreshToken: bioCreds.refreshToken }),
    });

    if (!response.ok) {
      await useAuthStore.getState().clearSession();
      return false;
    }

    const json =
      (await response.json()) as ApiSuccessResponse<AuthResponseData>;
    await useAuthStore.getState().setSession(json.data);
    return true;
  } catch {
    return false;
  }
}
