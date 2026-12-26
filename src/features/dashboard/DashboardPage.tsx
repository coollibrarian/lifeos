import { useState } from 'react';
import { ArrowRight, ChevronRight, Clock, Eye, EyeOff } from 'lucide-react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from 'recharts';

import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ScrollReveal } from '@/components/shared/ScrollReveal';
import {
  DeclutterNavIcon,
  ExpenseActionIcon,
  FinanceNavIcon,
  FocusActionIcon,
  FocusNavIcon,
  ItemsNavIcon,
  LogbookActionIcon,
  LogbookNavIcon,
  WishlistActionIcon,
} from '@/components/ui/NavIcons';
import { formatTimerClock, type ClockSettings, type ClockSnapshot } from '@/lib/clock';
import { formatIdr, formatMinutesToHours } from '@/utils/format';
import { HeroCanvas3D } from './HeroCanvas3D';
import type { AppTab, DashboardHeroState, DioramaObjectId } from '@/types';

interface DashboardPageProps {
  heroState: DashboardHeroState;
  clockSettings: ClockSettings;
  clockSnapshot: ClockSnapshot;
  isTimerRunning: boolean;
  activeTimerSeconds: number;
  theme: 'light' | 'dark';
  hideBalance: boolean;
  isLoading: boolean;
  onToggleTheme: () => void;
  onToggleHideBalance: () => void;
  onTriggerSync: () => void;
  onOpenClock: () => void;
  onNavigateTab: (tab: AppTab) => void;
}

interface QuickActionMeta {
  title: string;
  subtitle: string;
  description: string;
  targetTab: AppTab;
  actionLabel: string;
}

function getQuickActionMeta(
  id: DioramaObjectId,
  state: DashboardHeroState,
  hideBalance: boolean,
): QuickActionMeta {
  const money = (val: number) => (hideBalance ? 'Rp ••••••' : formatIdr(val));
  switch (id) {
    case 'finance':
      return {
        title: 'Finance',
        subtitle: `Active balance ${money(state.totalBalanceIdr)}`,
        description: `This month: ${money(state.monthlyIncomeIdr)} income and ${money(state.monthlyExpenseIdr)} expense.`,
        targetTab: 'finance',
        actionLabel: 'Open Finance & Log Transaction',
      };
    case 'wishlist':
      return {
        title: 'Wishlist',
        subtitle: `${state.totalWishlistCount} items • ${state.highPriorityWishlistCount} high priority`,
        description: 'Compare store prices, track cooling-off days, or log purchased items.',
        targetTab: 'items',
        actionLabel: 'Open Wishlist',
      };
    case 'declutter':
      return {
        title: 'Declutter',
        subtitle: `${state.pendingDeclutterCount} pending items`,
        description: 'Manage items to discard, donate, or sell to keep your space clear.',
        targetTab: 'items',
        actionLabel: 'Open Declutter List',
      };
    case 'focus':
      return {
        title: 'Focus & Study',
        subtitle: `${formatMinutesToHours(state.todayFocusMinutes)} of ${formatMinutesToHours(state.dailyFocusTargetMinutes)} daily goal`,
        description: 'In Dark Mode, the desk lamp brightens as you progress toward your daily target.',
        targetTab: 'focus',
        actionLabel: 'Start Focus Session',
      };
    case 'logbook':
      return {
        title: 'Daily Logbook',
        subtitle: state.hasLogbookToday ? 'Completed today' : 'Not logged yet',
        description: `Mood ${state.moodScore}/5 today. Keep a quick record of activities, lessons, and blockers.`,
        targetTab: 'logbook',
        actionLabel: state.hasLogbookToday ? "View Today's Entry" : 'Write Today’s Entry',
      };
  }
}

export function DashboardPage({
  heroState,
  clockSettings,
  clockSnapshot,
  isTimerRunning,
  activeTimerSeconds,
  theme,
  hideBalance,
  isLoading,
  onToggleTheme,
  onToggleHideBalance,
  onTriggerSync,
  onOpenClock,
  onNavigateTab,
}: DashboardPageProps) {
  const [selectedObject, setSelectedObject] = useState<DioramaObjectId | null>(null);

  const activeMeta = selectedObject
    ? getQuickActionMeta(selectedObject, heroState, hideBalance)
    : null;

  const focusPercent = Math.round(heroState.focusProgressRatio * 100);
  const safeToSpend = Math.max(0, heroState.totalBalanceIdr);
  const money = (val: number) => (hideBalance ? 'Rp ••••••' : formatIdr(val));
  const dashboardCashflowData = [
    { name: 'Income', value: heroState.monthlyIncomeIdr, fill: '#10b981' },
    { name: 'Expense', value: heroState.monthlyExpenseIdr, fill: '#e07a5f' },
    { name: 'Balance', value: Math.max(0, heroState.totalBalanceIdr), fill: '#2f5d50' },
  ];

  return (
    <div className="flex min-h-[100dvh] w-full flex-col pb-[calc(68px+env(safe-area-inset-bottom))]">
      <div className="relative min-h-[260px] flex-1 basis-[44dvh]">
        <HeroCanvas3D
          heroState={heroState}
          theme={theme}
          selectedObject={selectedObject}
          onSelectObject={setSelectedObject}
          onToggleTheme={onToggleTheme}
        />

        {/* Header: Clickable LIFEOS Logo (triggers 3D sync screen) + Today's Date */}
        <div className="pointer-events-none absolute inset-x-4 top-4 flex items-center justify-between pr-11">
          <button
            type="button"
            onClick={onTriggerSync}
            aria-label="Sync workspace"
            className="pointer-events-auto inline-flex items-center gap-2 rounded-xl bg-[var(--bg-surface)]/92 px-2.5 py-1.5 shadow-xs transition active:scale-[0.97]"
          >
            <svg viewBox="0 0 32 32" className="h-5 w-5 shrink-0" aria-hidden="true">
              <g transform="rotate(-7 16 16)">
                <rect x="3" y="4.5" width="18" height="6.2" rx="2.6" fill="var(--brand-text)" />
                <rect x="22.8" y="4.5" width="6.2" height="6.2" rx="2.1" fill="#e07a5f" />
                <rect x="3" y="12.9" width="26" height="6.2" rx="2.6" fill="var(--brand-text)" />
                <rect x="3" y="21.3" width="26" height="6.2" rx="2.6" fill="var(--brand-text)" />
              </g>
            </svg>
            <div className="text-left leading-none">
              <span className="block text-[11px] font-bold tracking-[0.12em] text-[var(--text-primary)]">
                LIFEOS
              </span>
              <span className="mt-0.5 block text-[9px] font-medium text-[var(--text-secondary)]">
                {clockSnapshot.dateText}
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* 2D Floating Summary Bar — anchored cleanly above Bottom Nav with zero dead gap */}
      <div className="relative z-10 -mt-5 shrink-0 px-4 pt-0 pb-3">
        {/* Clean Location Clock & Timer Strip */}
        <button
          type="button"
          onClick={onOpenClock}
          aria-label="Open clock and custom timer"
          className="mb-2.5 flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-left shadow-xs transition active:scale-[0.99]"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-primary)]/12 text-[var(--brand-text)]">
              <Clock className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 leading-tight">
              <span className="block text-sm font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
                {clockSnapshot.timeText}
              </span>
              <span className="block truncate text-[10px] font-medium text-[var(--text-secondary)]">
                {clockSettings.locationLabel}
              </span>
            </div>
          </div>

          {isTimerRunning ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--brand-primary)] px-2.5 py-1 text-[10px] font-semibold text-white tabular-nums">
              {formatTimerClock(activeTimerSeconds)}
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
              <span>Clock & Timer</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </span>
          )}
        </button>

        <ScrollReveal>
          <div className="grid grid-cols-2 gap-2.5">
          {/* Balance (Forest Green visual anchor with tucked Eye toggle) */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => setSelectedObject('finance')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') setSelectedObject('finance');
            }}
            className="h-full cursor-pointer rounded-2xl bg-[var(--brand-primary)] p-3.5 text-left text-white shadow-sm transition active:scale-[0.98]"
          >
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-white/85">
                <FinanceNavIcon active className="h-4 w-4" />
                <span>Balance</span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleHideBalance();
                }}
                aria-label={hideBalance ? 'Show balances' : 'Hide balances'}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
              >
                {hideBalance ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            {isLoading ? (
              <div className="mt-2 h-6 w-28 animate-pulse rounded-md bg-white/20" />
            ) : (
              <>
                <p className="mt-1.5 text-base font-bold tabular-nums">
                  {money(heroState.totalBalanceIdr)}
                </p>
                <p className="mt-0.5 text-[10px] text-white/75 tabular-nums">
                  Safe to spend {money(safeToSpend)}
                </p>
              </>
            )}
          </div>

          {/* Focus with mini progress bar */}
          <button
            type="button"
            onClick={() => setSelectedObject('focus')}
            className="text-left"
          >
            <Card className="h-full p-3.5 transition active:scale-[0.98]">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                <FocusNavIcon active className="h-4 w-4" />
                <span>Focus</span>
              </div>
              {isLoading ? (
                <div className="mt-2 h-6 w-24 animate-pulse rounded-md bg-stone-200/70" />
              ) : (
                <>
                  <p className="mt-1.5 text-base font-bold text-[var(--text-primary)] tabular-nums">
                    {formatMinutesToHours(heroState.todayFocusMinutes)}{' '}
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      ({focusPercent}%)
                    </span>
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                    <div
                      className="h-full rounded-full bg-[var(--brand-accent)] transition-all"
                      style={{ width: `${focusPercent}%` }}
                    />
                  </div>
                </>
              )}
            </Card>
          </button>

          {/* Wishlist with nearest item hint */}
          <button
            type="button"
            onClick={() => setSelectedObject('wishlist')}
            className="text-left"
          >
            <Card className="h-full p-3.5 transition active:scale-[0.98]">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                <ItemsNavIcon active className="h-4 w-4" />
                <span>Wishlist</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                {heroState.totalWishlistCount} items
                {heroState.highPriorityWishlistCount > 0 ? (
                  <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                    {heroState.highPriorityWishlistCount} high
                  </span>
                ) : null}
              </p>
              <p className="mt-0.5 truncate text-[10px] text-[var(--text-secondary)]">
                {heroState.totalWishlistCount > 0
                  ? `${heroState.highPriorityWishlistCount} high priority`
                  : 'No wishlist items yet'}
              </p>
            </Card>
          </button>

          {/* Logbook with mood/energy summary */}
          <button
            type="button"
            onClick={() => setSelectedObject('logbook')}
            className="text-left"
          >
            <Card className="h-full p-3.5 transition active:scale-[0.98]">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                <LogbookNavIcon active className="h-4 w-4" />
                <span>Logbook</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                {heroState.hasLogbookToday ? 'Completed today' : 'Not logged yet'}
              </p>
              <p className="mt-0.5 text-[10px] text-[var(--text-secondary)] tabular-nums">
                {heroState.hasLogbookToday
                  ? `Mood ${heroState.moodScore}/5`
                  : 'No entry logged yet'}
              </p>
            </Card>
          </button>
        </div>
        </ScrollReveal>

        {/* Compact Recharts Dashboard Overview */}
        <ScrollReveal delayMs={40}>
          <Card className="mt-2.5 p-3.5">
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Monthly Overview
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('finance')}
                className="text-[10px] font-medium text-[var(--brand-text)]"
              >
                Details
              </button>
            </div>
            <div className="h-24 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dashboardCashflowData}
                  margin={{ top: 4, right: 6, left: 6, bottom: 0 }}
                >
                  <XAxis
                    dataKey="name"
                    tick={{ fill: 'var(--text-secondary)', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--bg-surface-muted)', opacity: 0.45 }}
                    formatter={(value: unknown) =>
                      money(typeof value === 'number' ? value : 0)
                    }
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      borderRadius: '10px',
                      fontSize: '11px',
                      color: 'var(--text-primary)',
                    }}
                    itemStyle={{ color: 'var(--text-primary)' }}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={38} animationDuration={600}>
                    {dashboardCashflowData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </ScrollReveal>

        {/* Declutter quick strip */}
        <ScrollReveal delayMs={70}>
        <button
          type="button"
          onClick={() => setSelectedObject('declutter')}
          className="mt-2.5 w-full text-left"
        >
          <Card className="flex items-center justify-between p-3.5 transition active:scale-[0.98]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface-muted)]">
                <DeclutterNavIcon active className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Desk &amp; Home Declutter
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {heroState.pendingDeclutterCount > 0
                    ? `${heroState.pendingDeclutterCount} items ready to discard, donate, or sell`
                    : 'All clear — no pending items to declutter'}
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-[var(--text-secondary)]" />
          </Card>
        </button>

        {/* Compact 4-button Quick Action bar with custom 2D duotone icons */}
        </ScrollReveal>
        <ScrollReveal delayMs={100}>
        <div className="mt-3 grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('finance')}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2.5 text-[11px] font-medium text-[var(--text-primary)] shadow-xs transition active:scale-[0.97]"
          >
            <ExpenseActionIcon className="h-6 w-6" />
            <span>Expense</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('focus')}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2.5 text-[11px] font-medium text-[var(--text-primary)] shadow-xs transition active:scale-[0.97]"
          >
            <FocusActionIcon className="h-6 w-6" />
            <span>Focus</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('items')}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2.5 text-[11px] font-medium text-[var(--text-primary)] shadow-xs transition active:scale-[0.97]"
          >
            <WishlistActionIcon className="h-6 w-6" />
            <span>Wishlist</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('logbook')}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2.5 text-[11px] font-medium text-[var(--text-primary)] shadow-xs transition active:scale-[0.97]"
          >
            <LogbookActionIcon className="h-6 w-6" />
            <span>Logbook</span>
          </button>
        </div>
        </ScrollReveal>
      </div>

      {/* Quick Action Bottom Sheet */}
      <BottomSheet
        open={activeMeta !== null}
        title={activeMeta?.title ?? ''}
        subtitle={activeMeta?.subtitle}
        onClose={() => setSelectedObject(null)}
      >
        {activeMeta ? (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {activeMeta.description}
            </p>
            <Button
              fullWidth
              onClick={() => {
                setSelectedObject(null);
                onNavigateTab(activeMeta.targetTab);
              }}
            >
              <span>{activeMeta.actionLabel}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}
