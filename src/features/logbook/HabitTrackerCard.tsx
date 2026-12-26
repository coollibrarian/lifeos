import { useEffect, useMemo, useState } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ScrollReveal } from '@/components/shared/ScrollReveal';
import { cn } from '@/lib/cn';
import {
  deleteHabit,
  isTauriRuntime,
  listHabitLogs,
  listHabits,
  toggleHabitLog,
  upsertHabit,
} from '@/lib/tauri';
import type { Habit, HabitLog } from '@/types';

interface HabitTrackerCardProps {
  selectedDate: string;
  onToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

const HABIT_COLORS = ['#2f5d50', '#e07a5f', '#3b82f6', '#8b5cf6', '#d97706'];
const BROWSER_HABITS_KEY = 'lifeos_habits_v1';
const BROWSER_HABIT_LOGS_KEY = 'lifeos_habit_logs_v1';

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function buildHeatmapDates(endDate: string, count: number): string[] {
  const dates: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    dates.push(shiftIsoDate(endDate, -i));
  }
  return dates;
}

function computeStreak(logDates: Set<string>, endDate: string): number {
  let streak = 0;
  let cursor = endDate;
  while (logDates.has(cursor)) {
    streak += 1;
    cursor = shiftIsoDate(cursor, -1);
  }
  return streak;
}

export function HabitTrackerCard({ selectedDate, onToast }: HabitTrackerCardProps) {
  const [habits, setHabits] = useState<Habit[]>(() => {
    if (typeof window === 'undefined' || isTauriRuntime()) return [];
    try {
      const raw = window.localStorage.getItem(BROWSER_HABITS_KEY);
      return raw ? (JSON.parse(raw) as Habit[]) : [];
    } catch {
      return [];
    }
  });
  const [logs, setLogs] = useState<HabitLog[]>(() => {
    if (typeof window === 'undefined' || isTauriRuntime()) return [];
    try {
      const raw = window.localStorage.getItem(BROWSER_HABIT_LOGS_KEY);
      return raw ? (JSON.parse(raw) as HabitLog[]) : [];
    } catch {
      return [];
    }
  });

  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [habitName, setHabitName] = useState('');
  const [habitColor, setHabitColor] = useState(HABIT_COLORS[0]);
  const [habitTarget, setHabitTarget] = useState('7');

  const heatmapDates = useMemo(() => buildHeatmapDates(selectedDate, 21), [selectedDate]);
  const startDate = heatmapDates[0] ?? selectedDate;

  const loadHabitData = async (): Promise<void> => {
    if (!isTauriRuntime()) return;
    try {
      const [loadedHabits, loadedLogs] = await Promise.all([
        listHabits(),
        listHabitLogs(startDate, selectedDate),
      ]);
      setHabits(loadedHabits);
      setLogs(loadedLogs);
    } catch {
      onToast('Failed to load local habits.', 'error');
    }
  };

  useEffect(() => {
    void loadHabitData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate]);

  useEffect(() => {
    if (typeof window !== 'undefined' && !isTauriRuntime()) {
      window.localStorage.setItem(BROWSER_HABITS_KEY, JSON.stringify(habits));
    }
  }, [habits]);

  useEffect(() => {
    if (typeof window !== 'undefined' && !isTauriRuntime()) {
      window.localStorage.setItem(BROWSER_HABIT_LOGS_KEY, JSON.stringify(logs));
    }
  }, [logs]);

  const logsByHabit = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const log of logs) {
      let set = map.get(log.habitId);
      if (!set) {
        set = new Set<string>();
        map.set(log.habitId, set);
      }
      set.add(log.logDate);
    }
    return map;
  }, [logs]);

  const openAddSheet = (): void => {
    setEditingHabit(null);
    setHabitName('');
    setHabitColor(HABIT_COLORS[0]);
    setHabitTarget('7');
    setIsSheetOpen(true);
  };

  const openEditSheet = (habit: Habit): void => {
    setEditingHabit(habit);
    setHabitName(habit.name);
    setHabitColor(habit.color);
    setHabitTarget(String(habit.targetDaysPerWeek));
    setIsSheetOpen(true);
  };

  const handleSaveHabit = async (): Promise<void> => {
    if (!habitName.trim()) {
      onToast('Habit name is required.', 'error');
      return;
    }
    const targetDays = Math.min(7, Math.max(1, Number.parseInt(habitTarget, 10) || 7));

    if (isTauriRuntime()) {
      try {
        await upsertHabit({
          id: editingHabit?.id,
          name: habitName.trim(),
          color: habitColor,
          targetDaysPerWeek: targetDays,
        });
        await loadHabitData();
      } catch {
        onToast('Failed to save habit.', 'error');
        return;
      }
    } else if (editingHabit) {
      setHabits((prev) =>
        prev.map((h) =>
          h.id === editingHabit.id
            ? {
                ...h,
                name: habitName.trim(),
                color: habitColor,
                targetDaysPerWeek: targetDays,
                updatedAt: new Date().toISOString(),
              }
            : h,
        ),
      );
    } else {
      const now = new Date().toISOString();
      setHabits((prev) => [
        ...prev,
        {
          id: `hab-${Date.now()}`,
          name: habitName.trim(),
          color: habitColor,
          targetDaysPerWeek: targetDays,
          isArchived: false,
          createdAt: now,
          updatedAt: now,
        },
      ]);
    }

    onToast(editingHabit ? 'Habit updated.' : 'Habit added.', 'success');
    setIsSheetOpen(false);
    setEditingHabit(null);
  };

  const handleDeleteHabit = async (habit: Habit): Promise<void> => {
    if (isTauriRuntime()) {
      try {
        await deleteHabit(habit.id);
        await loadHabitData();
      } catch {
        onToast('Failed to delete habit.', 'error');
        return;
      }
    } else {
      setHabits((prev) => prev.filter((h) => h.id !== habit.id));
      setLogs((prev) => prev.filter((l) => l.habitId !== habit.id));
    }
    onToast('Habit deleted.', 'info');
    setIsSheetOpen(false);
    setEditingHabit(null);
  };

  const handleToggleDate = async (habitId: string, logDate: string): Promise<void> => {
    if (isTauriRuntime()) {
      try {
        await toggleHabitLog(habitId, logDate);
        await loadHabitData();
      } catch {
        onToast('Failed to update habit log.', 'error');
      }
      return;
    }

    const exists = logs.some((l) => l.habitId === habitId && l.logDate === logDate);
    if (exists) {
      setLogs((prev) => prev.filter((l) => !(l.habitId === habitId && l.logDate === logDate)));
    } else {
      setLogs((prev) => [
        ...prev,
        {
          id: `hl-${Date.now()}`,
          habitId,
          logDate,
          createdAt: new Date().toISOString(),
        },
      ]);
    }
  };

  return (
    <ScrollReveal>
      <Card className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Daily Habits (21d Heatmap)
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Tap check-in for {selectedDate}
            </p>
          </div>
          <button
            type="button"
            onClick={openAddSheet}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 text-xs font-semibold text-[var(--text-primary)] transition active:scale-[0.97]"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--brand-text)]" />
            Habit
          </button>
        </div>

        {habits.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4 text-center">
            <p className="text-xs text-[var(--text-secondary)]">
              No daily habits yet. Track small routines to build consistency.
            </p>
            <Button
              variant="secondary"
              onClick={openAddSheet}
              className="mt-2.5 min-h-[34px] text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Add First Habit
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {habits.map((habit) => {
              const dateSet = logsByHabit.get(habit.id) ?? new Set<string>();
              const isDoneSelected = dateSet.has(selectedDate);
              const streak = computeStreak(dateSet, selectedDate);
              return (
                <div
                  key={habit.id}
                  className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: habit.color }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {habit.name}
                        </p>
                        <p className="text-[10px] text-[var(--text-secondary)] tabular-nums">
                          {streak > 0 ? `${streak}d streak • ` : ''}
                          Target {habit.targetDaysPerWeek}d/wk
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Edit ${habit.name}`}
                        onClick={() => openEditSheet(habit)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Toggle ${habit.name} on ${selectedDate}`}
                        onClick={() => void handleToggleDate(habit.id, selectedDate)}
                        style={
                          isDoneSelected
                            ? { backgroundColor: habit.color, borderColor: habit.color }
                            : undefined
                        }
                        className={cn(
                          'flex h-8 min-w-[34px] items-center justify-center rounded-lg border px-2 text-xs font-semibold transition active:scale-95',
                          isDoneSelected
                            ? 'text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                        )}
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* 21-day compact heatmap strip */}
                  <div
                    className="grid grid-cols-[repeat(21,minmax(0,1fr))] gap-1"
                    aria-label={`${habit.name} 21-day heatmap`}
                  >
                    {heatmapDates.map((d) => {
                      const active = dateSet.has(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          title={d}
                          aria-label={`${habit.name} ${d}`}
                          onClick={() => void handleToggleDate(habit.id, d)}
                          style={active ? { backgroundColor: habit.color } : undefined}
                          className={cn(
                            'h-2.5 w-full rounded-[3px] transition',
                            active ? 'opacity-95' : 'bg-[var(--bg-surface)] opacity-70',
                            d === selectedDate ? 'ring-1 ring-[var(--text-primary)]' : '',
                          )}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <BottomSheet
        open={isSheetOpen}
        title={editingHabit ? 'Edit Habit' : 'Add Habit'}
        onClose={() => {
          setIsSheetOpen(false);
          setEditingHabit(null);
        }}
      >
        <div className="space-y-3.5">
          <input
            type="text"
            value={habitName}
            onChange={(e) => setHabitName(e.target.value)}
            placeholder="Habit name (e.g. Drink 2L water, Read 15m)"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 text-sm outline-none"
          />

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Weekly Target (days per week)
            </span>
            <input
              type="number"
              min={1}
              max={7}
              value={habitTarget}
              onChange={(e) => setHabitTarget(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 text-sm tabular-nums outline-none"
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Accent Color</span>
            <div className="flex items-center gap-2">
              {HABIT_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Habit color ${hex}`}
                  onClick={() => setHabitColor(hex)}
                  className={cn(
                    'h-7 w-7 rounded-full transition',
                    habitColor === hex
                      ? 'ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-surface)]'
                      : '',
                  )}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            {editingHabit ? (
              <Button
                variant="secondary"
                aria-label="Delete habit"
                onClick={() => void handleDeleteHabit(editingHabit)}
                className="border-red-500/30 bg-red-500/15 px-3.5 text-red-400"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            ) : null}
            <Button fullWidth onClick={() => void handleSaveHabit()}>
              {editingHabit ? 'Save Changes' : 'Save Habit'}
            </Button>
          </div>
        </div>
      </BottomSheet>
    </ScrollReveal>
  );
}
