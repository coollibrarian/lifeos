import { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Check,
  Plus,
  Volume2,
  VolumeX,
  Coffee,
} from 'lucide-react';

import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { BottomSheet } from '@/components/ui/BottomSheet';
import {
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

const MOCK_TOPICS: FocusTopic[] = [
  {
    id: 'topic-1',
    name: 'Belajar Rust & Tauri',
    dailyTargetMinutes: 90,
    color: '#2f5d50',
    isActive: true,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 'topic-2',
    name: 'Riset & Membaca',
    dailyTargetMinutes: 90,
    color: '#e07a5f',
    isActive: true,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
];

const MOCK_STATS: FocusStats = {
  todayMinutes: 105,
  dailyTargetMinutes: 180,
  weekMinutes: 540,
  sessionCountToday: 3,
};

const INITIAL_TODAY_SESSIONS: LocalFocusSessionItem[] = [
  {
    id: 'fs-1',
    topicId: 'topic-1',
    mode: 'pomodoro',
    durationMinutes: 50,
    timeLabel: '08:15',
    note: 'Skema SQLite & migrasi',
  },
  {
    id: 'fs-2',
    topicId: 'topic-2',
    mode: 'manual',
    durationMinutes: 30,
    timeLabel: '10:30',
    note: 'Membaca dokumentasi Tauri v2',
  },
  {
    id: 'fs-3',
    topicId: 'topic-1',
    mode: 'pomodoro',
    durationMinutes: 25,
    timeLabel: '13:45',
    note: 'Optimasi 3D on-demand',
  },
];

const MOCK_7_DAY_BARS = [
  { label: 'Sen', minutes: 60 },
  { label: 'Sel', minutes: 90 },
  { label: 'Rab', minutes: 75 },
  { label: 'Kam', minutes: 120 },
  { label: 'Jum', minutes: 45 },
  { label: 'Sab', minutes: 45 },
  { label: 'Min', minutes: 105 },
];

const TODAY_SESSIONS_STORAGE_KEY = 'lifeos_today_focus_sessions';

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.trunc(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function FocusPage({ onDataChanged, onToast }: FocusPageProps) {
  const [mode, setMode] = useState<FocusMode>('pomodoro');
  const [pomodoroMinutes, setPomodoroMinutes] = useState<number>(25);
  const [isBreakMode, setIsBreakMode] = useState<boolean>(false);
  const [breakMinutes, setBreakMinutes] = useState<number>(5);
  const [customMinutes, setCustomMinutes] = useState<string>('40');

  const [topics, setTopics] = useState<FocusTopic[]>(MOCK_TOPICS);
  const [selectedTopicId, setSelectedTopicId] = useState<string>(MOCK_TOPICS[0]?.id ?? '');
  const [stats, setStats] = useState<FocusStats>(MOCK_STATS);
  const [todaySessions, setTodaySessions] =
    useState<LocalFocusSessionItem[]>(INITIAL_TODAY_SESSIONS);

  const [isRunning, setIsRunning] = useState(false);
  const [seconds, setSeconds] = useState<number>(25 * 60);
  const [manualMinutes, setManualMinutes] = useState<string>('30');
  const [note, setNote] = useState('');

  // Topic modal
  const [isTopicSheetOpen, setIsTopicSheetOpen] = useState(false);
  const [newTopicName, setNewTopicName] = useState('');
  const [newTopicTarget, setNewTopicTarget] = useState('60');

  const brownNoise = useBrownNoise();

  const loadData = async () => {
    if (!isTauriRuntime()) return;
    try {
      const [loadedTopics, loadedStats] = await Promise.all([
        listFocusTopics(),
        getFocusStats(),
      ]);
      if (loadedTopics.length > 0) {
        setTopics(loadedTopics);
        if (!selectedTopicId) setSelectedTopicId(loadedTopics[0].id);
      }
      setStats(loadedStats);
    } catch {
      onToast('Gagal memuat statistik fokus lokal.', 'error');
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
              onToast('Sesi selesai! Waktunya istirahat sejenak.', 'success');
              return breakMinutes * 60;
            }
            setIsBreakMode(false);
            onToast('Istirahat selesai! Siap lanjut fokus.', 'info');
            return pomodoroMinutes * 60;
          }
          return prev - 1;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning, mode, isBreakMode, breakMinutes, pomodoroMinutes, onToast]);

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

  const handleSaveSession = async () => {
    if (!selectedTopicId) {
      onToast('Pilih topik fokus terlebih dahulu.', 'error');
      return;
    }

    let durationMinutes = 1;
    if (mode === 'manual') {
      const parsed = Number.parseInt(manualMinutes, 10);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        onToast('Durasi manual harus lebih dari 0 menit.', 'error');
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
        onToast('Gagal menyimpan sesi fokus.', 'error');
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
    onToast(`Sesi fokus ${durationMinutes} menit tersimpan.`, 'success');
  };

  const handleSaveTopic = async () => {
    const target = Number.parseInt(newTopicTarget, 10);
    if (!newTopicName.trim() || !Number.isFinite(target) || target <= 0) {
      onToast('Nama topik dan target menit wajib valid.', 'error');
      return;
    }
    if (isTauriRuntime()) {
      try {
        const created = await upsertFocusTopic({
          name: newTopicName.trim(),
          dailyTargetMinutes: target,
        });
        await loadData();
        setSelectedTopicId(created.id);
      } catch {
        onToast('Gagal menambahkan topik.', 'error');
        return;
      }
    } else {
      const id = `topic-${Date.now()}`;
      setTopics((prev) => [
        ...prev,
        {
          id,
          name: newTopicName.trim(),
          dailyTargetMinutes: target,
          color: '#2f5d50',
          isActive: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]);
      setSelectedTopicId(id);
    }
    setNewTopicName('');
    setNewTopicTarget('60');
    setIsTopicSheetOpen(false);
    onToast('Topik fokus ditambahkan.', 'success');
  };

  const pct = Math.round(
    clampRatio(stats.todayMinutes / Math.max(1, stats.dailyTargetMinutes)) * 100,
  );
  const maxBar = Math.max(120, ...MOCK_7_DAY_BARS.map((d) => d.minutes));

  return (
    <section className="space-y-4 px-4 pt-5 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between pr-10">
        <h1 className="text-xl font-bold text-[var(--text-primary)]">Focus &amp; Study</h1>
        <button
          type="button"
          onClick={() => setIsTopicSheetOpen(true)}
          className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 text-xs font-semibold text-[var(--text-primary)] transition active:scale-[0.97]"
        >
          <Plus className="h-3.5 w-3.5 text-[var(--brand-text)]" />
          Topic
        </button>
      </div>

      {/* Progress & Streak Summary */}
      <Card className="space-y-2 p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[var(--text-secondary)]">Today&apos;s Progress</span>
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-[var(--bg-surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
              5-day streak
            </span>
            <span className="font-semibold text-[var(--brand-primary)] tabular-nums">{pct}%</span>
          </div>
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
                  ? 'bg-[var(--bg-surface)] text-[var(--brand-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]',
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
                Durasi Belajar (menit)
              </span>
              <input
                type="number"
                min={1}
                value={manualMinutes}
                onChange={(e) => setManualMinutes(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] px-3 text-base font-bold text-[var(--text-primary)] tabular-nums outline-none"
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

            <div className="flex items-center justify-center gap-2">
              <p className="text-4xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
                {formatClock(seconds)}
              </p>
              {isBreakMode ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                  <Coffee className="h-3 w-3" />
                  Istirahat
                </span>
              ) : null}
            </div>

            {mode === 'pomodoro' ? (
              <div className="flex items-center justify-center gap-2">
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
          <select
            value={selectedTopicId}
            onChange={(e) => setSelectedTopicId(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] outline-none"
          >
            {topics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.name} ({topic.dailyTargetMinutes} mnt/hari)
              </option>
            ))}
          </select>
          {activeTopic ? (
            <p className="px-1 text-[11px] text-[var(--text-secondary)] tabular-nums">
              {activeTopicMinutesToday} / {activeTopic.dailyTargetMinutes} mnt hari ini
            </p>
          ) : null}
        </div>

        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Catatan materi yang dipelajari (opsional)"
          className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] px-3 text-sm outline-none"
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

      {/* 7-Day Mini Bar Chart (Pure SVG) */}
      <Card className="space-y-2.5 p-4">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Last 7 Days</h2>
        <div className="flex h-20 items-end justify-between gap-2 pt-1">
          {MOCK_7_DAY_BARS.map((bar, idx) => {
            const hPct = Math.round((bar.minutes / maxBar) * 100);
            const isToday = idx === MOCK_7_DAY_BARS.length - 1;
            return (
              <div key={bar.label} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex h-14 w-full items-end">
                  <div
                    className={cn(
                      'w-full rounded-t-md transition-all',
                      isToday ? 'bg-[var(--brand-primary)]' : 'bg-[var(--bg-surface-muted)]',
                    )}
                    style={{ height: `${Math.max(12, hPct)}%` }}
                  />
                </div>
                <span className="text-[10px] font-medium text-[var(--text-secondary)]">
                  {bar.label}
                </span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Today's Sessions History */}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Today&apos;s Sessions ({todaySessions.length})
        </h2>
        {todaySessions.length === 0 ? (
          <Card className="p-4 text-center text-xs text-[var(--text-secondary)]">
            Belum ada sesi fokus selesai hari ini.
          </Card>
        ) : (
          todaySessions.map((session) => (
            <Card key={session.id} className="flex items-start justify-between gap-3 p-3.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {topicMap.get(session.topicId)?.name ?? 'Topik Fokus'}
                </p>
                {session.note ? (
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{session.note}</p>
                ) : null}
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  {session.timeLabel} • {session.mode}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-[var(--brand-primary)]/10 px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-primary)] tabular-nums">
                {session.durationMinutes} mnt
              </span>
            </Card>
          ))
        )}
      </div>

      {/* Add Topic Sheet */}
      <BottomSheet
        open={isTopicSheetOpen}
        title="Tambah Topik Fokus"
        onClose={() => setIsTopicSheetOpen(false)}
      >
        <div className="space-y-3">
          <input
            type="text"
            value={newTopicName}
            onChange={(e) => setNewTopicName(e.target.value)}
            placeholder="Nama topik (misal: Belajar SQL)"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] px-3 text-sm outline-none"
          />
          <input
            type="number"
            min={5}
            value={newTopicTarget}
            onChange={(e) => setNewTopicTarget(e.target.value)}
            placeholder="Target menit harian (misal: 60)"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] px-3 text-sm tabular-nums outline-none"
          />
          <Button fullWidth onClick={() => void handleSaveTopic()}>
            Simpan Topik
          </Button>
        </div>
      </BottomSheet>
    </section>
  );
}
