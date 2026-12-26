import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Play,
  Pause,
  RotateCcw,
  Check,
  Plus,
  Volume2,
  VolumeX,
  Coffee,
  Pencil,
  Trash2,
} from 'lucide-react';

import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ScrollReveal } from '@/components/shared/ScrollReveal';
import { triggerLocalReminder } from '@/lib/reminders';
import type { CustomTimerPreset } from '@/lib/clock';
import {
  deleteFocusTopic,
  getFocusStats,
  isTauriRuntime,
  listFocusTopics,
  saveFocusSession,
  upsertFocusTopic,
} from '@/lib/tauri';
import { cn } from '@/lib/cn';
import { clampRatio, formatMinutesToHours } from '@/utils/format';
import { useBrownNoise } from './useBrownNoise';
import type { FocusMode, FocusStats, FocusTopic } from '@/types';

interface FocusPageProps {
  customTimers?: CustomTimerPreset[];
  soundAlert?: boolean;
  onDataChanged: () => void;
  onToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

interface LocalFocusSessionItem {
  id: string;
  topicId: string;
  mode: FocusMode;
  durationMinutes: number;
  timeLabel: string;
  note: string | null;
}

const EMPTY_STATS: FocusStats = {
  todayMinutes: 0,
  dailyTargetMinutes: 180,
  weekMinutes: 0,
  sessionCountToday: 0,
};

const EMPTY_7_DAY_BARS = [
  { label: 'Mon', minutes: 0 },
  { label: 'Tue', minutes: 0 },
  { label: 'Wed', minutes: 0 },
  { label: 'Thu', minutes: 0 },
  { label: 'Fri', minutes: 0 },
  { label: 'Sat', minutes: 0 },
  { label: 'Sun', minutes: 0 },
];

const TODAY_SESSIONS_STORAGE_KEY = 'lifeos_today_focus_sessions';

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.trunc(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function FocusPage({
  customTimers = [],
  soundAlert = true,
  onDataChanged,
  onToast,
}: FocusPageProps) {
  const [mode, setMode] = useState<FocusMode>('pomodoro');
  const [pomodoroMinutes, setPomodoroMinutes] = useState<number>(25);
  const [isBreakMode, setIsBreakMode] = useState<boolean>(false);
  const [breakMinutes, setBreakMinutes] = useState<number>(5);
  const [customMinutes, setCustomMinutes] = useState<string>('40');

  const [topics, setTopics] = useState<FocusTopic[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<string>('');
  const [stats, setStats] = useState<FocusStats>(EMPTY_STATS);
  const [todaySessions, setTodaySessions] = useState<LocalFocusSessionItem[]>([]);

  const [isRunning, setIsRunning] = useState(false);
  const [seconds, setSeconds] = useState<number>(25 * 60);
  const [manualMinutes, setManualMinutes] = useState<string>('30');
  const [note, setNote] = useState('');

  // Topic Add/Edit modal
  const [isTopicSheetOpen, setIsTopicSheetOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<FocusTopic | null>(null);
  const [topicNameDraft, setTopicNameDraft] = useState('');
  const [topicTargetDraft, setTopicTargetDraft] = useState('60');

  const brownNoise = useBrownNoise();

  const loadData = async () => {
    if (!isTauriRuntime()) return;
    try {
      const [loadedTopics, loadedStats] = await Promise.all([
        listFocusTopics(),
        getFocusStats(),
      ]);
      setTopics(loadedTopics);
      setStats(loadedStats);
      setSelectedTopicId((current) => {
        if (current && loadedTopics.some((t) => t.id === current)) return current;
        return loadedTopics[0]?.id ?? '';
      });
    } catch {
      onToast('Failed to load local focus data.', 'error');
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(TODAY_SESSIONS_STORAGE_KEY, JSON.stringify(todaySessions));
    }
  }, [todaySessions]);

  useEffect(() => {
    if (!isRunning || mode === 'manual') return;
    const timer = window.setInterval(() => {
      setSeconds((prev) => {
        if (mode === 'pomodoro' || isBreakMode) {
          if (prev <= 1) {
            setIsRunning(false);
            if (!isBreakMode) {
              setIsBreakMode(true);
              triggerLocalReminder('Focus Session Complete', 'Time for a short break.', {
                sound: soundAlert,
                onFallbackToast: () =>
                  onToast('Session complete! Time for a short break.', 'success'),
              });
              return breakMinutes * 60;
            }
            setIsBreakMode(false);
            triggerLocalReminder('Break Complete', 'Ready to focus again.', {
              sound: soundAlert,
              onFallbackToast: () => onToast('Break complete! Ready to focus again.', 'info'),
            });
            return pomodoroMinutes * 60;
          }
          return prev - 1;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning, mode, isBreakMode, breakMinutes, pomodoroMinutes, soundAlert, onToast]);

  const topicMap = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);
  const activeTopic = topicMap.get(selectedTopicId);
  const activeTopicMinutesToday = useMemo(
    () =>
      todaySessions
        .filter((s) => s.topicId === selectedTopicId)
        .reduce((acc, s) => acc + s.durationMinutes, 0),
    [todaySessions, selectedTopicId],
  );

  const handleSelectMode = (next: FocusMode) => {
    setIsRunning(false);
    setIsBreakMode(false);
    setMode(next);
    setSeconds(next === 'pomodoro' ? pomodoroMinutes * 60 : 0);
  };

  const handlePresetMinutes = (mins: number) => {
    setIsRunning(false);
    setIsBreakMode(false);
    setPomodoroMinutes(mins);
    setSeconds(mins * 60);
  };

  const handleStartCustomPreset = (preset: CustomTimerPreset) => {
    const totalSecs = Math.max(1, preset.minutes * 60 + preset.seconds);
    setIsRunning(false);
    setIsBreakMode(false);
    setPomodoroMinutes(Math.max(1, Math.round(totalSecs / 60)));
    setSeconds(totalSecs);
    onToast(`Timer loaded: ${preset.label}`, 'info');
  };
  const handleStartBreak = (mins: number) => {
    setIsRunning(false);
    setIsBreakMode(true);
    setBreakMinutes(mins);
    setSeconds(mins * 60);
  };

  const handleReset = () => {
    setIsRunning(false);
    setIsBreakMode(false);
    setSeconds(mode === 'pomodoro' ? pomodoroMinutes * 60 : 0);
  };

  const openAddTopicSheet = () => {
    setEditingTopic(null);
    setTopicNameDraft('');
    setTopicTargetDraft('60');
    setIsTopicSheetOpen(true);
  };

  const openEditTopicSheet = (topic: FocusTopic) => {
    setEditingTopic(topic);
    setTopicNameDraft(topic.name);
    setTopicTargetDraft(String(topic.dailyTargetMinutes));
    setIsTopicSheetOpen(true);
  };

  const handleSaveTopic = async () => {
    const target = Number.parseInt(topicTargetDraft, 10);
    if (!topicNameDraft.trim() || !Number.isFinite(target) || target <= 0) {
      onToast('Topic name and daily target minutes must be valid.', 'error');
      return;
    }

    if (isTauriRuntime()) {
      try {
        const saved = await upsertFocusTopic({
          id: editingTopic?.id,
          name: topicNameDraft.trim(),
          dailyTargetMinutes: target,
          color: editingTopic?.color,
          isActive: editingTopic?.isActive ?? true,
        });
        await loadData();
        setSelectedTopicId(saved.id);
      } catch {
        onToast('Failed to save focus topic.', 'error');
        return;
      }
    } else if (editingTopic) {
      setTopics((prev) =>
        prev.map((t) =>
          t.id === editingTopic.id
            ? {
                ...t,
                name: topicNameDraft.trim(),
                dailyTargetMinutes: target,
                updatedAt: new Date().toISOString(),
              }
            : t,
        ),
      );
    } else {
      const id = `topic-${Date.now()}`;
      setTopics((prev) => [
        ...prev,
        {
          id,
          name: topicNameDraft.trim(),
          dailyTargetMinutes: target,
          color: '#2f5d50',
          isActive: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]);
      setSelectedTopicId(id);
    }

    setIsTopicSheetOpen(false);
    setEditingTopic(null);
    onToast(editingTopic ? 'Topic updated.' : 'Focus topic added.', 'success');
  };

  const handleDeleteTopic = async (topic: FocusTopic) => {
    if (isTauriRuntime()) {
      try {
        await deleteFocusTopic(topic.id);
        await loadData();
        onDataChanged();
      } catch {
        onToast('Failed to delete focus topic.', 'error');
        return;
      }
    } else {
      setTopics((prev) => {
        const next = prev.filter((t) => t.id !== topic.id);
        if (selectedTopicId === topic.id) {
          setSelectedTopicId(next[0]?.id ?? '');
        }
        return next;
      });
      setTodaySessions((prev) => prev.filter((s) => s.topicId !== topic.id));
    }
    onToast(`Topic "${topic.name}" deleted.`, 'info');
  };

  const handleSaveSession = async () => {
    if (!selectedTopicId) {
      onToast('Add and select a focus topic first.', 'error');
      return;
    }

    let durationMinutes = 1;
    if (mode === 'manual') {
      const parsed = Number.parseInt(manualMinutes, 10);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        onToast('Manual duration must be greater than 0 minutes.', 'error');
        return;
      }
      durationMinutes = parsed;
    } else {
      const elapsedSeconds =
        mode === 'pomodoro' ? pomodoroMinutes * 60 - seconds : seconds;
      durationMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes(),
    ).padStart(2, '0')}`;

    if (isTauriRuntime()) {
      try {
        await saveFocusSession({
          topicId: selectedTopicId,
          mode,
          durationMinutes,
          startedAt: nowIso,
          endedAt: nowIso,
          focusNote: note.trim() || null,
        });
        await loadData();
        onDataChanged();
      } catch {
        onToast('Failed to save focus session.', 'error');
        return;
      }
    } else {
      setStats((prev) => ({
        ...prev,
        todayMinutes: prev.todayMinutes + durationMinutes,
        weekMinutes: prev.weekMinutes + durationMinutes,
        sessionCountToday: prev.sessionCountToday + 1,
      }));
      onDataChanged();
    }

    setTodaySessions((prev) => [
      {
        id: `fs-${Date.now()}`,
        topicId: selectedTopicId,
        mode,
        durationMinutes,
        timeLabel,
        note: note.trim() || null,
      },
      ...prev,
    ]);

    setNote('');
    handleReset();
    onToast(`Saved ${durationMinutes}m focus session.`, 'success');
  };

  const pct = Math.round(
    clampRatio(stats.todayMinutes / Math.max(1, stats.dailyTargetMinutes)) * 100,
  );
  const weekBars = EMPTY_7_DAY_BARS.map((bar, idx) =>
    idx === EMPTY_7_DAY_BARS.length - 1 ? { ...bar, minutes: stats.todayMinutes } : bar,
  );

  return (
    <section className="space-y-4 px-4 pt-5 pb-24">
      {/* Clean Header (only page title) */}
      <div className="pr-10">
        <h1 className="text-xl font-bold text-[var(--text-primary)]">Focus &amp; Study</h1>
      </div>

      {/* Progress Summary */}
      <Card className="space-y-2 p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[var(--text-secondary)]">Today&apos;s Progress</span>
          <span className="font-semibold text-[var(--brand-text)] tabular-nums">{pct}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
          <div
            className="h-full rounded-full bg-[var(--brand-accent)] transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] tabular-nums">
          <span>
            {formatMinutesToHours(stats.todayMinutes)} /{' '}
            {formatMinutesToHours(stats.dailyTargetMinutes)}
          </span>
          <span>Weekly: {formatMinutesToHours(stats.weekMinutes)}</span>
        </div>
      </Card>

      {/* Timer / Manual Card */}
      <Card className="space-y-3.5 p-4 text-center">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface-muted)] p-1">
          {([
            { id: 'pomodoro', label: 'Pomodoro' },
            { id: 'stopwatch', label: 'Stopwatch' },
            { id: 'manual', label: 'Log Manually' },
          ] as const).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectMode(item.id)}
              className={cn(
                'min-h-[36px] rounded-lg text-[11px] font-semibold transition',
                mode === item.id
                  ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                  : 'text-[var(--text-primary)]',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {mode === 'manual' ? (
          <div className="space-y-2 py-2 text-left">
            <label className="block">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Study Duration (minutes)
              </span>
              <input
                type="number"
                min={1}
                value={manualMinutes}
                onChange={(e) => setManualMinutes(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 text-base font-bold text-[var(--text-primary)] tabular-nums outline-none"
              />
            </label>
          </div>
        ) : (
          <>
            {mode === 'pomodoro' ? (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {[25, 50].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => handlePresetMinutes(mins)}
                    className={cn(
                      'rounded-full px-3 py-1 text-[11px] font-semibold transition',
                      !isBreakMode && pomodoroMinutes === mins
                        ? 'bg-[var(--brand-primary)] text-white'
                        : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]',
                    )}
                  >
                    {mins}m
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const parsed = Number.parseInt(customMinutes, 10);
                    handlePresetMinutes(Number.isFinite(parsed) && parsed > 0 ? parsed : 40);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)]"
                >
                  Custom
                  <input
                    type="number"
                    min={1}
                    value={customMinutes}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setCustomMinutes(e.target.value)}
                    className="w-9 bg-transparent text-center font-semibold text-[var(--text-primary)] outline-none"
                  />
                  m
                </button>
              </div>
            ) : null}

            {mode === 'pomodoro' && customTimers.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {customTimers.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleStartCustomPreset(preset)}
                    className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-primary)] tabular-nums"
                  >
                    {preset.label} ({preset.minutes}m{preset.seconds > 0 ? ` ${preset.seconds}s` : ''})
                  </button>
                ))}
              </div>
            ) : null}

            <div className="flex items-center justify-center gap-2">
              <p className="text-4xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
                {formatClock(seconds)}
              </p>
              {isBreakMode ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-400">
                  <Coffee className="h-3 w-3" />
                  Break
                </span>
              ) : null}
            </div>

            {mode === 'pomodoro' ? (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => handleStartBreak(5)}
                  className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)]"
                >
                  Break 5m
                </button>
                <button
                  type="button"
                  onClick={() => handleStartBreak(15)}
                  className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)]"
                >
                  Break 15m
                </button>
                <button
                  type="button"
                  onClick={brownNoise.toggle}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium',
                    brownNoise.isPlaying
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)]',
                  )}
                >
                  {brownNoise.isPlaying ? (
                    <Volume2 className="h-3 w-3" />
                  ) : (
                    <VolumeX className="h-3 w-3" />
                  )}
                  Brown Noise
                </button>
              </div>
            ) : null}
          </>
        )}

        <div className="space-y-1 text-left">
          {topics.length === 0 ? (
            <button
              type="button"
              onClick={openAddTopicSheet}
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 text-xs font-medium text-[var(--text-secondary)]"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--brand-text)]" />
              No topics yet — tap to add your first topic
            </button>
          ) : (
            <>
              <select
                value={selectedTopicId}
                onChange={(e) => setSelectedTopicId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] outline-none"
              >
                {topics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.name} ({topic.dailyTargetMinutes} m/day)
                  </option>
                ))}
              </select>
              {activeTopic ? (
                <p className="px-1 text-[11px] text-[var(--text-secondary)] tabular-nums">
                  {activeTopicMinutesToday} / {activeTopic.dailyTargetMinutes} min today
                </p>
              ) : null}
            </>
          )}
        </div>

        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Study notes (optional)"
          className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 text-sm outline-none"
        />

        {mode !== 'manual' ? (
          <div className="flex gap-2">
            <Button fullWidth onClick={() => setIsRunning((prev) => !prev)}>
              {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>{isRunning ? 'Pause' : 'Start'}</span>
            </Button>
            <Button variant="secondary" onClick={handleReset} aria-label="Reset timer">
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        ) : null}

        <Button variant="secondary" fullWidth onClick={() => void handleSaveSession()}>
          <Check className="h-4 w-4 text-[var(--color-success)]" />
          <span>Finish &amp; Save Session</span>
        </Button>
      </Card>

      {/* Manage Topics (Edit & Delete) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Topics ({topics.length})
          </h2>
          <button
            type="button"
            onClick={openAddTopicSheet}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 text-xs font-semibold text-[var(--text-primary)] transition active:scale-[0.97]"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--brand-text)]" />
            Topic
          </button>
        </div>
        {topics.length === 0 ? (
          <Card className="p-4 text-center text-xs text-[var(--text-secondary)]">
            No custom topics yet. Tap + Topic to create one.
          </Card>
        ) : (
          topics.map((topic) => (
            <Card key={topic.id} className="flex items-center justify-between gap-2 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {topic.name}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                  Target: {topic.dailyTargetMinutes} min/day
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  aria-label={`Edit ${topic.name}`}
                  onClick={() => openEditTopicSheet(topic)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${topic.name}`}
                  onClick={() => void handleDeleteTopic(topic)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/30 bg-red-500/15 text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* 7-Day Mini Bar Chart (Recharts) */}
      <ScrollReveal>
        <Card className="space-y-2.5 p-4">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Last 7 Days</h2>
          <div className="h-32 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekBars} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--text-secondary)', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--text-secondary)', fontSize: 9 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'var(--bg-surface-muted)', opacity: 0.45 }}
                  formatter={(value: unknown) => [
                    `${typeof value === 'number' ? value : 0} min`,
                    'Focus',
                  ]}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: '10px',
                    fontSize: '11px',
                    color: 'var(--text-primary)',
                  }}
                  itemStyle={{ color: 'var(--text-primary)' }}
                />
                <Bar dataKey="minutes" radius={[5, 5, 0, 0]} maxBarSize={26} animationDuration={600}>
                  {weekBars.map((bar, idx) => (
                    <Cell
                      key={bar.label}
                      fill={
                        idx === weekBars.length - 1 && bar.minutes > 0
                          ? '#2f5d50'
                          : '#94a3b8'
                      }
                      fillOpacity={idx === weekBars.length - 1 ? 1 : 0.45}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </ScrollReveal>

      {/* Today's Sessions History */}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Today&apos;s Sessions ({todaySessions.length})
        </h2>
        {todaySessions.length === 0 ? (
          <Card className="p-4 text-center text-xs text-[var(--text-secondary)]">
            No focus sessions completed today yet.
          </Card>
        ) : (
          todaySessions.map((session) => (
            <Card key={session.id} className="flex items-start justify-between gap-3 p-3.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {topicMap.get(session.topicId)?.name ?? 'Focus Topic'}
                </p>
                {session.note ? (
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{session.note}</p>
                ) : null}
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  {session.timeLabel} • {session.mode}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-[var(--bg-surface-muted)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-text)] tabular-nums">
                {session.durationMinutes}m
              </span>
            </Card>
          ))
        )}
      </div>

      {/* Add / Edit Topic Sheet */}
      <BottomSheet
        open={isTopicSheetOpen}
        title={editingTopic ? 'Edit Focus Topic' : 'Add Focus Topic'}
        onClose={() => {
          setIsTopicSheetOpen(false);
          setEditingTopic(null);
        }}
      >
        <div className="space-y-3">
          <input
            type="text"
            value={topicNameDraft}
            onChange={(e) => setTopicNameDraft(e.target.value)}
            placeholder="Topic name (e.g. Reading, SQL, Math)"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 text-sm outline-none"
          />
          <input
            type="number"
            min={5}
            value={topicTargetDraft}
            onChange={(e) => setTopicTargetDraft(e.target.value)}
            placeholder="Daily target minutes (e.g. 60)"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 text-sm tabular-nums outline-none"
          />
          <Button fullWidth onClick={() => void handleSaveTopic()}>
            {editingTopic ? 'Save Changes' : 'Save Topic'}
          </Button>
        </div>
      </BottomSheet>
    </section>
  );
}
