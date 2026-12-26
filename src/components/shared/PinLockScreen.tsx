import { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, Fingerprint, Lock } from 'lucide-react';

import { authenticateWithBiometric, isBiometricAvailable } from '@/lib/biometric';
import { hashPin } from '@/lib/security';
import { cn } from '@/lib/cn';

interface PinLockScreenProps {
  expectedHash: string;
  biometricEnabled: boolean;
  onUnlock: () => void;
}

const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'] as const;

export function PinLockScreen({
  expectedHash,
  biometricEnabled,
  onUnlock,
}: PinLockScreenProps) {
  const [pin, setPin] = useState('');
  const [errorText, setErrorText] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  const [canUseBiometric, setCanUseBiometric] = useState(false);
  const autoPromptedRef = useRef(false);

  const handleBiometricUnlock = useCallback(async () => {
    setErrorText('');
    try {
      const ok = await authenticateWithBiometric('Unlock LifeOS');
      if (ok) {
        onUnlock();
      }
    } catch {
      setErrorText('Fingerprint not recognized. Enter PIN instead.');
    }
  }, [onUnlock]);

  useEffect(() => {
    if (!biometricEnabled) {
      setCanUseBiometric(false);
      return;
    }
    let cancelled = false;
    void isBiometricAvailable().then((available) => {
      if (cancelled) return;
      setCanUseBiometric(available);
      if (available && !autoPromptedRef.current) {
        autoPromptedRef.current = true;
        void handleBiometricUnlock();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [biometricEnabled, handleBiometricUnlock]);

  const verifyPin = async (candidate: string): Promise<void> => {
    setIsChecking(true);
    try {
      const digest = await hashPin(candidate);
      if (digest === expectedHash) {
        setPin('');
        setErrorText('');
        onUnlock();
      } else {
        setErrorText('Incorrect PIN. Try again.');
        setPin('');
      }
    } finally {
      setIsChecking(false);
    }
  };

  const handleDigit = (digit: string): void => {
    if (isChecking || pin.length >= 6) return;
    setErrorText('');
    const next = `${pin}${digit}`;
    setPin(next);
    if (next.length >= 4) {
      void hashPin(next).then((digest) => {
        if (digest === expectedHash) {
          setPin('');
          setErrorText('');
          onUnlock();
        } else if (next.length === 6) {
          setErrorText('Incorrect PIN. Try again.');
          setPin('');
        }
      });
    }
  };

  const handleBackspace = (): void => {
    if (isChecking) return;
    setErrorText('');
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="LifeOS App Lock"
      className="fixed inset-0 z-[70] mx-auto flex max-w-md flex-col items-center justify-center bg-[var(--bg-canvas)] px-6 text-center"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--brand-primary)] text-white shadow-md">
        <Lock className="h-6 w-6" />
      </div>

      <h1 className="mt-4 text-lg font-bold text-[var(--text-primary)]">LifeOS Locked</h1>
      <p className="mt-1 text-xs text-[var(--text-secondary)]">
        {canUseBiometric
          ? 'Use your fingerprint or enter your 4–6 digit PIN'
          : 'Enter your 4–6 digit PIN to continue'}
      </p>

      {/* PIN Dots */}
      <div className="mt-5 flex items-center gap-2.5">
        {Array.from({ length: 6 }).map((_, idx) => (
          <span
            key={idx}
            className={cn(
              'h-3 w-3 rounded-full border transition',
              idx < pin.length
                ? 'scale-110 border-[var(--brand-primary)] bg-[var(--brand-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]',
            )}
          />
        ))}
      </div>

      <p className="mt-2 min-h-[16px] text-xs font-medium text-red-500">{errorText}</p>

      {/* Numeric Keypad */}
      <div className="mt-4 grid w-full max-w-[264px] grid-cols-3 gap-3">
        {KEYPAD.map((key, idx) => {
          if (key === '') {
            return <div key={`empty-${idx}`} />;
          }
          if (key === 'back') {
            return (
              <button
                key="back"
                type="button"
                aria-label="Backspace"
                onClick={handleBackspace}
                className="flex h-14 items-center justify-center rounded-2xl bg-[var(--bg-surface-muted)] text-[var(--text-primary)] transition active:scale-95"
              >
                <Delete className="h-5 w-5" />
              </button>
            );
          }
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleDigit(key)}
              className="flex h-14 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-lg font-semibold text-[var(--text-primary)] shadow-xs transition active:scale-95"
            >
              {key}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {pin.length >= 4 && pin.length < 6 ? (
          <button
            type="button"
            onClick={() => void verifyPin(pin)}
            className="rounded-full bg-[var(--brand-primary)] px-6 py-2 text-xs font-semibold text-white"
          >
            Unlock
          </button>
        ) : null}

        {canUseBiometric ? (
          <button
            type="button"
            onClick={() => void handleBiometricUnlock()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--brand-text)] shadow-xs transition active:scale-95"
          >
            <Fingerprint className="h-4 w-4" />
            <span>Unlock with Fingerprint</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
