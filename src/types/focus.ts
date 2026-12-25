export type FocusMode = 'pomodoro' | 'stopwatch' | 'manual';

export interface FocusTopic {
  id: string;
  name: string;
  dailyTargetMinutes: number;
  color: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertFocusTopicInput {
  id?: string;
  name: string;
  dailyTargetMinutes: number;
  color?: string;
  isActive?: boolean;
}

export interface SaveFocusSessionInput {
  topicId: string;
  mode: FocusMode;
  durationMinutes: number;
  startedAt: string;
  endedAt: string;
  sessionDate?: string;
  focusNote?: string | null;
}

export interface FocusStats {
  todayMinutes: number;
  dailyTargetMinutes: number;
  weekMinutes: number;
  sessionCountToday: number;
}
