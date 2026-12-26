import { useCallback, useEffect, useRef, useState } from 'react';
import { Settings } from 'lucide-react';

import { renderTabIcon } from '@/components/ui/NavIcons';
import { Toast, type ToastMessage } from '@/components/shared/Toast';
import { LoadingScreen3D } from '@/components/shared/LoadingScreen3D';
import { PinLockScreen } from '@/components/shared/PinLockScreen';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { MOCK_DASHBOARD_HERO_STATE } from '@/features/dashboard/mock';
import { FinancePage } from '@/features/finance/FinancePage';
import { ItemsPage } from '@/features/items/ItemsPage';
import { FocusPage } from '@/features/focus/FocusPage';
import { LogbookPage } from '@/features/logbook/LogbookPage';
import { SettingsSheet } from '@/features/settings/SettingsSheet';
import { ClockSheet } from '@/features/clock/ClockSheet';
import {
  getLocalClockSnapshot,
  loadClockSettings,
  loadCustomTimers,
  saveClockSettings,
  saveCustomTimers,
  type ClockSettings,
  type CustomTimerPreset,
} from '@/lib/clock';
import { triggerLocalReminder } from '@/lib/reminders';
import {
  SETTING_KEYS,
  loadBiometricEnabled,
  loadReminderSettings,
  persistSetting,
  readSettingSync,
  removeSetting,
  syncSettingsFromSqlite,
  type ReminderSettings,
} from '@/lib/settingsStore';
import { getDashboardHeroState, isTauriRuntime, listPersonalItems } from '@/lib/tauri';
import { cn } from '@/lib/cn';
import type { AppTab, DashboardHeroState } from '@/types';

interface NavItem {
  id: AppTab;
  label: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Home' },
  { id: 'finance', label: 'Finance' },
  { id: 'items', label: 'Items' },
  { id: 'focus', label: 'Focus' },
  { id: 'logbook', label: 'Logbook' },
];

const THEME_STORAGE_KEY = 'lifeos_theme';

function readInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  return stored === 'dark' ? 'dark' : 'light';
}

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [theme, setTheme] = useState<'light' | 'dark'>(readInitialTheme);
  const [hideBalance, setHideBalance] = useState<boolean>(false);
  const [heroState, setHeroState] = useState<DashboardHeroState>(MOCK_DASHBOARD_HERO_STATE);
  const [isLoading, setIsLoading] = useState<boolean>(isTauriRuntime());
  const [isUsingMockData, setIsUsingMockData] = useState<boolean>(!isTauriRuntime());
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isClockOpen, setIsClockOpen] = useState<boolean>(false);

  const [clockSettings, setClockSettings] = useState<ClockSettings>(loadClockSettings);
  const [customTimers, setCustomTimers] = useState<CustomTimerPreset[]>(loadCustomTimers);
  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>(loadReminderSettings);
  const [pinHash, setPinHash] = useState<string | null>(() =>
    readSettingSync(SETTING_KEYS.pinHash),
  );
  const [biometricEnabled, setBiometricEnabled] = useState<boolean>(loadBiometricEnabled);
  const [isLocked, setIsLocked] = useState<boolean>(
    () => readSettingSync(SETTING_KEYS.pinHash) !== null,
  );

  const [now, setNow] = useState<Date>(() => new Date());
  const [activeTimerId, setActiveTimerId] = useState<string | null>(
    () => loadCustomTimers()[0]?.id ?? null,
  );
  const [activeTimerLabel, setActiveTimerLabel] = useState<string>(
    () => loadCustomTimers()[0]?.label ?? 'Custom Timer',
  );
  const [activeTimerSeconds, setActiveTimerSeconds] = useState<number>(() => {
    const first = loadCustomTimers()[0];
    return first ? first.minutes * 60 + first.seconds : 300;
  });
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [splashKey, setSplashKey] = useState<number>(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const hasCheckedWishlistRef = useRef<boolean>(false);

  const handleFinishSplash = useCallback(() => {
    setShowSplash(false);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.classList.toggle('dark', theme === 'dark');
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = Date.now();
    setToast({ id, tone, text });
    window.setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 2800);
  }, []);

  // Hydrate persisted SQLite settings (budget, clock, timers, PIN, reminders)
  useEffect(() => {
    void syncSettingsFromSqlite().then((entries) => {
      if (Object.keys(entries).length === 0) return;
      setClockSettings(loadClockSettings());
      setCustomTimers(loadCustomTimers());
      setReminderSettings(loadReminderSettings());
      setBiometricEnabled(loadBiometricEnabled());
      const storedPin = entries[SETTING_KEYS.pinHash] ?? null;
      setPinHash(storedPin);
      if (storedPin) setIsLocked(true);
    });
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!isTimerRunning) return;
    const id = window.setInterval(() => {
      setActiveTimerSeconds((prev) => {
        if (prev <= 1) {
          setIsTimerRunning(false);
          triggerLocalReminder('Custom Timer Complete', `${activeTimerLabel} finished.`, {
            sound: reminderSettings.soundAlert,
            onFallbackToast: () => showToast(`${activeTimerLabel} finished!`, 'success'),
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isTimerRunning, activeTimerLabel, reminderSettings.soundAlert, showToast]);

  const clockSnapshot = getLocalClockSnapshot(now);

  // Daily Logbook Reminder check (fires once per day at or after configured time)
  useEffect(() => {
    if (!reminderSettings.logbookEnabled || heroState.hasLogbookToday) return;
    const todayKey = now.toISOString().slice(0, 10);
    if (reminderSettings.lastLogbookNotifiedDate === todayKey) return;
    const currentHm = clockSnapshot.timeText.slice(0, 5);
    if (currentHm >= reminderSettings.logbookTime) {
      const updated: ReminderSettings = {
        ...reminderSettings,
        lastLogbookNotifiedDate: todayKey,
      };
      setReminderSettings(updated);
      void persistSetting(SETTING_KEYS.reminderSettings, JSON.stringify(updated));
      triggerLocalReminder('Daily Logbook Reminder', "Take a minute to log today's reflection.", {
        sound: reminderSettings.soundAlert,
        onFallbackToast: (msg) => showToast(msg, 'info'),
      });
    }
  }, [clockSnapshot.timeText, heroState.hasLogbookToday, now, reminderSettings, showToast]);

  const handleSaveClockSettings = useCallback((next: ClockSettings) => {
    setClockSettings(next);
    saveClockSettings(next);
  }, []);

  const handleSaveTimers = useCallback((next: CustomTimerPreset[]) => {
    setCustomTimers(next);
    saveCustomTimers(next);
  }, []);

  const handleSavePinHash = useCallback((nextHash: string | null) => {
    setPinHash(nextHash);
    if (nextHash) {
      void persistSetting(SETTING_KEYS.pinHash, nextHash);
    } else {
      setIsLocked(false);
      setBiometricEnabled(false);
      void removeSetting(SETTING_KEYS.pinHash);
      void removeSetting(SETTING_KEYS.biometricEnabled);
    }
  }, []);

  const handleToggleBiometric = useCallback((enabled: boolean) => {
    setBiometricEnabled(enabled);
    void persistSetting(SETTING_KEYS.biometricEnabled, enabled ? 'true' : 'false');
  }, []);

  const handleSaveReminders = useCallback((next: ReminderSettings) => {
    setReminderSettings(next);
    void persistSetting(SETTING_KEYS.reminderSettings, JSON.stringify(next));
  }, []);

  const handleSelectTimerPreset = useCallback((preset: CustomTimerPreset) => {
    setIsTimerRunning(false);
    setActiveTimerId(preset.id);
    setActiveTimerLabel(preset.label);
    setActiveTimerSeconds(preset.minutes * 60 + preset.seconds);
  }, []);

  const handleResetTimer = useCallback(() => {
    setIsTimerRunning(false);
    const matched = customTimers.find((t) => t.id === activeTimerId) ?? customTimers[0];
    setActiveTimerSeconds(matched ? matched.minutes * 60 + matched.seconds : 300);
    if (matched) setActiveTimerLabel(matched.label);
  }, [activeTimerId, customTimers]);

  const refreshHeroState = useCallback(async () => {
    if (!isTauriRuntime()) {
      setHeroState(MOCK_DASHBOARD_HERO_STATE);
      setIsUsingMockData(true);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const next = await getDashboardHeroState();
      setHeroState(next);
      setIsUsingMockData(false);
      if (reminderSettings.wishlistAlerts && !hasCheckedWishlistRef.current) {
        hasCheckedWishlistRef.current = true;
        const today = new Date().toISOString().slice(0, 10);
        const items = await listPersonalItems('wishlist');
        const readyCount = items.filter(
          (i) => i.status === 'pending' && i.coolingOffUntil && i.coolingOffUntil <= today,
        ).length;
        if (readyCount > 0) {
          triggerLocalReminder(
            'Wishlist Ready',
            `${readyCount} item(s) finished cooling-off review.`,
            {
              sound: reminderSettings.soundAlert,
              onFallbackToast: (msg) => showToast(msg, 'info'),
            },
          );
        }
      }
    } catch {
      setHeroState(MOCK_DASHBOARD_HERO_STATE);
      setIsUsingMockData(true);
      showToast('Failed to load local summary; showing empty state.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [reminderSettings.soundAlert, reminderSettings.wishlistAlerts, showToast]);

  useEffect(() => {
    void refreshHeroState();
  }, [refreshHeroState]);

  const handleTriggerSync = useCallback(() => {
    setSplashKey((k) => k + 1);
    setShowSplash(true);
    void refreshHeroState();
  }, [refreshHeroState]);

  return (
    <div className="relative mx-auto min-h-[100dvh] w-full max-w-md bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-xs transition-colors duration-200">
      <LoadingScreen3D
        key={splashKey}
        visible={showSplash}
        durationMs={5500}
        theme={theme}
        onFinish={handleFinishSplash}
      />
      {!showSplash && pinHash && isLocked ? (
        <PinLockScreen
          expectedHash={pinHash}
          biometricEnabled={biometricEnabled}
          onUnlock={() => setIsLocked(false)}
        />
      ) : null}
      <Toast toast={toast} />

      {/* Settings trigger button */}
      <button
        type="button"
        onClick={() => setIsSettingsOpen(true)}
        aria-label="Settings & Backup"
        className="fixed top-4 right-4 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-surface)]/90 text-[var(--text-secondary)] shadow-xs transition hover:text-[var(--brand-primary)]"
      >
        <Settings className="h-4 w-4" />
      </button>

      <main className="min-h-[100dvh] w-full">
        {activeTab === 'dashboard' ? (
          <DashboardPage
            heroState={heroState}
            clockSettings={clockSettings}
            clockSnapshot={clockSnapshot}
            isTimerRunning={isTimerRunning}
            activeTimerSeconds={activeTimerSeconds}
            theme={theme}
            hideBalance={hideBalance}
            isLoading={isLoading}
            onToggleTheme={toggleTheme}
            onToggleHideBalance={() => setHideBalance((prev) => !prev)}
            onTriggerSync={handleTriggerSync}
            onOpenClock={() => setIsClockOpen(true)}
            onNavigateTab={setActiveTab}
          />
        ) : activeTab === 'finance' ? (
          <FinancePage onDataChanged={() => void refreshHeroState()} onToast={showToast} />
        ) : activeTab === 'items' ? (
          <ItemsPage onDataChanged={() => void refreshHeroState()} onToast={showToast} />
        ) : activeTab === 'focus' ? (
          <FocusPage
            customTimers={customTimers}
            soundAlert={reminderSettings.soundAlert}
            onDataChanged={() => void refreshHeroState()}
            onToast={showToast}
          />
        ) : (
          <LogbookPage onDataChanged={() => void refreshHeroState()} onToast={showToast} />
        )}
      </main>

      <ClockSheet
        open={isClockOpen}
        clockSettings={clockSettings}
        clockSnapshot={clockSnapshot}
        customTimers={customTimers}
        activeTimerLabel={activeTimerLabel}
        activeTimerSeconds={activeTimerSeconds}
        isTimerRunning={isTimerRunning}
        onSaveClockSettings={handleSaveClockSettings}
        onSaveTimers={handleSaveTimers}
        onSelectTimerPreset={handleSelectTimerPreset}
        onToggleTimer={() => {
          if (activeTimerSeconds <= 0) {
            handleResetTimer();
          }
          setIsTimerRunning((prev) => !prev);
        }}
        onResetTimer={handleResetTimer}
        onClose={() => setIsClockOpen(false)}
        onToast={showToast}
      />

      <SettingsSheet
        open={isSettingsOpen}
        theme={theme}
        isUsingMockData={isUsingMockData}
        hasPinLock={pinHash !== null}
        biometricEnabled={biometricEnabled}
        reminderSettings={reminderSettings}
        onToggleTheme={toggleTheme}
        onSavePinHash={handleSavePinHash}
        onToggleBiometric={handleToggleBiometric}
        onLockNow={() => setIsLocked(true)}
        onSaveReminders={handleSaveReminders}
        onClose={() => setIsSettingsOpen(false)}
        onToast={showToast}
      />

      {/* Fixed Bottom Navigation Bar (5 Tabs, safe-area friendly) */}
      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] transition-colors duration-200"
      >
        <div className="grid grid-cols-5 gap-1">
          {NAV_ITEMS.map(({ id, label }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={cn(
                  'relative flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition duration-150',
                  active
                    ? 'text-[var(--brand-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]',
                )}
              >
                <span
                  className={cn(
                    'flex h-7 w-11 items-center justify-center rounded-full transition',
                    active ? 'bg-[var(--brand-primary)]/12' : 'bg-transparent',
                  )}
                >
                  {renderTabIcon(id, active)}
                </span>
                <span className={cn('text-[10px]', active ? 'font-semibold' : 'font-medium')}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
