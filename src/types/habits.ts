export interface Habit {
  id: string;
  name: string;
  color: string;
  targetDaysPerWeek: number;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertHabitInput {
  id?: string | null;
  name: string;
  color: string;
  targetDaysPerWeek: number;
  isArchived?: boolean;
}

export interface HabitLog {
  id: string;
  habitId: string;
  logDate: string;
  createdAt: string;
}

export interface AppSettingEntry {
  key: string;
  value: string;
}
