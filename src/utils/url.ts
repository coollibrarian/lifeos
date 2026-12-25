const HTTP_URL_PATTERN = /^https?:\/\/.+/i;

/**
 * Validates that a wishlist store URL uses only http:// or https:// schemes.
 */
export function isValidStoreUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!HTTP_URL_PATTERN.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
