const IDR_FORMATTER = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

/**
 * Formats an integer Rupiah amount as "Rp 450,000".
 * Always truncates to integer display without decimals.
 */
export function formatIdr(amount: number): string {
  const safeInt = Math.trunc(Number.isFinite(amount) ? amount : 0);
  const sign = safeInt < 0 ? '-' : '';
  return `${sign}Rp ${IDR_FORMATTER.format(Math.abs(safeInt))}`;
}

export function formatMinutesToHours(minutes: number): string {
  const safe = Math.max(0, Math.trunc(minutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function clampRatio(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}
