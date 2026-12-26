/**
 * Plays a gentle two-note chime via Web Audio API (100% offline, 0 KB assets).
 */
export function playAlertTone(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playNote = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    };

    playNote(587.33, now, 0.18); // D5
    playNote(880.0, now + 0.14, 0.28); // A5
    window.setTimeout(() => {
      void ctx.close();
    }, 650);
  } catch {
    // Ignore locked audio context restrictions
  }
}

export async function requestLocalNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return 'default';
  }
}

export function triggerLocalReminder(
  title: string,
  body: string,
  options: { sound?: boolean; onFallbackToast?: (msg: string) => void } = {},
): void {
  if (options.sound !== false) {
    playAlertTone();
  }
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate([40, 50, 40]);
  }
  if (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    try {
      new Notification(title, { body });
    } catch {
      // Ignore WebView Notification constructor errors on older Android WebViews
    }
  }
  options.onFallbackToast?.(`${title}: ${body}`);
}
