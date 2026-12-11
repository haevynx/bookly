import { BusinessCategory } from '@bookly/shared-types';
import { useAppStore } from '../store/useAppStore';

export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed;
  }
  const base = useAppStore
    .getState()
    .apiBaseUrl.replace(/\/api\/v\d+\/?$/i, '')
    .replace(/\/+$/, '');
  return `${base}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

const BARBER_COVERS = [
  'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=1000&q=80',
];

const SALON_COVERS = [
  'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?auto=format&fit=crop&w=1000&q=80',
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) % 997;
  }
  return Math.abs(hash);
}

/**
 * Resolves a curated editorial cover image for a business or branch
 * when no custom image URL has been uploaded yet.
 */
export function resolveEditorialCover(params: {
  id: string;
  category?: BusinessCategory;
  coverImageUrl?: string | null;
}): string {
  if (params.coverImageUrl && /^https?:\/\//.test(params.coverImageUrl)) {
    return params.coverImageUrl;
  }
  const pool =
    params.category === BusinessCategory.HAIR_SALON
      ? SALON_COVERS
      : BARBER_COVERS;
  return pool[hashString(params.id) % pool.length];
}
