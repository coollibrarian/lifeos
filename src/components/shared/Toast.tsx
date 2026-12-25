import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

import { cn } from '@/lib/cn';

export type ToastTone = 'info' | 'success' | 'error';

export interface ToastMessage {
  id: number;
  tone: ToastTone;
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
}

const TONE_CLASSES: Record<ToastTone, string> = {
  info: 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  error: 'border-red-200 bg-red-50 text-red-900',
};

export function Toast({ toast }: ToastProps) {
  if (!toast) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex justify-center px-4"
      aria-live="polite"
    >
      <div
        className={cn(
          'flex max-w-sm items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-medium shadow-md',
          TONE_CLASSES[toast.tone],
        )}
      >
        {toast.tone === 'success' ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--color-success)]" />
        ) : toast.tone === 'error' ? (
          <AlertCircle className="h-4 w-4 shrink-0 text-[var(--color-danger)]" />
        ) : (
          <Info className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" />
        )}
        <span>{toast.text}</span>
      </div>
    </div>
  );
}
