import { ALL_ITEMS, ITEM_BY_ID, KANA, LESSONS, LESSON_BY_ID, LESSON_INDEX } from '../data';
import { JLPT_LESSONS, JLPT_LESSON_INDEX, isJlptLessonId } from '../data/jlpt';
import { TRACKED_ITEM_BY_ID, type TrackedItem } from '../data/tracked';
import type { Item, ItemType, KanaItem, Lesson } from '../data/types';
import type { AppState, ItemProgress } from '../store/state';

export type LessonStatus = 'completed' | 'current' | 'locked' | 'unlocked';

export function isLessonUnlocked(state: AppState, lessonId: string): boolean {
  // JLPT level lessons are all open: the N5 → N1 order is a recommendation, never a hard block.
  if (isJlptLessonId(lessonId)) return true;
  const index = LESSON_INDEX[lessonId];
  if (index === undefined) return false;
  if (index === 0) return true;
  const previous = LESSONS[index - 1];
  return state.lessons[previous.id]?.completed === true;
}

export function progressFor(state: AppState, itemId: string): ItemProgress | undefined {
  return state.items[itemId];
}

export function lessonStatus(state: AppState, lesson: Lesson): LessonStatus {
  if (state.lessons[lesson.id]?.completed) return 'completed';
  if (isLessonUnlocked(state, lesson.id)) return 'unlocked';
  return 'locked';
}

export function currentLesson(state: AppState): Lesson | null {
  for (const lesson of LESSONS) {
    if (state.lessons[lesson.id]?.completed) continue;
    return isLessonUnlocked(state, lesson.id) ? lesson : null;
  }
  return null;
}

export interface NextLessonRef {
  id: string;
  title: string;
}

/**
 * The next recommended lesson after the one just finished: the next Foundations
 * lesson in path order, or the next JLPT lesson within the same level.
 */
export function nextLessonAfter(lessonId: string): NextLessonRef | null {
  const index = LESSON_INDEX[lessonId];
  if (index !== undefined) {
    const next = LESSONS[index + 1];
    return next ? { id: next.id, title: next.title } : null;
  }
  const jlptIndex = JLPT_LESSON_INDEX[lessonId];
  if (jlptIndex === undefined) return null;
  const current = JLPT_LESSONS[jlptIndex];
  const next = JLPT_LESSONS[jlptIndex + 1];
  if (!next || next.level !== current.level) return null;
  return { id: next.id, title: next.title };
}

export function unlockedLessonItems(state: AppState): Item[] {
  const items: Item[] = [];
  for (const lesson of LESSONS) {
    if (!isLessonUnlocked(state, lesson.id)) break;
    for (const id of lesson.itemIds) {
      const item = ITEM_BY_ID[id];
      if (item) items.push(item);
    }
  }
  return items;
}

export function unlockedKana(state: AppState): KanaItem[] {
  const pool = unlockedLessonItems(state).filter((item): item is KanaItem => item.type === 'hiragana' || item.type === 'katakana');
  return pool.length > 0 ? pool : KANA.filter((item) => item.type === 'hiragana').slice(0, 10);
}

export function seenItems(state: AppState): { item: TrackedItem; progress: ItemProgress }[] {
  const entries: { item: TrackedItem; progress: ItemProgress }[] = [];
  for (const [id, progress] of Object.entries(state.items)) {
    if (progress.seen <= 0) continue;
    const item = TRACKED_ITEM_BY_ID[id];
    if (item) entries.push({ item, progress });
  }
  return entries;
}

export function dueItems(state: AppState, now: number): { item: TrackedItem; progress: ItemProgress }[] {
  return seenItems(state)
    .filter(({ progress }) => progress.dueAt <= now)
    .sort((a, b) => a.progress.dueAt - b.progress.dueAt || a.progress.lastSeenAt - b.progress.lastSeenAt);
}

export function weakItems(state: AppState, now: number): { item: TrackedItem; progress: ItemProgress }[] {
  const rank = (p: ItemProgress) => {
    const dueBoost = p.dueAt <= now ? 0 : 1;
    return [dueBoost, p.mastery, -p.wrong, p.lastSeenAt] as const;
  };
  return seenItems(state).sort((a, b) => {
    const ra = rank(a.progress);
    const rb = rank(b.progress);
    return ra[0] - rb[0] || ra[1] - rb[1] || ra[2] - rb[2] || ra[3] - rb[3];
  });
}

export function mistakeItems(state: AppState): { item: TrackedItem; progress: ItemProgress }[] {
  return seenItems(state)
    .filter(({ progress }) => progress.wrong > 0 && progress.mastery < 5)
    .sort((a, b) => (b.progress.lastWrongAt ?? 0) - (a.progress.lastWrongAt ?? 0) || a.progress.mastery - b.progress.mastery);
}

export interface CategoryStat {
  type: ItemType;
  label: string;
  total: number;
  seen: number;
  strong: number;
  mastered: number;
}

const CATEGORY_LABELS: Record<ItemType, string> = {
  hiragana: 'Hiragana',
  katakana: 'Katakana',
  vocab: 'Vocabulary',
  grammar: 'Grammar',
  reading: 'Reading',
};

export function categoryStats(state: AppState): CategoryStat[] {
  const types: ItemType[] = ['hiragana', 'katakana', 'vocab', 'grammar', 'reading'];
  return types.map((type) => {
    const items = ALL_ITEMS.filter((item) => item.type === type);
    let seen = 0;
    let strong = 0;
    let mastered = 0;
    for (const item of items) {
      const progress = state.items[item.id];
      if (!progress || progress.seen <= 0) continue;
      seen += 1;
      if (progress.mastery >= 3) strong += 1;
      if (progress.mastery >= 5) mastered += 1;
    }
    return { type, label: CATEGORY_LABELS[type], total: items.length, seen, strong, mastered };
  });
}

export interface MasterySummary {
  total: number;
  started: number;
  fresh: number;
  learning: number;
  strong: number;
  mastered: number;
}

export function masterySummary(state: AppState): MasterySummary {
  const summary: MasterySummary = { total: ALL_ITEMS.length, started: 0, fresh: 0, learning: 0, strong: 0, mastered: 0 };
  for (const item of ALL_ITEMS) {
    const progress = state.items[item.id];
    if (!progress || progress.seen <= 0) {
      summary.fresh += 1;
      continue;
    }
    summary.started += 1;
    if (progress.mastery >= 5) summary.mastered += 1;
    else if (progress.mastery >= 3) summary.strong += 1;
    else summary.learning += 1;
  }
  return summary;
}

export function lessonsCompleted(state: AppState): number {
  return LESSONS.filter((lesson) => state.lessons[lesson.id]?.completed).length;
}

export function itemDisplay(item: TrackedItem): { main: string; sub?: string; meaning: string } {
  switch (item.type) {
    case 'hiragana':
    case 'katakana':
      return { main: item.kana, sub: item.romaji, meaning: `${item.type === 'hiragana' ? 'Hiragana' : 'Katakana'} · ${item.romaji}` };
    case 'kanji':
      return { main: item.kanji, sub: item.kana, meaning: item.meaning };
    case 'vocab':
      return { main: item.word, sub: item.word !== item.kana ? item.kana : undefined, meaning: item.meaning };
    case 'grammar':
      return { main: item.pattern, sub: item.title, meaning: item.meaning };
    case 'reading': {
      const label = 'level' in item ? `${item.level} · ${item.kindLabel}` : 'Reading passage';
      return { main: item.title, sub: label, meaning: `${item.questions.length} questions` };
    }
  }
}

export function getLesson(id: string): Lesson | undefined {
  return LESSON_BY_ID[id];
}
