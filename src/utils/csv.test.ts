import { describe, expect, it } from 'vitest';

import { buildCsv } from './csv';

describe('buildCsv', () => {
  it('escapes commas, quotes, and newlines properly', () => {
    const csv = buildCsv(
      ['Date', 'Note', 'Amount'],
      [
        ['2026-12-26', 'Lunch, "special"', 25000],
        ['2026-12-26', 'Coffee', null],
      ],
    );

    expect(csv).toBe(
      'Date,Note,Amount\r\n2026-12-26,"Lunch, ""special""",25000\r\n2026-12-26,Coffee,',
    );
  });
});
