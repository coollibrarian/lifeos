import { describe, expect, it } from 'vitest';

import { getRemainingCoolingOffDays } from './coolingOff';

describe('getRemainingCoolingOffDays', () => {
  it('returns remaining days when cooling-off date is in the future', () => {
    expect(getRemainingCoolingOffDays('2026-12-30', '2026-12-25')).toBe(5);
  });

  it('returns 0 when date has passed or is null', () => {
    expect(getRemainingCoolingOffDays('2026-12-20', '2026-12-25')).toBe(0);
    expect(getRemainingCoolingOffDays(null, '2026-12-25')).toBe(0);
  });
});
