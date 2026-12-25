export interface DailyLogbook {
  id: string;
  logDate: string;
  activities: string;
  lessonsLearned: string;
  obstacles: string;
  moodScore: number;
  energyScore: number;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertDailyLogbookInput {
  logDate: string;
  activities: string;
  lessonsLearned: string;
  obstacles: string;
  moodScore: number;
  energyScore: number;
}
