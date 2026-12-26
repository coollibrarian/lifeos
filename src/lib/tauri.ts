import { invoke } from '@tauri-apps/api/core';
import { openUrl } from '@tauri-apps/plugin-opener';

import { isValidStoreUrl } from '@/utils/url';
import type {
  AppSettingEntry,
  BackupInfo,
  CompleteItemWithFinanceInput,
  CreateTransactionInput,
  DailyLogbook,
  DashboardHeroState,
  FinanceCategory,
  FocusStats,
  FocusTopic,
  Habit,
  HabitLog,
  PersonalItem,
  SaveFocusSessionInput,
  SavingGoal,
  Transaction,
  UpdateTransactionInput,
  UpsertDailyLogbookInput,
  UpsertFinanceCategoryInput,
  UpsertFocusTopicInput,
  UpsertHabitInput,
  UpsertPersonalItemInput,
  UpsertSavingGoalInput,
  UpsertWalletInput,
  Wallet,
} from '@/types';

/**
 * Checks whether the frontend is running inside a Tauri WebView runtime.
 */
export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/**
 * Opens an external wishlist store URL via tauri-plugin-opener.
 * Strictly allows only http:// and https:// URLs.
 */
export async function openStoreUrl(url: string): Promise<void> {
  if (!isValidStoreUrl(url)) {
    throw new Error('Store URL must start with http:// or https://');
  }
  if (isTauriRuntime()) {
    await openUrl(url.trim());
    return;
  }
  window.open(url.trim(), '_blank', 'noopener,noreferrer');
}

export async function getDashboardHeroState(): Promise<DashboardHeroState> {
  return invoke<DashboardHeroState>('get_dashboard_hero_state');
}

export async function listWallets(): Promise<Wallet[]> {
  return invoke<Wallet[]>('list_wallets');
}

export async function upsertWallet(input: UpsertWalletInput): Promise<Wallet> {
  return invoke<Wallet>('upsert_wallet', { input });
}

export async function deleteWallet(walletId: string): Promise<void> {
  return invoke<void>('delete_wallet', { walletId });
}

export async function listFinanceCategories(): Promise<FinanceCategory[]> {
  return invoke<FinanceCategory[]>('list_finance_categories');
}

export async function upsertFinanceCategory(
  input: UpsertFinanceCategoryInput,
): Promise<FinanceCategory> {
  return invoke<FinanceCategory>('upsert_finance_category', { input });
}

export async function deleteFinanceCategory(categoryId: string): Promise<void> {
  return invoke<void>('delete_finance_category', { categoryId });
}

export async function createTransaction(input: CreateTransactionInput): Promise<Transaction> {
  return invoke<Transaction>('create_transaction', { input });
}

export async function updateTransaction(input: UpdateTransactionInput): Promise<Transaction> {
  return invoke<Transaction>('update_transaction', { input });
}

export async function deleteTransaction(transactionId: string): Promise<void> {
  return invoke<void>('delete_transaction', { transactionId });
}

export async function listTransactions(monthPrefix?: string): Promise<Transaction[]> {
  return invoke<Transaction[]>('list_transactions', { monthPrefix: monthPrefix ?? null });
}

export async function listSavingGoals(): Promise<SavingGoal[]> {
  return invoke<SavingGoal[]>('list_saving_goals');
}

export async function upsertSavingGoal(input: UpsertSavingGoalInput): Promise<SavingGoal> {
  return invoke<SavingGoal>('upsert_saving_goal', { input });
}

export async function deleteSavingGoal(goalId: string): Promise<void> {
  return invoke<void>('delete_saving_goal', { goalId });
}

export async function allocateSavingGoal(goalId: string, deltaAmount: number): Promise<SavingGoal> {
  return invoke<SavingGoal>('allocate_saving_goal', {
    input: { goalId, deltaAmount },
  });
}

export async function listPersonalItems(flowType?: 'wishlist' | 'declutter'): Promise<PersonalItem[]> {
  return invoke<PersonalItem[]>('list_personal_items', { flowType: flowType ?? null });
}

export async function upsertPersonalItem(input: UpsertPersonalItemInput): Promise<PersonalItem> {
  return invoke<PersonalItem>('upsert_personal_item', { input });
}

export async function deletePersonalItem(itemId: string): Promise<void> {
  return invoke<void>('delete_personal_item', { itemId });
}

export async function completeItemWithFinance(
  input: CompleteItemWithFinanceInput,
): Promise<PersonalItem> {
  return invoke<PersonalItem>('complete_item_with_finance', { input });
}

export async function saveItemPhoto(bytes: number[]): Promise<string> {
  return invoke<string>('save_item_photo', { input: { bytes } });
}

export async function listFocusTopics(): Promise<FocusTopic[]> {
  return invoke<FocusTopic[]>('list_focus_topics');
}

export async function upsertFocusTopic(input: UpsertFocusTopicInput): Promise<FocusTopic> {
  return invoke<FocusTopic>('upsert_focus_topic', { input });
}

export async function deleteFocusTopic(topicId: string): Promise<void> {
  return invoke<void>('delete_focus_topic', { topicId });
}

export async function saveFocusSession(input: SaveFocusSessionInput): Promise<void> {
  return invoke<void>('save_focus_session', { input });
}

export async function getFocusStats(): Promise<FocusStats> {
  return invoke<FocusStats>('get_focus_stats');
}

export async function upsertDailyLogbook(input: UpsertDailyLogbookInput): Promise<DailyLogbook> {
  return invoke<DailyLogbook>('upsert_daily_logbook', { input });
}

export async function listLogbooksByMonth(yearMonth: string): Promise<DailyLogbook[]> {
  return invoke<DailyLogbook[]>('list_logbooks_by_month', { yearMonth });
}

export async function runDailyAutoBackup(): Promise<BackupInfo> {
  return invoke<BackupInfo>('run_daily_auto_backup');
}

export async function exportBackupZip(destinationPath: string): Promise<BackupInfo> {
  return invoke<BackupInfo>('export_backup_zip', { destinationPath });
}

export async function importBackupZip(zipPath: string): Promise<void> {
  return invoke<void>('import_backup_zip', { zipPath });
}

export async function exportTextFile(fileName: string, content: string): Promise<BackupInfo> {
  return invoke<BackupInfo>('export_text_file', { fileName, content });
}

export async function getAllAppSettings(): Promise<AppSettingEntry[]> {
  return invoke<AppSettingEntry[]>('get_all_app_settings');
}

export async function setAppSetting(key: string, value: string): Promise<void> {
  return invoke<void>('set_app_setting', { key, value });
}

export async function deleteAppSetting(key: string): Promise<void> {
  return invoke<void>('delete_app_setting', { key });
}

export async function listHabits(): Promise<Habit[]> {
  return invoke<Habit[]>('list_habits');
}

export async function upsertHabit(input: UpsertHabitInput): Promise<Habit> {
  return invoke<Habit>('upsert_habit', { input });
}

export async function deleteHabit(habitId: string): Promise<void> {
  return invoke<void>('delete_habit', { habitId });
}

export async function listHabitLogs(startDate: string, endDate: string): Promise<HabitLog[]> {
  return invoke<HabitLog[]>('list_habit_logs', { startDate, endDate });
}

export async function toggleHabitLog(habitId: string, logDate: string): Promise<boolean> {
  return invoke<boolean>('toggle_habit_log', { habitId, logDate });
}
