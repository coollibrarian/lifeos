import { useState } from 'react';
import { ShieldCheck, DatabaseBackup, Sun, Moon, Download, Upload } from 'lucide-react';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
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
  onToggleTheme: () => void;
  onClose: () => void;
  onToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

export function SettingsSheet({
  open,
  theme,
  isUsingMockData,
  onToggleTheme,
  onClose,
  onToast,
}: SettingsSheetProps) {
  const defaultFileName = `life_os_backup_${new Date().toISOString().slice(0, 10)}.zip`;
  const [backupPath, setBackupPath] = useState(defaultFileName);
  const [isBusy, setIsBusy] = useState(false);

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
      subtitle="Data stays offline-first on your device"
      onClose={onClose}
    >
      <div className="space-y-3">
        {isUsingMockData ? (
          <span className="inline-flex rounded-full bg-amber-500/20 px-2.5 py-1 text-[10px] font-semibold text-amber-400">
            Browser preview mode (local mock data)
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

        <div className="flex items-start gap-2.5 rounded-xl bg-[var(--bg-surface-muted)] p-3 text-xs text-[var(--text-secondary)]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-text)]" />
          <p>
            Daily backups use <span className="font-semibold text-[var(--text-primary)]">VACUUM INTO</span> with 7-day rotation. Exported .zip archives are plaintext—store them safely.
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
