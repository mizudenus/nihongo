export interface LevelInfo {
  level: number;
  title: string;
  xpIntoLevel: number;
  xpForNext: number;
  progress: number;
}

const TITLES: { min: number; title: string }[] = [
  { min: 1, title: 'Curious Beginner' },
  { min: 2, title: 'Kana Wanderer' },
  { min: 3, title: 'Word Collector' },
  { min: 4, title: 'Sentence Sprout' },
  { min: 5, title: 'Grammar Gardener' },
  { min: 6, title: 'Story Explorer' },
  { min: 7, title: 'Conversation Captain' },
  { min: 8, title: 'Fluent Fox' },
  { min: 10, title: 'Traveling Scholar' },
  { min: 13, title: 'Nihongo Master' },
];

export function xpForLevel(level: number): number {
  return 100 + (level - 1) * 40;
}

export function levelTitle(level: number): string {
  let title = TITLES[0].title;
  for (const entry of TITLES) {
    if (level >= entry.min) title = entry.title;
  }
  return title;
}

export function levelInfo(xp: number): LevelInfo {
  let level = 1;
  let remaining = Math.max(0, Math.floor(xp));
  while (remaining >= xpForLevel(level)) {
    remaining -= xpForLevel(level);
    level += 1;
  }
  const xpForNext = xpForLevel(level);
  return {
    level,
    title: levelTitle(level),
    xpIntoLevel: remaining,
    xpForNext,
    progress: Math.min(1, remaining / xpForNext),
  };
}
