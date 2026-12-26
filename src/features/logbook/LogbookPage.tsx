import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Save,
  Copy,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Download,
  ListPlus,
  Trash2,
} from 'lucide-react';

import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ScrollReveal } from '@/components/shared/ScrollReveal';
import { HabitTrackerCard } from './HabitTrackerCard';
import { buildCsv, exportCsvFile } from '@/utils/csv';
import {
  isTauriRuntime,
  listLogbooksByMonth,
  upsertDailyLogbook,
} from '@/lib/tauri';
import { cn } from '@/lib/cn';
import type { DailyLogbook } from '@/types';

interface LogbookPageProps {
  onDataChanged: () => void;
  onToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

const SCORE_OPTIONS = [1, 2, 3, 4, 5] as const;

const MOOD_MICRO_LABELS: Record<number, string> = {
  1: 'Heavy',
  2: 'Low',
  3: 'Steady',
  4: 'Good',
  5: 'Great',
};

const MOOD_DOT_COLORS: Record<number, string> = {
  1: 'bg-indigo-300',
  2: 'bg-sky-300',
  3: 'bg-amber-300',
  4: 'bg-orange-400',
  5: 'bg-emerald-500',
};

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TODAY_SESSIONS_STORAGE_KEY = 'lifeos_today_focus_sessions';

function formatReadableDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map((n) => Number.parseInt(n, 10));
  if (!y || !m || !d) return isoDate;
  return `${d} ${SHORT_MONTHS[m - 1] ?? m} ${y}`;
}

function formatFullMonthLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map((n) => Number.parseInt(n, 10));
  if (!y || !m || m < 1 || m > 12) return yearMonth;
  return `${FULL_MONTHS[m - 1]} ${y}`;
}

function shiftYearMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split('-').map((n) => Number.parseInt(n, 10));
  const date = new Date(Date.UTC(y || 2026, (m || 1) - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function buildMonthGrid(yearMonth: string): Array<string | null> {
  const [y, m] = yearMonth.split('-').map((n) => Number.parseInt(n, 10));
  if (!y || !m) return [];
  const firstDayUtc = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); // 0=Sun..6=Sat
  const leadingBlanks = (firstDayUtc + 6) % 7; // Convert to Mon=0..Sun=6
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();

  const cells: Array<string | null> = Array.from({ length: leadingBlanks }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(`${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
  }
  return cells;
}

function shiftDate(isoDate: string, deltaDays: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + deltaDays);
  return date.toISOString().slice(0, 10);
}

const MOCK_ARCHIVE: DailyLogbook[] = [];

export function LogbookPage({ onDataChanged, onToast }: LogbookPageProps) {
  const todayDate = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState<string>(todayDate);
  const [showCalendarPopup, setShowCalendarPopup] = useState<boolean>(false);

  const [activities, setActivities] = useState('');
  const [lessonsLearned, setLessonsLearned] = useState('');
  const [obstacles, setObstacles] = useState('');
  const [moodScore, setMoodScore] = useState<number>(4);
  const [energyScore, setEnergyScore] = useState<number>(3);
  const [archive, setArchive] = useState<DailyLogbook[]>(MOCK_ARCHIVE);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState<boolean>(false);

  const yearMonth = selectedDate.slice(0, 7);
  const draftKey = `lifeos_logbook_draft_${selectedDate}`;
  const archiveByDate = useMemo(
    () => new Map(archive.map((entry) => [entry.logDate, entry])),
    [archive],
  );
  const calendarCells = useMemo(() => buildMonthGrid(yearMonth), [yearMonth]);

  const loadMonth = async (month: string) => {
    if (!isTauriRuntime()) return;
    try {
      const entries = await listLogbooksByMonth(month);
      setArchive(entries);
    } catch {
      onToast('Failed to load logbook archive for this month.', 'error');
    }
  };

  useEffect(() => {
    void loadMonth(yearMonth);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yearMonth]);

  // Restore saved entry or auto-saved draft when selectedDate changes
  useEffect(() => {
    const existing = archive.find((e) => e.logDate === selectedDate);
    if (existing) {
      setActivities(existing.activities);
      setLessonsLearned(existing.lessonsLearned);
      setObstacles(existing.obstacles);
      setMoodScore(existing.moodScore);
      setEnergyScore(existing.energyScore);
      return;
    }

    if (typeof window !== 'undefined') {
      const rawDraft = window.localStorage.getItem(draftKey);
      if (rawDraft) {
        try {
          const parsed = JSON.parse(rawDraft) as {
            activities?: string;
            lessonsLearned?: string;
            obstacles?: string;
            moodScore?: number;
            energyScore?: number;
          };
          setActivities(parsed.activities ?? '');
          setLessonsLearned(parsed.lessonsLearned ?? '');
          setObstacles(parsed.obstacles ?? '');
          setMoodScore(parsed.moodScore ?? 4);
          setEnergyScore(parsed.energyScore ?? 3);
          return;
        } catch {
          // Ignore malformed draft JSON.
        }
      }
    }

    setActivities('');
    setLessonsLearned('');
    setObstacles('');
    setMoodScore(4);
    setEnergyScore(3);
  }, [selectedDate, archive, draftKey]);

  // Auto-save draft locally
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!activities && !lessonsLearned && !obstacles) return;
    window.localStorage.setItem(
      draftKey,
      JSON.stringify({ activities, lessonsLearned, obstacles, moodScore, energyScore }),
    );
  }, [activities, lessonsLearned, obstacles, moodScore, energyScore, draftKey]);

  const handlePullFocusSummary = () => {
    let lines: string[] = [];
    if (typeof window !== 'undefined') {
      const raw = window.localStorage.getItem(TODAY_SESSIONS_STORAGE_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as Array<{
            timeLabel: string;
            durationMinutes: number;
            note: string | null;
          }>;
          lines = parsed.map(
            (s) => `• ${s.timeLabel} (${s.durationMinutes} mnt)${s.note ? `: ${s.note}` : ''}`,
          );
        } catch {
          lines = [];
        }
      }
    }
    const snippet =
      lines.length > 0
        ? `Today's focus summary:\n${lines.join('\n')}`
        : 'No focus sessions logged today yet.';
    setActivities((prev) => (prev.trim() ? `${prev.trim()}\n\n${snippet}` : snippet));
    onToast('Focus summary inserted.', 'info');
  };

  const handleConfirmClearAll = () => {
    setActivities('');
    setLessonsLearned('');
    setObstacles('');
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(draftKey);
    }
    setIsClearConfirmOpen(false);
    onToast('All logbook text fields cleared.', 'info');
  };

  const handleCopyFormatted = async () => {
    const formatted = [
      `Daily Logbook — ${formatReadableDate(selectedDate)}`,
      `Mood: ${moodScore}/5 (${MOOD_MICRO_LABELS[moodScore]}) | Energy: ${energyScore}/5 (${MOOD_MICRO_LABELS[energyScore]})`,
      '',
      "Today's Activities:",
      activities.trim() || '-',
      '',
      'Key Takeaways:',
      lessonsLearned.trim() || '-',
      '',
      'Blockers:',
      obstacles.trim() || '-',
    ].join('\n');

    try {
      await navigator.clipboard.writeText(formatted);
      onToast('Logbook copied to clipboard.', 'success');
    } catch {
      onToast('Failed to copy to clipboard.', 'error');
    }
  };

  const handleSave = async () => {
    if (isTauriRuntime()) {
      try {
        await upsertDailyLogbook({
          logDate: selectedDate,
          activities: activities.trim(),
          lessonsLearned: lessonsLearned.trim(),
          obstacles: obstacles.trim(),
          moodScore,
          energyScore,
        });
        await loadMonth(yearMonth);
        onDataChanged();
      } catch {
        onToast('Failed to save today’s logbook.', 'error');
        return;
      }
    } else {
      const mockEntry: DailyLogbook = {
        id: `log-${selectedDate}`,
        logDate: selectedDate,
        activities: activities.trim(),
        lessonsLearned: lessonsLearned.trim(),
        obstacles: obstacles.trim(),
        moodScore,
        energyScore,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setArchive((prev) =>
        [mockEntry, ...prev.filter((e) => e.logDate !== selectedDate)].sort((a, b) =>
          b.logDate.localeCompare(a.logDate),
        ),
      );
      onDataChanged();
    }

    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(draftKey);
    }
    onToast('Logbook saved & diorama updated.', 'success');
  };

  const handleExportLogbookCsv = async () => {
    if (archive.length === 0) {
      onToast('No logbook entries this month to export.', 'info');
      return;
    }
    const headers = ['Date', 'Mood (1-5)', 'Energy (1-5)', 'Activities', 'Key Takeaways', 'Blockers'];
    const rows = archive.map((entry) => [
      entry.logDate,
      entry.moodScore,
      entry.energyScore,
      entry.activities,
      entry.lessonsLearned,
      entry.obstacles,
    ]);
    try {
      const csv = buildCsv(headers, rows);
      const { locationLabel } = await exportCsvFile(`lifeos-logbook-${yearMonth}.csv`, csv);
      onToast(`Exported CSV: ${locationLabel}`, 'success');
    } catch {
      onToast('Failed to export logbook CSV.', 'error');
    }
  };

  const trendPoints = useMemo(() => {
    const recent = archive.slice(0, 7).reverse();
    if (recent.length === 0) {
      return [
        { label: selectedDate.slice(8, 10), mood: moodScore, energy: energyScore },
      ];
    }
    return recent.map((entry) => ({
      label: entry.logDate.slice(8, 10),
      mood: entry.moodScore,
      energy: entry.energyScore,
    }));
  }, [archive, selectedDate, moodScore, energyScore]);

  const charHintClass = (len: number) =>
    len >= 100 ? 'text-emerald-700 font-semibold' : 'text-[var(--text-secondary)]';

  return (
    <section className="space-y-4 px-4 pt-5 pb-24">
      {/* Clean Header (only page title) */}
      <div className="pr-10">
        <h1 className="text-xl font-bold text-[var(--text-primary)]">Logbook</h1>
      </div>

      {/* Date Navigator Bar placed neatly below title */}
      <Card className="flex items-center justify-between gap-2 p-2.5">
        <div className="flex flex-1 items-center justify-between rounded-xl bg-[var(--bg-surface-muted)] px-1.5 py-1">
          <button
            type="button"
            aria-label="Previous day"
            onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            {formatReadableDate(selectedDate)}
          </span>
          <button
            type="button"
            aria-label="Next day"
            onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <button
          type="button"
          aria-label="Open calendar archive"
          onClick={() => setShowCalendarPopup((prev) => !prev)}
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition',
            showCalendarPopup
              ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)]',
          )}
        >
          <Calendar className="h-4 w-4" />
        </button>
      </Card>

      {/* Full Monthly Calendar Grid */}
      {showCalendarPopup ? (
        <Card className="space-y-3 p-3.5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => {
                const prevMonth = shiftYearMonth(yearMonth, -1);
                setSelectedDate(`${prevMonth}-01`);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-stone-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              {formatFullMonthLabel(yearMonth)}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => {
                const nextMonth = shiftYearMonth(yearMonth, 1);
                setSelectedDate(`${nextMonth}-01`);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-stone-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAY_HEADERS.map((label) => (
              <span
                key={label}
                className="py-1 text-[10px] font-semibold text-[var(--text-secondary)]"
              >
                {label}
              </span>
            ))}

            {calendarCells.map((cellDate, idx) => {
              if (!cellDate) {
                return <div key={`empty-${idx}`} className="h-9" />;
              }
              const dayNum = Number.parseInt(cellDate.slice(8, 10), 10);
              const entry = archiveByDate.get(cellDate);
              const isSelected = cellDate === selectedDate;
              const isToday = cellDate === todayDate;

              return (
                <button
                  key={cellDate}
                  type="button"
                  onClick={() => {
                    setSelectedDate(cellDate);
                    setShowCalendarPopup(false);
                  }}
                  className={cn(
                    'flex h-9 flex-col items-center justify-center rounded-xl text-xs font-medium transition tabular-nums',
                    isSelected
                      ? 'bg-[var(--brand-primary)] font-semibold text-white'
                      : isToday
                        ? 'border border-[var(--brand-primary)] text-[var(--brand-primary)]'
                        : 'text-[var(--text-primary)] hover:bg-stone-100',
                  )}
                >
                  <span className="leading-none">{dayNum}</span>
                  <span
                    className={cn(
                      'mt-0.5 h-1.5 w-1.5 rounded-full',
                      entry
                        ? isSelected
                          ? 'bg-emerald-200'
                          : MOOD_DOT_COLORS[entry.moodScore]
                        : 'bg-transparent',
                    )}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 border-t border-[var(--border-subtle)] pt-2 text-[10px] text-[var(--text-secondary)]">
            {SCORE_OPTIONS.map((score) => (
              <span key={score} className="inline-flex items-center gap-1">
                <span className={cn('h-1.5 w-1.5 rounded-full', MOOD_DOT_COLORS[score])} />
                <span>{MOOD_MICRO_LABELS[score]}</span>
              </span>
            ))}
          </div>
        </Card>
      ) : null}

      {/* Main Editor Card */}
      <Card className="space-y-3.5 p-4">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Today&apos;s Activities
            </span>
            <button
              type="button"
              onClick={handlePullFocusSummary}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] transition"
            >
              <ListPlus className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
              Insert Focus Summary
            </button>
          </div>
          <textarea
            rows={3}
            value={activities}
            onChange={(e) => setActivities(e.target.value)}
            placeholder="What key things did you work on today?"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-transparent p-3 text-sm outline-none"
          />
          <p className={cn('text-right text-[10px] tabular-nums', charHintClass(activities.length))}>
            {activities.length} chars
          </p>
        </div>

        <div className="space-y-1">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Key Takeaways
          </span>
          <textarea
            rows={2}
            value={lessonsLearned}
            onChange={(e) => setLessonsLearned(e.target.value)}
            placeholder="One useful thing you learned today..."
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-transparent p-3 text-sm outline-none"
          />
          <p
            className={cn(
              'text-right text-[10px] tabular-nums',
              charHintClass(lessonsLearned.length),
            )}
          >
            {lessonsLearned.length} chars
          </p>
        </div>

        <div className="space-y-1">
          <span className="text-xs font-medium text-[var(--text-secondary)]">Blockers</span>
          <textarea
            rows={2}
            value={obstacles}
            onChange={(e) => setObstacles(e.target.value)}
            placeholder="Obstacles or things to improve tomorrow..."
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-transparent p-3 text-sm outline-none"
          />
          <p className={cn('text-right text-[10px] tabular-nums', charHintClass(obstacles.length))}>
            {obstacles.length} chars
          </p>
        </div>

        {/* Mood & Energy with Micro Labels */}
        <div className="space-y-3">
          <div>
            <span className="text-xs font-medium text-[var(--text-secondary)]">Mood (1–5)</span>
            <div className="mt-1.5 grid grid-cols-5 gap-1">
              {SCORE_OPTIONS.map((score) => (
                <button
                  key={score}
                  type="button"
                  onClick={() => setMoodScore(score)}
                  className={cn(
                    'flex flex-col items-center justify-center rounded-xl py-1.5 transition',
                    moodScore === score
                      ? 'bg-[var(--brand-primary)] text-white'
                      : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]',
                  )}
                >
                  <span className="text-xs font-bold">{score}</span>
                  <span className="text-[9px] opacity-85">{MOOD_MICRO_LABELS[score]}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-xs font-medium text-[var(--text-secondary)]">Energy (1–5)</span>
            <div className="mt-1.5 grid grid-cols-5 gap-1">
              {SCORE_OPTIONS.map((score) => (
                <button
                  key={score}
                  type="button"
                  onClick={() => setEnergyScore(score)}
                  className={cn(
                    'flex flex-col items-center justify-center rounded-xl py-1.5 transition',
                    energyScore === score
                      ? 'bg-[var(--brand-accent)] text-white'
                      : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]',
                  )}
                >
                  <span className="text-xs font-bold">{score}</span>
                  <span className="text-[9px] opacity-85">{MOOD_MICRO_LABELS[score]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-[1fr_auto_auto] gap-2">
          <Button fullWidth onClick={() => void handleSave()}>
            <Save className="h-4 w-4" />
            <span>Save Entry</span>
          </Button>
          <Button
            variant="secondary"
            aria-label="Copy formatted entry"
            onClick={() => void handleCopyFormatted()}
            className="px-3.5"
          >
            <Copy className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            aria-label="Clear all text"
            disabled={!activities && !lessonsLearned && !obstacles}
            onClick={() => setIsClearConfirmOpen(true)}
            className="border-red-500/30 bg-red-500/15 px-3.5 text-red-400"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </Card>

      {/* 7-Day Mood vs Energy Line Chart (Recharts) */}
      <ScrollReveal>
        <Card className="space-y-2 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Mood vs Energy Trend
          </h2>
          <div className="flex items-center gap-2 text-[10px] text-[var(--text-secondary)]">
            <button
              type="button"
              onClick={() => void handleExportLogbookCsv()}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2 py-0.5 font-semibold text-[var(--text-primary)]"
            >
              <Download className="h-3 w-3 text-[var(--brand-text)]" />
              CSV
            </button>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[var(--brand-primary)]" /> Mood
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[var(--brand-accent)]" /> Energy
            </span>
          </div>
        </div>
          <div className="h-36 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendPoints} margin={{ top: 8, right: 8, left: -26, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--text-secondary)', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[1, 5]}
                  ticks={[1, 3, 5]}
                  tick={{ fill: 'var(--text-secondary)', fontSize: 9 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: '10px',
                    fontSize: '11px',
                    color: 'var(--text-primary)',
                  }}
                  itemStyle={{ color: 'var(--text-primary)' }}
                />
                <Line
                  type="monotone"
                  dataKey="mood"
                  name="Mood"
                  stroke="#2f5d50"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#2f5d50' }}
                  activeDot={{ r: 5 }}
                  animationDuration={650}
                />
                <Line
                  type="monotone"
                  dataKey="energy"
                  name="Energy"
                  stroke="#e07a5f"
                  strokeWidth={2.5}
                  strokeDasharray="4 3"
                  dot={{ r: 3, fill: '#e07a5f' }}
                  activeDot={{ r: 5 }}
                  animationDuration={650}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </ScrollReveal>

      {/* Daily Habit Tracker + 21-day Heatmap */}
      <HabitTrackerCard selectedDate={selectedDate} onToast={onToast} />

      {/* Confirm Clear All Text Sheet */}
      <BottomSheet
        open={isClearConfirmOpen}
        title="Clear All Text?"
        subtitle={`Entry date: ${formatReadableDate(selectedDate)}`}
        onClose={() => setIsClearConfirmOpen(false)}
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Are you sure you want to clear Today&apos;s Activities, Key Takeaways, and Blockers?
            Any unsaved draft for this date will also be removed.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" fullWidth onClick={() => setIsClearConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" fullWidth onClick={handleConfirmClearAll}>
              <Trash2 className="h-4 w-4" />
              <span>Yes, Clear All</span>
            </Button>
          </div>
        </div>
      </BottomSheet>
    </section>
  );
}
