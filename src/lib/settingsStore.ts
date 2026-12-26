import {
  deleteAppSetting,
  getAllAppSettings,
  isTauriRuntime,
  setAppSetting,
} from '@/lib/tauri';

const LOCAL_MIRROR_PREFIX = 'lifeos_setting_';

export const SETTING_KEYS = {
  monthlyBudgetIdr: 'monthly_budget_idr',
  dailyBudgetIdr: 'daily_budget_idr',
  weeklyBudgetIdr: 'weekly_budget_idr',
  budgetDistribution: 'budget_distribution',
  clockSettings: 'clock_settings',
  customTimers: 'custom_timers',
  pinHash: 'pin_hash',
  biometricEnabled: 'biometric_enabled',
  reminderSettings: 'reminder_settings',
} as const;

export interface ReminderSettings {
  logbookEnabled: boolean;
  /** 24h HH:MM format, e.g. "21:00" */
  logbookTime: string;
  wishlistAlerts: boolean;
  soundAlert: boolean;
  lastLogbookNotifiedDate?: string;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  logbookEnabled: false,
  logbookTime: '21:00',
  wishlistAlerts: true,
  soundAlert: true,
};

/**
 * Reads a setting synchronously from localStorage mirror (for instant initial render).
 */
export function readSettingSync(key: string): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(`${LOCAL_MIRROR_PREFIX}${key}`);
}

export function writeSettingMirror(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(`${LOCAL_MIRROR_PREFIX}${key}`, value);
}

export function removeSettingMirror(key: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(`${LOCAL_MIRROR_PREFIX}${key}`);
}

/**
 * Persists a setting both in localStorage (for fast boot / browser mode)
 * and in SQLite app_settings (so `.zip` backup & restore captures it).
 */
export async function persistSetting(key: string, value: string): Promise<void> {
  writeSettingMirror(key, value);
  if (isTauriRuntime()) {
    await setAppSetting(key, value);
  }
}

export async function removeSetting(key: string): Promise<void> {
  removeSettingMirror(key);
  if (isTauriRuntime()) {
    await deleteAppSetting(key);
  }
}

/**
 * Loads all SQLite app_settings on startup and mirrors them locally.
 * Migrates any legacy localStorage keys into SQLite if SQLite doesn't have them yet.
 */
export async function syncSettingsFromSqlite(): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  if (!isTauriRuntime()) return result;

  const entries = await getAllAppSettings();
  for (const entry of entries) {
    result[entry.key] = entry.value;
    writeSettingMirror(entry.key, entry.value);
  }

  // One-time migration of legacy localStorage keys into SQLite
  const legacyMap: Array<{ legacyKey: string; settingKey: string }> = [
    { legacyKey: 'lifeos_monthly_budget_idr', settingKey: SETTING_KEYS.monthlyBudgetIdr },
    { legacyKey: 'lifeos_daily_budget_idr', settingKey: SETTING_KEYS.dailyBudgetIdr },
    { legacyKey: 'lifeos_weekly_budget_idr', settingKey: SETTING_KEYS.weeklyBudgetIdr },
    { legacyKey: 'lifeos_budget_distribution', settingKey: SETTING_KEYS.budgetDistribution },
    { legacyKey: 'lifeos_clock_v2', settingKey: SETTING_KEYS.clockSettings },
    { legacyKey: 'lifeos_custom_timers_v1', settingKey: SETTING_KEYS.customTimers },
  ];

  if (typeof window !== 'undefined') {
    for (const item of legacyMap) {
      if (!(item.settingKey in result)) {
        const legacyVal = window.localStorage.getItem(item.legacyKey);
        if (legacyVal) {
          result[item.settingKey] = legacyVal;
          await persistSetting(item.settingKey, legacyVal);
        }
      }
    }
  }

  return result;
}

export function loadBiometricEnabled(): boolean {
  return readSettingSync(SETTING_KEYS.biometricEnabled) === 'true';
}

export function loadReminderSettings(): ReminderSettings {
  const raw = readSettingSync(SETTING_KEYS.reminderSettings);
  if (!raw) return DEFAULT_REMINDER_SETTINGS;
  try {
    const parsed = JSON.parse(raw) as Partial<ReminderSettings>;
    return {
      logbookEnabled: Boolean(parsed.logbookEnabled),
      logbookTime:
        typeof parsed.logbookTime === 'string' && /^\d{2}:\d{2}$/.test(parsed.logbookTime)
          ? parsed.logbookTime
          : DEFAULT_REMINDER_SETTINGS.logbookTime,
      wishlistAlerts:
        typeof parsed.wishlistAlerts === 'boolean' ? parsed.wishlistAlerts : true,
      soundAlert: typeof parsed.soundAlert === 'boolean' ? parsed.soundAlert : true,
      lastLogbookNotifiedDate: parsed.lastLogbookNotifiedDate,
    };
  } catch {
    return DEFAULT_REMINDER_SETTINGS;
  }
}
