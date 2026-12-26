import type { DashboardHeroState } from '@/types';

/**
 * Clean empty initial state used before SQLite records are added
 * or when previewing in a standard browser without the Tauri runtime.
 */
export const MOCK_DASHBOARD_HERO_STATE: DashboardHeroState = {
  totalBalanceIdr: 0,
  monthlyIncomeIdr: 0,
  monthlyExpenseIdr: 0,
  budgetHealthRatio: 0,
  highPriorityWishlistCount: 0,
  totalWishlistCount: 0,
  pendingDeclutterCount: 0,
  todayFocusMinutes: 0,
  dailyFocusTargetMinutes: 180,
  focusProgressRatio: 0,
  hasLogbookToday: false,
  moodScore: 3,
  todayDate: new Date().toISOString().slice(0, 10),
};
