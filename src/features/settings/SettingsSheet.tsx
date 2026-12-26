import { useEffect, useState } from 'react';
import {
  Bell,
  DatabaseBackup,
  Download,
  Fingerprint,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  Upload,
} from 'lucide-react';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { isBiometricAvailable } from '@/lib/biometric';
import { hashPin, isValidPin } from '@/lib/security';
import {
  requestLocalNotificationPermission,
  triggerLocalReminder,
} from '@/lib/reminders';
import type { ReminderSettings } from '@/lib/settingsStore';
import {
  exportBackupZip,
  importBackupZip,
  isTauriRuntime,
  runDailyAutoBackup,
} from '@/lib/tauri';

interface SettingsSheetProps {
  open: boolean;
  theme: 'light' | 'dark';
  isUsingMockData: boolean;
  hasPinLock: boolean;
  biometricEnabled: boolean;
  reminderSettings: ReminderSettings;
  onToggleTheme: () => void;
  onSavePinHash: (hash: string | null) => void;
  onToggleBiometric: (enabled: boolean) => void;
  onLockNow: () => void;
  onSaveReminders: (next: ReminderSettings) => void;
  onClose: () => void;
  onToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

export function SettingsSheet({
  open,
  theme,
  isUsingMockData,
  hasPinLock,
  biometricEnabled,
  reminderSettings,
  onToggleTheme,
  onSavePinHash,
  onToggleBiometric,
  onLockNow,
  onSaveReminders,
  onClose,
  onToast,
}: SettingsSheetProps) {
  const defaultFileName = `life_os_backup_${new Date().toISOString().slice(0, 10)}.zip`;
  const [backupPath, setBackupPath] = useState(defaultFileName);
  const [isBusy, setIsBusy] = useState(false);

  // PIN & Biometric state
  const [pinDraft, setPinDraft] = useState('');
  const [pinConfirmDraft, setPinConfirmDraft] = useState('');
  const [hasBiometricHardware, setHasBiometricHardware] = useState(false);

  useEffect(() => {
    if (!open) return;
    void isBiometricAvailable().then(setHasBiometricHardware);
  }, [open]);

  const handleSavePin = async (): Promise<void> => {
    if (!isValidPin(pinDraft)) {
      onToast('PIN must be 4 to 6 digits.', 'error');
      return;
    }
    if (pinDraft !== pinConfirmDraft) {
      onToast('PIN confirmation does not match.', 'error');
      return;
    }
    const digest = await hashPin(pinDraft);
    onSavePinHash(digest);
    setPinDraft('');
    setPinConfirmDraft('');
    onToast(hasPinLock ? 'App PIN updated.' : 'App PIN lock enabled.', 'success');
  };

  const handleRemovePin = (): void => {
    onSavePinHash(null);
    setPinDraft('');
    setPinConfirmDraft('');
    onToast('App PIN lock removed.', 'info');
  };

  const handleToggleLogbookReminder = async (): Promise<void> => {
    const nextEnabled = !reminderSettings.logbookEnabled;
    if (nextEnabled) {
      await requestLocalNotificationPermission();
    }
    onSaveReminders({ ...reminderSettings, logbookEnabled: nextEnabled });
    onToast(
      nextEnabled
        ? `Logbook reminder set for ${reminderSettings.logbookTime}.`
        : 'Daily logbook reminder disabled.',
      'info',
    );
  };

  const handleTestReminder = async (): Promise<void> => {
    await requestLocalNotificationPermission();
    triggerLocalReminder('LifeOS Reminder', 'Offline local reminder & sound alert active.', {
      sound: reminderSettings.soundAlert,
      onFallbackToast: (msg) => onToast(msg, 'success'),
    });
  };

  const handleAutoBackup = async () => {
    if (!isTauriRuntime()) {
      onToast('Auto-backup is available in the Tauri desktop/mobile build.', 'info');
      return;
    }
    setIsBusy(true);
    try {
      const info = await runDailyAutoBackup();
      onToast(`Backup saved: ${info.fileName}`, 'success');
    } catch {
      onToast('Failed to create local auto-backup.', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleExportZip = async () => {
    if (!isTauriRuntime()) {
      onToast('ZIP export is available in the Tauri build.', 'info');
      return;
    }
    if (!backupPath.trim()) {
      onToast('Enter a valid destination path first.', 'error');
      return;
    }
    setIsBusy(true);
    try {
      const info = await exportBackupZip(backupPath.trim());
      onToast(`Exported: ${info.fileName}`, 'success');
    } catch {
      onToast('Failed to export ZIP backup.', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleImportZip = async () => {
    if (!isTauriRuntime()) {
      onToast('ZIP import is available in the Tauri build.', 'info');
      return;
    }
    if (!backupPath.trim()) {
      onToast('Enter the path to your backup ZIP file.', 'error');
      return;
    }
    setIsBusy(true);
    try {
      await importBackupZip(backupPath.trim());
      onToast('Backup staged for restore. Restart LifeOS to apply.', 'success');
    } catch {
      onToast('Failed to import ZIP backup.', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      title="Settings & Backup"
      subtitle="Data & preferences stay offline-first on your device"
      onClose={onClose}
      className="max-h-[86dvh] overflow-y-auto"
    >
      <div className="space-y-3.5">
        {isUsingMockData ? (
          <span className="inline-flex rounded-full bg-amber-500/20 px-2.5 py-1 text-[10px] font-semibold text-amber-400">
            Browser preview mode (local storage)
          </span>
        ) : null}

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3.5 text-xs font-medium text-[var(--text-primary)]"
        >
          <span>Appearance ({theme === 'dark' ? 'Dark — Lamp ON' : 'Light — Lamp OFF'})</span>
          {theme === 'dark' ? (
            <Moon className="h-4 w-4 text-amber-400" />
          ) : (
            <Sun className="h-4 w-4 text-amber-500" />
          )}
        </button>

        {/* App PIN & Fingerprint Lock */}
        <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <Lock className="h-3.5 w-3.5 text-[var(--brand-text)]" />
              App PIN &amp; Fingerprint Lock
            </span>
            <span className="text-[10px] font-semibold text-[var(--text-secondary)]">
              {hasPinLock ? 'Enabled' : 'Off'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinDraft}
              onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, ''))}
              placeholder={hasPinLock ? 'New PIN (4–6)' : 'Set PIN (4–6 digits)'}
              className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)] outline-none"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinConfirmDraft}
              onChange={(e) => setPinConfirmDraft(e.target.value.replace(/\D/g, ''))}
              placeholder="Confirm PIN"
              className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)] outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button
              variant="secondary"
              onClick={() => void handleSavePin()}
              className="min-h-[34px] flex-1 text-xs"
            >
              {hasPinLock ? 'Update PIN' : 'Enable PIN'}
            </Button>
            {hasPinLock ? (
              <>
                <Button
                  variant="secondary"
                  onClick={() => {
                    onClose();
                    onLockNow();
                  }}
                  className="min-h-[34px] px-3 text-xs"
                >
                  Lock Now
                </Button>
                <button
                  type="button"
                  onClick={handleRemovePin}
                  className="min-h-[34px] rounded-xl bg-red-500/15 px-3 text-xs font-semibold text-red-400"
                >
                  Remove
                </button>
              </>
            ) : null}
          </div>

          <button
            type="button"
            disabled={!hasPinLock}
            onClick={() => {
              if (!hasBiometricHardware && isTauriRuntime()) {
                onToast('Biometric hardware is not enrolled on this device.', 'error');
                return;
              }
              const next = !biometricEnabled;
              onToggleBiometric(next);
              onToast(
                next
                  ? 'Fingerprint unlock enabled (requires PIN fallback).'
                  : 'Fingerprint unlock disabled.',
                'info',
              );
            }}
            className="flex min-h-[38px] w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs disabled:opacity-50"
          >
            <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
              <Fingerprint className="h-3.5 w-3.5 text-[var(--brand-text)]" />
              <span>
                Unlock with Fingerprint
                {!hasPinLock ? ' (Set PIN first)' : !isTauriRuntime() ? ' (Android)' : ''}
              </span>
            </span>
            <span className="font-semibold text-[var(--brand-text)]">
              {biometricEnabled && hasPinLock ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {/* Local Reminders */}
        <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <Bell className="h-3.5 w-3.5 text-[var(--brand-text)]" />
              Local Reminders
            </span>
            <button
              type="button"
              onClick={() => void handleTestReminder()}
              className="text-[11px] font-semibold text-[var(--brand-text)]"
            >
              Test Alert
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => void handleToggleLogbookReminder()}
              className="flex-1 text-left text-[var(--text-primary)]"
            >
              Daily Logbook Reminder:{' '}
              <span className="font-semibold text-[var(--brand-text)]">
                {reminderSettings.logbookEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
            <input
              type="time"
              value={reminderSettings.logbookTime}
              onChange={(e) =>
                onSaveReminders({ ...reminderSettings, logbookTime: e.target.value })
              }
              aria-label="Logbook reminder time"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--text-primary)] tabular-nums outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              onClick={() =>
                onSaveReminders({
                  ...reminderSettings,
                  wishlistAlerts: !reminderSettings.wishlistAlerts,
                })
              }
              className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px] font-medium text-[var(--text-primary)]"
            >
              Wishlist Alerts: {reminderSettings.wishlistAlerts ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() =>
                onSaveReminders({
                  ...reminderSettings,
                  soundAlert: !reminderSettings.soundAlert,
                })
              }
              className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px] font-medium text-[var(--text-primary)]"
            >
              Sound Chime: {reminderSettings.soundAlert ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl bg-[var(--bg-surface-muted)] p-3 text-xs text-[var(--text-secondary)]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-text)]" />
          <p>
            Daily backups use <span className="font-semibold text-[var(--text-primary)]">VACUUM INTO</span> with 7-day rotation and now include your SQLite settings &amp; habits.
          </p>
        </div>

        <Button fullWidth disabled={isBusy} onClick={() => void handleAutoBackup()}>
          <DatabaseBackup className="h-4 w-4" />
          <span>Run Auto-Backup Now</span>
        </Button>

        {/* Export / Import ZIP controls */}
        <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
          <label className="block">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Archive Path (.zip)
            </span>
            <input
              type="text"
              value={backupPath}
              onChange={(e) => setBackupPath(e.target.value)}
              placeholder={defaultFileName}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)] outline-none"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              disabled={isBusy}
              onClick={() => void handleExportZip()}
              className="min-h-[38px] text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Export .zip
            </Button>
            <Button
              variant="secondary"
              disabled={isBusy}
              onClick={() => void handleImportZip()}
              className="min-h-[38px] text-xs"
            >
              <Upload className="h-3.5 w-3.5" />
              Import .zip
            </Button>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
