import {
  SETTING_KEYS,
  persistSetting,
  readSettingSync,
} from '@/lib/settingsStore';

export interface ClockSettings {
  /** Whether the user explicitly enabled current device location lookup */
  locationEnabled: boolean;
  /** Friendly label displayed with the live clock */
  locationLabel: string;
  /** Optional cached coordinates from last permitted geolocation read */
  latitude?: number;
  longitude?: number;
}

export interface CustomTimerPreset {
  id: string;
  label: string;
  minutes: number;
  seconds: number;
}

export interface ClockSnapshot {
  timeText: string;
  hour: number;
  dateText: string;
  timezone: string;
}

export interface LocationLookupResult {
  locationLabel: string;
  latitude: number;
  longitude: number;
}

export const CLOCK_STORAGE_KEY = 'lifeos_clock_v2';
export const CUSTOM_TIMERS_STORAGE_KEY = 'lifeos_custom_timers_v1';

export const DEFAULT_CUSTOM_TIMERS: CustomTimerPreset[] = [];

export function getDeviceTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz && tz.trim() ? tz : 'UTC';
  } catch {
    return 'UTC';
  }
}

export function getDefaultClockSettings(): ClockSettings {
  return {
    locationEnabled: false,
    locationLabel: 'Device local time',
  };
}

export function loadClockSettings(): ClockSettings {
  if (typeof window === 'undefined') return getDefaultClockSettings();
  const raw =
    readSettingSync(SETTING_KEYS.clockSettings) ??
    window.localStorage.getItem(CLOCK_STORAGE_KEY);
  if (!raw) return getDefaultClockSettings();
  try {
    const parsed = JSON.parse(raw) as Partial<ClockSettings>;
    return {
      locationEnabled: Boolean(parsed.locationEnabled),
      locationLabel:
        typeof parsed.locationLabel === 'string' && parsed.locationLabel.trim()
          ? parsed.locationLabel.trim()
          : 'Device local time',
      latitude: typeof parsed.latitude === 'number' ? parsed.latitude : undefined,
      longitude: typeof parsed.longitude === 'number' ? parsed.longitude : undefined,
    };
  } catch {
    return getDefaultClockSettings();
  }
}

export function saveClockSettings(settings: ClockSettings): void {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(settings);
  window.localStorage.setItem(CLOCK_STORAGE_KEY, serialized);
  void persistSetting(SETTING_KEYS.clockSettings, serialized);
}

export function loadCustomTimers(): CustomTimerPreset[] {
  if (typeof window === 'undefined') return DEFAULT_CUSTOM_TIMERS;
  const raw =
    readSettingSync(SETTING_KEYS.customTimers) ??
    window.localStorage.getItem(CUSTOM_TIMERS_STORAGE_KEY);
  if (!raw) return DEFAULT_CUSTOM_TIMERS;
  try {
    const parsed = JSON.parse(raw) as CustomTimerPreset[];
    return Array.isArray(parsed) ? parsed : DEFAULT_CUSTOM_TIMERS;
  } catch {
    return DEFAULT_CUSTOM_TIMERS;
  }
}

export function saveCustomTimers(timers: CustomTimerPreset[]): void {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(timers);
  window.localStorage.setItem(CUSTOM_TIMERS_STORAGE_KEY, serialized);
  void persistSetting(SETTING_KEYS.customTimers, serialized);
}

/**
 * Returns localized clock string ("HH:MM:SS"), hour (0..=23), short date, and resolved timezone.
 * Automatically tracks the device's OS timezone (100% offline, no permission needed).
 */
export function getLocalClockSnapshot(
  now: Date = new Date(),
  overrideTimezone?: string,
): ClockSnapshot {
  const timezone = overrideTimezone?.trim() || getDeviceTimezone();

  const timeText = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);

  const hourStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    hour12: false,
  }).format(now);

  const dateText = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(now);

  const parsedHour = Number.parseInt(hourStr, 10);
  const hour = Number.isFinite(parsedHour) ? parsedHour % 24 : now.getHours();
  return { timeText, hour, dateText, timezone };
}

export function formatCoordinatesLabel(latitude: number, longitude: number): string {
  return `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`;
}

/**
 * Requests user permission via Geolocation API to detect current location.
 * When online, resolves a friendly city/area name with a short timeout; when offline,
 * falls back cleanly to coordinates while keeping device local time active.
 */
export async function requestCurrentLocation(): Promise<LocationLookupResult> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    throw new Error('Location access is not supported on this device.');
  }

  const position = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 300000,
    });
  }).catch((error: GeolocationPositionError) => {
    if (error.code === 1) {
      throw new Error('Location permission denied. Using device local time.');
    }
    if (error.code === 3) {
      throw new Error('Location request timed out. Please try again.');
    }
    throw new Error('Unable to detect current location right now.');
  });

  const { latitude, longitude } = position.coords;
  const fallbackLabel = formatCoordinatesLabel(latitude, longitude);

  if (!navigator.onLine) {
    return { locationLabel: fallbackLabel, latitude, longitude };
  }

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 3500);
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&localityLanguage=en`;
    const response = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timeoutId);

    if (!response.ok) {
      return { locationLabel: fallbackLabel, latitude, longitude };
    }

    const data = (await response.json()) as {
      city?: string;
      locality?: string;
      principalSubdivision?: string;
      countryCode?: string;
    };

    const place =
      data.city?.trim() || data.locality?.trim() || data.principalSubdivision?.trim() || '';
    if (place) {
      const label = data.countryCode ? `${place}, ${data.countryCode}` : place;
      return { locationLabel: label, latitude, longitude };
    }
    return { locationLabel: fallbackLabel, latitude, longitude };
  } catch {
    return { locationLabel: fallbackLabel, latitude, longitude };
  }
}

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.trunc(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
