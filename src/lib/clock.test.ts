import { describe, expect, it } from 'vitest';

import {
  formatCoordinatesLabel,
  formatTimerClock,
  getLocalClockSnapshot,
} from './clock';

describe('getLocalClockSnapshot', () => {
  it('formats a fixed UTC timestamp cleanly for a given timezone', () => {
    const sample = new Date('2026-12-26T00:15:30Z');
    const jakarta = getLocalClockSnapshot(sample, 'Asia/Jakarta');
    expect(jakarta.timeText).toBe('07:15:30');
    expect(jakarta.hour).toBe(7);
    expect(jakarta.timezone).toBe('Asia/Jakarta');

    const utc = getLocalClockSnapshot(sample, 'UTC');
    expect(utc.timeText).toBe('00:15:30');
    expect(utc.hour).toBe(0);
  });
});

describe('formatCoordinatesLabel', () => {
  it('rounds coordinates to two decimal places', () => {
    expect(formatCoordinatesLabel(-6.208763, 106.845599)).toBe('-6.21°, 106.85°');
  });
});

describe('formatTimerClock', () => {
  it('formats seconds as MM:SS or HH:MM:SS', () => {
    expect(formatTimerClock(0)).toBe('00:00');
    expect(formatTimerClock(125)).toBe('02:05');
    expect(formatTimerClock(3661)).toBe('01:01:01');
  });
});
