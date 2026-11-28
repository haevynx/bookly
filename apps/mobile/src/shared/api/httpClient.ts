import type {
  ApiErrorDetail,
  ApiErrorResponse,
  ApiPaginatedResponse,
  ApiSuccessResponse,
  AuthResponseData,
} from '@bookly/shared-types';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';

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
      const response = await fetch(`${baseUrl}/auth/refresh`, {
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

      const json = (await response.json()) as ApiSuccessResponse<AuthResponseData>;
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
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers ?? {}),
  };

  if (!options.skipAuth && authState.accessToken) {
    headers.Authorization = `Bearer ${authState.accessToken}`;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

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
  const parsed = text ? (JSON.parse(text) as unknown) : null;

  if (!response.ok) {
    const errPayload = parsed as ApiErrorResponse | null;
    throw new ApiClientError({
      statusCode: response.status,
      code: errPayload?.error?.code ?? 'HTTP_ERROR',
      message:
        errPayload?.error?.message ?? `Request failed with HTTP ${response.status}`,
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
  const token = await performSingleFlightRefresh();
  if (!token) {
    useAuthStore.getState().finishBootstrapAsGuest();
    return false;
  }
  return true;
}
