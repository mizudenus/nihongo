import type { DayRecord } from '../store/state';

export function dateKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function shiftDateKey(key: string, delta: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y, m - 1, d + delta, 12).getTime());
}

export function isDayMet(entry: DayRecord | undefined): boolean {
  return !!entry && entry.xp >= entry.goal;
}

export function computeStreak(daily: Record<string, DayRecord>, now: number): number {
  const today = dateKey(now);
  let cursor = today;
  let count = 0;
  if (!isDayMet(daily[today])) {
    cursor = shiftDateKey(today, -1);
  }
  while (isDayMet(daily[cursor])) {
    count += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return count;
}

export interface WeekDay {
  key: string;
  label: string;
  dayNumber: number;
  xp: number;
  goal: number;
  met: boolean;
  isToday: boolean;
}

export function weekDays(daily: Record<string, DayRecord>, now: number, defaultGoal: number, length = 7): WeekDay[] {
  const todayKey = dateKey(now);
  const days: WeekDay[] = [];
  for (let offset = length - 1; offset >= 0; offset -= 1) {
    const key = shiftDateKey(todayKey, -offset);
    const [y, m, d] = key.split('-').map(Number);
    const date = new Date(y, m - 1, d, 12);
    const entry = daily[key];
    const goal = entry?.goal ?? defaultGoal;
    const xp = entry?.xp ?? 0;
    days.push({
      key,
      label: date.toLocaleDateString('en-US', { weekday: 'narrow' }),
      dayNumber: d,
      xp,
      goal,
      met: xp >= goal,
      isToday: key === todayKey,
    });
  }
  return days;
}

export function formatDueIn(dueAt: number, now: number): string {
  const diff = dueAt - now;
  if (diff <= 0) return 'Ready now';
  const minutes = Math.round(diff / 60000);
  if (minutes < 60) return `in ${Math.max(1, minutes)} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `in ${hours} hr`;
  const days = Math.round(hours / 24);
  return `in ${days} day${days === 1 ? '' : 's'}`;
}
