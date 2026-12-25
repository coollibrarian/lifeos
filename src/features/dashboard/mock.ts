import type { DashboardHeroState } from '@/types';

/**
 * Fallback mock state used when running `npm run dev` in a standard browser
 * without the Tauri Rust backend runtime.
 */
export const MOCK_DASHBOARD_HERO_STATE: DashboardHeroState = {
  totalBalanceIdr: 4_850_000,
  monthlyIncomeIdr: 6_500_000,
  monthlyExpenseIdr: 2_350_000,
  budgetHealthRatio: 0.64,
  highPriorityWishlistCount: 2,
  totalWishlistCount: 4,
  pendingDeclutterCount: 3,
  todayFocusMinutes: 105,
  dailyFocusTargetMinutes: 180,
  focusProgressRatio: 0.58,
  hasLogbookToday: true,
  moodScore: 4,
  todayDate: new Date().toISOString().slice(0, 10),
};
