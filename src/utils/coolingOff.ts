/**
 * Calculates remaining cooling-off days from a YYYY-MM-DD target date.
 * Returns 0 if already elapsed or invalid.
 */
export function getRemainingCoolingOffDays(
  coolingOffUntil: string | null,
  todayDate: string = new Date().toISOString().slice(0, 10),
): number {
  if (!coolingOffUntil) return 0;
  const targetMs = Date.parse(`${coolingOffUntil}T00:00:00Z`);
  const todayMs = Date.parse(`${todayDate}T00:00:00Z`);
  if (Number.isNaN(targetMs) || Number.isNaN(todayMs)) return 0;
  const diffDays = Math.ceil((targetMs - todayMs) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}
