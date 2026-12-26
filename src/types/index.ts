export * from './finance';
export * from './items';
export * from './focus';
export * from './logbook';
export * from './habits';

export type AppTab = 'dashboard' | 'finance' | 'items' | 'focus' | 'logbook';

export type DioramaObjectId = 'finance' | 'wishlist' | 'declutter' | 'focus' | 'logbook';

export interface DashboardHeroState {
  totalBalanceIdr: number;
  monthlyIncomeIdr: number;
  monthlyExpenseIdr: number;
  /** Clamped 0.0..=1.0 ratio used for coin stack (1..=7 coins). */
  budgetHealthRatio: number;
  highPriorityWishlistCount: number;
  totalWishlistCount: number;
  pendingDeclutterCount: number;
  todayFocusMinutes: number;
  dailyFocusTargetMinutes: number;
  /** Clamped 0.0..=1.0 ratio used for desk lamp glow intensity. */
  focusProgressRatio: number;
  hasLogbookToday: boolean;
  /** Mood score 1..=5 controlling diorama lighting palette. */
  moodScore: number;
  todayDate: string;
}

export interface AppErrorPayload {
  code: string;
  message: string;
}
