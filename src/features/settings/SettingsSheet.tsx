import { ShieldCheck, DatabaseBackup, Sun, Moon } from 'lucide-react';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { isTauriRuntime, runDailyAutoBackup } from '@/lib/tauri';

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
  const handleAutoBackup = async () => {
    if (!isTauriRuntime()) {
      onToast('Auto-backup is available in the Tauri desktop/mobile build.', 'info');
      return;
    }
    try {
      const info = await runDailyAutoBackup();
      onToast(`Backup saved: ${info.fileName}`, 'success');
    } catch {
      onToast('Failed to create local auto-backup.', 'error');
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
          <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-800">
            Browser preview mode (local mock data)
          </span>
        ) : null}

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3.5 text-xs font-medium text-[var(--text-primary)]"
        >
          <span>Appearance ({theme === 'dark' ? 'Dark — Lamp ON' : 'Light — Lamp OFF'})</span>
          {theme === 'dark' ? <Moon className="h-4 w-4 text-amber-400" /> : <Sun className="h-4 w-4 text-amber-600" />}
        </button>

        <div className="flex items-start gap-2.5 rounded-xl bg-[var(--bg-surface-muted)] p-3 text-xs text-[var(--text-secondary)]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary)]" />
          <p>
            Daily backups use <span className="font-semibold">VACUUM INTO</span> with 7-day rotation. Exported .zip archives are plaintext—store them safely.
          </p>
        </div>

        <Button fullWidth onClick={() => void handleAutoBackup()}>
          <DatabaseBackup className="h-4 w-4" />
          <span>Run Auto-Backup Now</span>
        </Button>
      </div>
    </BottomSheet>
  );
}
