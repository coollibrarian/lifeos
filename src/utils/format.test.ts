import { describe, expect, it } from 'vitest';

import { clampRatio, formatIdr, formatMinutesToHours } from './format';

describe('formatIdr', () => {
  it('formats positive whole Rupiah amounts', () => {
    expect(formatIdr(450000)).toBe('Rp 450,000');
    expect(formatIdr(0)).toBe('Rp 0');
  });

  it('handles negative balances cleanly', () => {
    expect(formatIdr(-25000)).toBe('-Rp 25,000');
  });

  it('truncates decimals to prevent floating point display', () => {
    expect(formatIdr(15000.9)).toBe('Rp 15,000');
  });
});

describe('formatMinutesToHours', () => {
  it('formats minutes, exact hours, and mixed durations in en-US', () => {
    expect(formatMinutesToHours(45)).toBe('45m');
    expect(formatMinutesToHours(120)).toBe('2h');
    expect(formatMinutesToHours(105)).toBe('1h 45m');
  });
});

describe('clampRatio', () => {
  it('clamps values strictly within 0..=1', () => {
    expect(clampRatio(-0.5)).toBe(0);
    expect(clampRatio(0.64)).toBe(0.64);
    expect(clampRatio(1.8)).toBe(1);
    expect(clampRatio(Number.NaN)).toBe(0);
  });
});
