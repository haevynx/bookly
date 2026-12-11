import type {
  ApiErrorResponse,
  ApiPaginatedResponse,
  ApiSuccessResponse,
  AuthResponseData,
} from '@bookly/shared-types';
import { useAdminAuthStore } from '../store/useAdminAuthStore';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1'
).replace(/\/+$/, '');

export class AdminApiError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

let inflightRefresh: Promise<string | null> | null = null;

async function singleFlightRefresh(): Promise<string | null> {
  if (inflightRefresh) {
    return inflightRefresh;
  }

  inflightRefresh = (async () => {
    const store = useAdminAuthStore.getState();
    const token = store.refreshToken ?? store.getStoredRefreshToken();
    if (!token) {
      store.clearSession();
      return null;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken: token }),
      });

      if (!res.ok) {
        store.clearSession();
        return null;
      }

      const json = (await res.json()) as ApiSuccessResponse<AuthResponseData>;
      store.setSession(json.data);
      return json.data.tokens.accessToken;
    } catch {
      return null;
    } finally {
      inflightRefresh = null;
    }
  })();

  return inflightRefresh;
}

export async function restoreAdminSession(): Promise<void> {
  const token = useAdminAuthStore.getState().getStoredRefreshToken();
  if (!token) {
    useAdminAuthStore.getState().markBootstrapped();
    return;
  }
  await singleFlightRefresh();
}

async function rawRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    headers?: Record<string, string>;
    skipAuth?: boolean;
    retried?: boolean;
  } = {},
): Promise<T> {
  const accessToken = useAdminAuthStore.getState().accessToken;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(!options.skipAuth && accessToken
      ? { Authorization: `Bearer ${accessToken}` }
      : {}),
    ...(options.headers ?? {}),
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (response.status === 401 && !options.skipAuth && !options.retried) {
    const newAccessToken = await singleFlightRefresh();
    if (newAccessToken) {
      return rawRequest<T>(path, { ...options, retried: true });
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  const parsed = text ? (JSON.parse(text) as unknown) : null;

  if (!response.ok) {
    const err = parsed as ApiErrorResponse | null;
    throw new AdminApiError(
      response.status,
      err?.error?.code ?? 'HTTP_ERROR',
      err?.error?.message ?? `HTTP ${response.status}`,
    );
  }

  return parsed as T;
}

export async function adminRequest<TData>(
  path: string,
  options?: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    headers?: Record<string, string>;
    skipAuth?: boolean;
  },
): Promise<TData> {
  const envelope = await rawRequest<ApiSuccessResponse<TData> | undefined>(
    path,
    options,
  );
  return envelope ? envelope.data : (undefined as TData);
}

export async function adminPaginatedRequest<TItem>(
  path: string,
): Promise<ApiPaginatedResponse<TItem> & { meta: { unreadCount?: number } }> {
  return rawRequest<
    ApiPaginatedResponse<TItem> & { meta: { unreadCount?: number } }
  >(path);
}

export async function adminUploadFile<TData>(
  path: string,
  file: File,
  retried = false,
): Promise<TData> {
  const accessToken = useAdminAuthStore.getState().accessToken;
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: formData,
  });

  if (response.status === 401 && !retried) {
    const newAccessToken = await singleFlightRefresh();
    if (newAccessToken) {
      return adminUploadFile<TData>(path, file, true);
    }
  }

  const text = await response.text();
  const parsed = text ? (JSON.parse(text) as unknown) : null;

  if (!response.ok) {
    const err = parsed as ApiErrorResponse | null;
    throw new AdminApiError(
      response.status,
      err?.error?.code ?? 'HTTP_ERROR',
      err?.error?.message ?? `HTTP ${response.status}`,
    );
  }

  const envelope = parsed as ApiSuccessResponse<TData>;
  return envelope.data;
}
