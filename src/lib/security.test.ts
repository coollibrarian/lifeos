import { describe, expect, it } from 'vitest';

import { hashPin, isValidPin } from './security';

describe('isValidPin', () => {
  it('accepts 4 to 6 numeric digits and rejects invalid inputs', () => {
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin('123456')).toBe(true);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('1234567')).toBe(false);
    expect(isValidPin('12a4')).toBe(false);
  });
});

describe('hashPin', () => {
  it('produces consistent non-plaintext hashes', async () => {
    const h1 = await hashPin('2468');
    const h2 = await hashPin('2468');
    const h3 = await hashPin('1357');
    expect(h1).toBe(h2);
    expect(h1).not.toBe('2468');
    expect(h1).not.toBe(h3);
  });
});
