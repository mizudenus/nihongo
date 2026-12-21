export const MAX_MASTERY = 5;
export const DAY_MS = 24 * 60 * 60 * 1000;

export const MASTERY_LABELS = ['New', 'Sprout', 'Familiar', 'Adept', 'Skilled', 'Mastered'] as const;

export function masteryLabel(mastery: number): string {
  return MASTERY_LABELS[Math.max(0, Math.min(MAX_MASTERY, mastery))];
}

export function intervalForMastery(mastery: number): number {
  const intervals = [0, 0.5, 1, 3, 7, 14, 30];
  return intervals[Math.max(0, Math.min(intervals.length - 1, mastery))];
}

export const DAILY_GOALS = [
  { xp: 40, minutes: 5, label: 'Quick sip', blurb: '5 minutes a day' },
  { xp: 80, minutes: 10, label: 'Steady pace', blurb: '10 minutes a day' },
  { xp: 120, minutes: 15, label: 'Deep dive', blurb: '15 minutes a day' },
] as const;

export const XP_PER_CORRECT = 10;
export const XP_PER_RETRY = 5;
export const XP_LESSON_BONUS = 20;
export const XP_SESSION_BONUS = 10;

export const HEARTS_PER_SESSION = 3;
