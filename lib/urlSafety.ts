/**
 * URL and Media Safety Utilities
 * Prevents XSS via javascript:, vbscript:, data:text/html, or malformed scheme smuggling.
 */

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]+$/i;

/**
 * Validates and normalizes an external HTTP/HTTPS URL.
 * Returns null if the input uses a dangerous scheme (javascript:, data:, file:, etc.)
 * or cannot be parsed as an http/https URL.
 */
export function safeHttpUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Reject explicit dangerous or non-web schemes before normalization
  if (/^(javascript|vbscript|data|file|about|blob):/i.test(trimmed)) {
    return null;
  }

  // If no explicit scheme is present (e.g. "example.com" or "meet.google.com/abc"),
  // reject anything containing control characters or a colon before the first slash/dot
  // to prevent "http:javascript:..." or custom URI scheme smuggling.
  const hasExplicitHttpScheme = /^https?:\/\//i.test(trimmed);
  let candidate = trimmed;
  if (!hasExplicitHttpScheme) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
      return null;
    }
    candidate = `https://${trimmed}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || parsed.hostname.includes(' ')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Validates media/document URLs rendered in links/lightboxes.
 * Allows http:, https:, blob:, and strictly base64 raster image data URLs (never SVG or text/html).
 */
export function isSafeMediaUrl(rawUrl: unknown): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  if (trimmed.startsWith('blob:')) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'blob:';
    } catch {
      return false;
    }
  }

  if (trimmed.toLowerCase().startsWith('data:')) {
    return SAFE_DATA_IMAGE_RE.test(trimmed);
  }

  return safeHttpUrl(trimmed) !== null;
}

export function safeMediaUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  return isSafeMediaUrl(trimmed) ? trimmed : null;
}
