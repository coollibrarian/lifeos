import { describe, expect, it } from 'vitest';

import { isValidStoreUrl } from './url';

describe('isValidStoreUrl', () => {
  it('accepts valid http and https marketplace URLs', () => {
    expect(isValidStoreUrl('https://shopee.co.id/product/123')).toBe(true);
    expect(isValidStoreUrl('http://example.com/item')).toBe(true);
  });

  it('rejects dangerous non-http URL schemes', () => {
    expect(isValidStoreUrl('javascript:alert(1)')).toBe(false);
    expect(isValidStoreUrl('file:///etc/passwd')).toBe(false);
    expect(isValidStoreUrl('intent://scan/#Intent')).toBe(false);
    expect(isValidStoreUrl('')).toBe(false);
  });
});
