import { useCallback, useEffect, useState } from 'react';
import { Settings } from 'lucide-react';

import { renderTabIcon } from '@/components/ui/NavIcons';
import { Toast, type ToastMessage } from '@/components/shared/Toast';
import { LoadingScreen3D } from '@/components/shared/LoadingScreen3D';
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
import { getDashboardHeroState, isTauriRuntime } from '@/lib/tauri';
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
          showToast('Custom timer finished!', 'success');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isTimerRunning, showToast]);

  const clockSnapshot = getLocalClockSnapshot(now);

  const handleSaveClockSettings = useCallback((next: ClockSettings) => {
    setClockSettings(next);
    saveClockSettings(next);
  }, []);

  const handleSaveTimers = useCallback((next: CustomTimerPreset[]) => {
    setCustomTimers(next);
    saveCustomTimers(next);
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
    } catch {
      setHeroState(MOCK_DASHBOARD_HERO_STATE);
      setIsUsingMockData(true);
      showToast('Failed to load local summary; showing sample data.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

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
          <FocusPage onDataChanged={() => void refreshHeroState()} onToast={showToast} />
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
        onToggleTheme={toggleTheme}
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
