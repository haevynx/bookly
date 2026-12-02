import { useAppStore } from '../store/useAppStore';

/**
 * Resolves relative backend media paths (e.g. `/uploads/avatars/abc.png`)
 * into a full HTTP URL anchored to the current API server origin.
 */
export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed;
  }
  const apiBase = useAppStore.getState().apiBaseUrl;
  const origin = apiBase.replace(/\/api\/v1\/?$/, '');
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${origin}${path}`;
}
