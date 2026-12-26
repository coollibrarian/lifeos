import { useState } from 'react';
import {
  Clock as ClockIcon,
  LocateFixed,
  MapPin,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import {
  formatTimerClock,
  getDefaultClockSettings,
  requestCurrentLocation,
  type ClockSettings,
  type ClockSnapshot,
  type CustomTimerPreset,
} from '@/lib/clock';

interface ClockSheetProps {
  open: boolean;
  clockSettings: ClockSettings;
  clockSnapshot: ClockSnapshot;
  customTimers: CustomTimerPreset[];
  activeTimerLabel: string;
  activeTimerSeconds: number;
  isTimerRunning: boolean;
  onSaveClockSettings: (next: ClockSettings) => void;
  onSaveTimers: (next: CustomTimerPreset[]) => void;
  onSelectTimerPreset: (preset: CustomTimerPreset) => void;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  onClose: () => void;
  onToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

export function ClockSheet({
  open,
  clockSettings,
  clockSnapshot,
  customTimers,
  activeTimerLabel,
  activeTimerSeconds,
  isTimerRunning,
  onSaveClockSettings,
  onSaveTimers,
  onSelectTimerPreset,
  onToggleTimer,
  onResetTimer,
  onClose,
  onToast,
}: ClockSheetProps) {
  const [isLocating, setIsLocating] = useState(false);
  const [newTimerLabel, setNewTimerLabel] = useState('');
  const [newTimerMin, setNewTimerMin] = useState('15');
  const [newTimerSec, setNewTimerSec] = useState('0');

  const handleEnableLocation = async (): Promise<void> => {
    setIsLocating(true);
    try {
      const result = await requestCurrentLocation();
      onSaveClockSettings({
        locationEnabled: true,
        locationLabel: result.locationLabel,
        latitude: result.latitude,
        longitude: result.longitude,
      });
      onToast(`Location updated: ${result.locationLabel}`, 'success');
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to enable current location.';
      onToast(message, 'error');
    } finally {
      setIsLocating(false);
    }
  };

  const handleDisableLocation = (): void => {
    onSaveClockSettings(getDefaultClockSettings());
    onToast('Using device local time.', 'info');
  };

  const handleAddCustomTimer = (): void => {
    const mins = Math.max(0, Number.parseInt(newTimerMin, 10) || 0);
    const secs = Math.min(59, Math.max(0, Number.parseInt(newTimerSec, 10) || 0));
    if (!newTimerLabel.trim() || (mins === 0 && secs === 0)) {
      onToast('Enter a timer label and duration greater than 0s.', 'error');
      return;
    }
    const created: CustomTimerPreset = {
      id: `ct-${Date.now()}`,
      label: newTimerLabel.trim(),
      minutes: mins,
      seconds: secs,
    };
    onSaveTimers([...customTimers, created]);
    setNewTimerLabel('');
    setNewTimerMin('15');
    setNewTimerSec('0');
    onToast(`Timer "${created.label}" added.`, 'success');
  };

  return (
    <BottomSheet
      open={open}
      title="Clock & Timer"
      subtitle={`${clockSettings.locationLabel} • ${clockSnapshot.dateText}`}
      onClose={onClose}
      className="max-h-[86dvh] overflow-y-auto"
    >
      <div className="space-y-4">
        {/* Live Device Clock Card + Current Location Permission Toggle */}
        <div className="rounded-2xl bg-[var(--brand-primary)] p-4 text-center text-white">
          <p className="inline-flex items-center gap-1.5 text-xs text-white/85">
            <MapPin className="h-3.5 w-3.5" />
            <span>{clockSettings.locationLabel}</span>
          </p>
          <p className="mt-1 text-3xl font-bold tracking-wider tabular-nums">
            {clockSnapshot.timeText}
          </p>
          <p className="mt-0.5 text-[11px] text-white/75">{clockSnapshot.dateText}</p>

          <div className="mt-3 flex items-center justify-center gap-2">
            <button
              type="button"
              disabled={isLocating}
              onClick={() => void handleEnableLocation()}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-white/18 px-3.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-white/25 disabled:opacity-60"
            >
              <LocateFixed className="h-3.5 w-3.5" />
              <span>
                {isLocating
                  ? 'Detecting...'
                  : clockSettings.locationEnabled
                    ? 'Update Location'
                    : 'Use Current Location'}
              </span>
            </button>

            {clockSettings.locationEnabled ? (
              <button
                type="button"
                onClick={handleDisableLocation}
                className="min-h-[34px] rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-medium text-white/85 transition hover:bg-white/20"
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>

        {/* Custom Countdown Timer */}
        <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <ClockIcon className="h-4 w-4 text-[var(--brand-text)]" />
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">Custom Timer</p>
                <p className="text-[10px] text-[var(--text-secondary)]">{activeTimerLabel}</p>
              </div>
            </div>
            <span className="text-xl font-bold text-[var(--brand-text)] tabular-nums">
              {formatTimerClock(activeTimerSeconds)}
            </span>
          </div>

          <div className="flex gap-2">
            <Button fullWidth onClick={onToggleTimer} className="min-h-[40px] text-xs">
              {isTimerRunning ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Start</span>
                </>
              )}
            </Button>
            <Button
              variant="secondary"
              aria-label="Reset custom timer"
              onClick={onResetTimer}
              className="min-h-[40px] px-3.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          </div>

          {customTimers.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {customTimers.map((t) => (
                <span
                  key={t.id}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium"
                >
                  <button
                    type="button"
                    onClick={() => onSelectTimerPreset(t)}
                    className="text-[var(--text-primary)] tabular-nums"
                  >
                    {t.label} ({t.minutes}m{t.seconds > 0 ? ` ${t.seconds}s` : ''})
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${t.label}`}
                    onClick={() => onSaveTimers(customTimers.filter((x) => x.id !== t.id))}
                    className="ml-0.5 text-red-400 hover:text-red-500"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          ) : null}

          <div className="grid grid-cols-[1fr_54px_54px_auto] gap-1.5 pt-1">
            <input
              type="text"
              value={newTimerLabel}
              onChange={(e) => setNewTimerLabel(e.target.value)}
              placeholder="New timer label"
              className="min-h-[38px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)] outline-none"
            />
            <input
              type="number"
              min={0}
              value={newTimerMin}
              onChange={(e) => setNewTimerMin(e.target.value)}
              aria-label="Minutes"
              placeholder="m"
              className="min-h-[38px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 text-center text-xs text-[var(--text-primary)] tabular-nums outline-none"
            />
            <input
              type="number"
              min={0}
              max={59}
              value={newTimerSec}
              onChange={(e) => setNewTimerSec(e.target.value)}
              aria-label="Seconds"
              placeholder="s"
              className="min-h-[38px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 text-center text-xs text-[var(--text-primary)] tabular-nums outline-none"
            />
            <button
              type="button"
              aria-label="Add custom timer"
              onClick={handleAddCustomTimer}
              className="flex h-[38px] w-[38px] items-center justify-center rounded-xl bg-[var(--brand-primary)] text-white"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
