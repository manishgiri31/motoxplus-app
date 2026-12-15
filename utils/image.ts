import type { ImageSource } from '@/components/ui/Image';

const PRODUCTION_WEB_ORIGIN = 'https://motoxplus.com';

/**
 * Normalizes a backend-supplied image path or URL into a fully qualified HTTPS
 * URL suitable for expo-image. Relative paths starting with `/` are resolved
 * against the production web origin (`https://motoxplus.com`), and
 * protocol-relative `//...` paths default to `https:`.
 */
export function normalizeImageUrl(url: string | null | undefined): string | undefined {
  const trimmed = url?.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  if (trimmed.startsWith('/')) return `${PRODUCTION_WEB_ORIGIN}${trimmed}`;
  return trimmed;
}

/**
 * Single choke point for turning a backend-supplied image URL into an
 * expo-image source so empty, whitespace-only, or relative paths are handled
 * consistently at every call site.
 */
export function getImageSource(url: string | null | undefined): ImageSource | undefined {
  const normalized = normalizeImageUrl(url);
  return normalized ? { uri: normalized } : undefined;
}
