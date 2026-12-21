import { ITEM_BY_ID, LESSONS, LESSON_BY_ID, LESSON_INDEX, getItem, lessonUnit } from '../data';
import {
  JLPT_LEVEL_BY_ID,
  JLPT_LESSON_BY_ID,
  JLPT_PASSAGE_BY_ID,
  JLPT_SKILL_META,
  isJlptLessonId,
} from '../data/jlpt';
import type { JlptLesson, JlptPassage, JlptVocabItem } from '../data/jlpt/types';
import { TRACKED_ITEM_BY_ID, type TrackedItem } from '../data/tracked';
import type { GrammarItem, KanaItem, Lesson, Passage, VocabItem } from '../data/types';
import type { AppState, ItemProgress } from '../store/state';
import { dueItems, unlockedLessonItems, weakItems, seenItems } from './progress';
import {
  createQuestionContext,
  makeGrammarQuestion,
  makeJlptKanjiQuestion,
  makeJlptListeningQuestion,
  makeJlptReadingQuestions,
  makeJlptSpeakingQuestion,
  makeJlptVocabQuestion,
  makeJlptWritingQuestion,
  makeKanaQuestion,
  makeReadingQuestions,
  makeVocabQuestion,
  type KanaVariant,
  type Question,
  type QuestionContext,
  type VocabVariant,
} from './questions';
import { mulberry32, randomSeed, shuffle, type Rng } from './random';

export type SessionMode = 'lesson' | 'review' | 'listening' | 'grammar';

export interface SessionConfig {
  id: string;
  mode: SessionMode;
  title: string;
  subtitle: string;
  eyebrow: string;
  lessonId?: string;
  /** Where lesson sessions return when exited/finished: the Foundations path or the JLPT path. */
  returnTo?: 'learn' | 'jlpt';
  questions: Question[];
}

interface BuildOptions {
  seed?: number;
  now?: number;
}

function isKanaItem(item: TrackedItem): item is KanaItem {
  return item.type === 'hiragana' || item.type === 'katakana';
}

function isVocabItem(item: TrackedItem): item is VocabItem {
  return item.type === 'vocab' && !('level' in item);
}

function isGrammarItem(item: TrackedItem): item is GrammarItem {
  return item.type === 'grammar' && !('level' in item);
}

function isPassage(item: TrackedItem): item is Passage {
  return item.type === 'reading' && !('level' in item);
}

function asKana(id: string): KanaItem {
  const item = getItem(id);
  if (!isKanaItem(item)) throw new Error(`Expected kana item: ${id}`);
  return item;
}

function asVocab(id: string): VocabItem {
  const item = getItem(id);
  if (!isVocabItem(item)) throw new Error(`Expected vocab item: ${id}`);
  return item;
}

function asGrammar(id: string): GrammarItem {
  const item = getItem(id);
  if (!isGrammarItem(item)) throw new Error(`Expected grammar item: ${id}`);
  return item;
}

function asPassage(id: string): Passage {
  const item = getItem(id);
  if (!isPassage(item)) throw new Error(`Expected reading passage: ${id}`);
  return item;
}

function reviewRank(progress: ItemProgress, now: number): [number, number, number, number] {
  return [progress.dueAt <= now ? 0 : 1, progress.mastery, -progress.wrong, progress.lastSeenAt];
}

export function pickReviewItems(
  state: AppState,
  poolIds: string[],
  count: number,
  rng: Rng,
  now: number,
): { item: TrackedItem; progress?: ItemProgress }[] {
  if (count <= 0) return [];
  const pool = poolIds.map((id) => TRACKED_ITEM_BY_ID[id]).filter((item): item is TrackedItem => !!item);
  const seenPool = pool
    .filter((item) => (state.items[item.id]?.seen ?? 0) > 0)
    .sort((a, b) => {
      const ra = reviewRank(state.items[a.id], now);
      const rb = reviewRank(state.items[b.id], now);
      return ra[0] - rb[0] || ra[1] - rb[1] || ra[2] - rb[2] || ra[3] - rb[3];
    });
  const unseenPool = shuffle(
    pool.filter((item) => (state.items[item.id]?.seen ?? 0) <= 0),
    rng,
  );
  const selected: { item: TrackedItem; progress?: ItemProgress }[] = seenPool
    .slice(0, count)
    .map((item) => ({ item, progress: state.items[item.id] }));
  for (const item of unseenPool) {
    if (selected.length >= count) break;
    selected.push({ item });
  }
  return selected;
}

function reviewQuestionForKana(item: KanaItem, progress: ItemProgress | undefined, ctx: QuestionContext): Question {
  const seen = !!progress && progress.seen > 0;
  if (!seen) {
    const variant: KanaVariant = item.reverse && ctx.rng() < 0.5 ? 'romaji-mc' : 'kana-mc';
    return makeKanaQuestion(item, variant, ctx, true);
  }
  const roll = ctx.rng();
  let variant: KanaVariant;
  if (roll < 0.35) variant = 'kana-type';
  else if (roll < 0.7 && item.reverse) variant = 'romaji-mc';
  else variant = 'kana-mc';
  return makeKanaQuestion(item, variant, ctx, true);
}

function reviewQuestionForVocab(item: VocabItem, progress: ItemProgress | undefined, ctx: QuestionContext): Question {
  const seen = !!progress && progress.seen > 0;
  if (!seen) {
    const variant: VocabVariant = ctx.rng() < 0.4 ? 'reverse' : 'meaning';
    return makeVocabQuestion(item, variant, ctx, true);
  }
  const roll = ctx.rng();
  let variant: VocabVariant;
  if (roll < 0.35) variant = 'listen';
  else if (roll < 0.7) variant = 'reverse';
  else variant = 'meaning';
  return makeVocabQuestion(item, variant, ctx, true);
}

function reviewQuestionsForGrammar(item: GrammarItem, ctx: QuestionContext): Question[] {
  const index = Math.floor(ctx.rng() * item.drills.length);
  return [makeGrammarQuestion(item, item.drills[index], index, ctx, true)];
}

function reviewQuestionsForPassage(passage: Passage, ctx: QuestionContext): Question[] {
  const all = makeReadingQuestions(passage, ctx, true);
  if (all.length <= 2) return all;
  const other = 1 + Math.floor(ctx.rng() * (all.length - 1));
  return [all[0], all[other]];
}

function reviewQuestionForJlptVocab(
  item: JlptVocabItem,
  progress: ItemProgress | undefined,
  ctx: QuestionContext,
): Question {
  const seen = !!progress && progress.seen > 0;
  if (!seen) {
    const variant: VocabVariant = ctx.rng() < 0.4 ? 'reverse' : 'meaning';
    return makeJlptVocabQuestion(item, variant, ctx, true);
  }
  const roll = ctx.rng();
  let variant: VocabVariant;
  if (roll < 0.35) variant = 'listen';
  else if (roll < 0.7) variant = 'reverse';
  else variant = 'meaning';
  return makeJlptVocabQuestion(item, variant, ctx, true);
}

function reviewQuestionsForJlptPassage(passage: JlptPassage, ctx: QuestionContext): Question[] {
  const all = makeJlptReadingQuestions(passage, ctx, true);
  if (all.length <= 2) return all;
  const other = 1 + Math.floor(ctx.rng() * (all.length - 1));
  return [all[0], all[other]];
}

function reviewQuestionsForItem(item: TrackedItem, progress: ItemProgress | undefined, ctx: QuestionContext): Question[] {
  if (isKanaItem(item)) return [reviewQuestionForKana(item, progress, ctx)];
  if (!('level' in item)) {
    // Foundations items
    if (isVocabItem(item)) return [reviewQuestionForVocab(item, progress, ctx)];
    if (isGrammarItem(item)) return reviewQuestionsForGrammar(item, ctx);
    return reviewQuestionsForPassage(item, ctx);
  }
  // JLPT items
  if (item.type === 'vocab') return [reviewQuestionForJlptVocab(item, progress, ctx)];
  if (item.type === 'kanji') {
    return [makeJlptKanjiQuestion(item, ctx.rng() < 0.5 ? 'reading' : 'meaning', ctx, true)];
  }
  if (item.type === 'grammar') {
    return reviewQuestionsForGrammar(item as unknown as GrammarItem, ctx);
  }
  return reviewQuestionsForJlptPassage(item, ctx);
}

function reviewQuestionFromPoolEntry(entry: { item: TrackedItem; progress?: ItemProgress }, ctx: QuestionContext): Question[] {
  return reviewQuestionsForItem(entry.item, entry.progress, ctx);
}

const KANA_LESSON_PATTERN: KanaVariant[] = [
  'kana-mc',
  'kana-mc',
  'kana-mc',
  'romaji-mc',
  'kana-mc',
  'romaji-mc',
  'kana-mc',
  'romaji-mc',
  'kana-mc',
  'romaji-mc',
  'kana-mc',
  'romaji-mc',
];

const VOCAB_LESSON_PATTERN: VocabVariant[] = [
  'meaning',
  'meaning',
  'reverse',
  'meaning',
  'meaning',
  'reverse',
  'meaning',
  'reverse',
  'meaning',
  'reverse',
];

function buildKanaLessonQuestions(lesson: Lesson, priorPoolIds: string[], state: AppState, ctx: QuestionContext, now: number): Question[] {
  const items = lesson.itemIds.map(asKana);
  const questions: Question[] = [];
  items.forEach((item, index) => {
    let variant = KANA_LESSON_PATTERN[index % KANA_LESSON_PATTERN.length];
    if (variant === 'romaji-mc' && !item.reverse) variant = 'kana-mc';
    questions.push(makeKanaQuestion(item, variant, ctx, false));
  });

  const reviewEntries = pickReviewItems(state, priorPoolIds, lesson.reviewCount, ctx.rng, now);
  const usedIds = new Set(reviewEntries.map((entry) => entry.item.id));
  reviewEntries.forEach((entry, index) => {
    if (!isKanaItem(entry.item)) {
      questions.push(...reviewQuestionFromPoolEntry(entry, ctx));
      return;
    }
    const seen = (entry.progress?.seen ?? 0) > 0;
    let variant: KanaVariant;
    if (!seen) {
      variant = entry.item.reverse && ctx.rng() < 0.5 ? 'romaji-mc' : 'kana-mc';
    } else if (index % 2 === 0) {
      variant = 'kana-type';
    } else {
      variant = ctx.rng() < 0.5 && entry.item.reverse ? 'romaji-mc' : 'kana-mc';
    }
    questions.push(makeKanaQuestion(entry.item, variant, ctx, true));
  });

  const missing = lesson.reviewCount - reviewEntries.length;
  if (missing > 0) {
    const extras = shuffle(items.filter((item) => !usedIds.has(item.id)), ctx.rng).slice(0, missing);
    for (const item of extras) {
      questions.push(makeKanaQuestion(item, item.reverse && ctx.rng() < 0.5 ? 'romaji-mc' : 'kana-mc', ctx, true));
    }
  }
  return questions;
}

function buildVocabLessonQuestions(lesson: Lesson, ctx: QuestionContext): Question[] {
  const items = lesson.itemIds.map(asVocab);
  const questions: Question[] = [];
  items.forEach((item, index) => {
    questions.push(makeVocabQuestion(item, VOCAB_LESSON_PATTERN[index % VOCAB_LESSON_PATTERN.length], ctx, false));
  });
  const followUpCount = items.length >= 10 ? 1 : 2;
  const followUps = shuffle(items, ctx.rng).slice(0, followUpCount);
  for (const item of followUps) {
    questions.push(makeVocabQuestion(item, 'listen', ctx, false));
  }
  return questions;
}

function buildGrammarLessonQuestions(lesson: Lesson, priorPoolIds: string[], state: AppState, ctx: QuestionContext, now: number): Question[] {
  const questions: Question[] = [];
  for (const id of lesson.itemIds) {
    const item = asGrammar(id);
    item.drills.forEach((drill, index) => {
      questions.push(makeGrammarQuestion(item, drill, index, ctx, false));
    });
  }
  const reviewEntries = pickReviewItems(state, priorPoolIds, lesson.reviewCount, ctx.rng, now);
  for (const entry of reviewEntries) {
    questions.push(...reviewQuestionFromPoolEntry(entry, ctx));
  }
  if (reviewEntries.length < lesson.reviewCount) {
    const first = asGrammar(lesson.itemIds[0]);
    let missing = lesson.reviewCount - reviewEntries.length;
    let drillIndex = 0;
    while (missing > 0) {
      questions.push(makeGrammarQuestion(first, first.drills[drillIndex % first.drills.length], drillIndex, ctx, true));
      drillIndex += 1;
      missing -= 1;
    }
  }
  return questions;
}

function buildReadingLessonQuestions(lesson: Lesson, ctx: QuestionContext): Question[] {
  const questions: Question[] = [];
  for (const id of lesson.itemIds) {
    questions.push(...makeReadingQuestions(asPassage(id), ctx, false));
  }
  return questions;
}

function previousPoolIdsFor(lesson: Lesson, state: AppState): string[] {
  const accepts = (id: string): boolean => {
    const item = ITEM_BY_ID[id];
    if (!item || item.type === 'reading') return false;
    if (lesson.kind === 'kana') return item.type === 'hiragana' || item.type === 'katakana';
    return true;
  };
  const current = new Set(lesson.itemIds);
  const unlocked = unlockedLessonItems(state)
    .map((item) => item.id)
    .filter((id) => !current.has(id) && accepts(id));
  if (unlocked.length > 0) return unlocked;
  const index = LESSON_INDEX[lesson.id];
  return LESSONS.slice(0, Math.max(0, index))
    .flatMap((entry) => entry.itemIds)
    .filter(accepts);
}

function buildJlptLessonQuestions(lesson: JlptLesson, ctx: QuestionContext): Question[] {
  switch (lesson.skill) {
    case 'reading':
      return lesson.passageIds.flatMap((passageId) => {
        const passage = JLPT_PASSAGE_BY_ID[passageId];
        if (!passage) throw new Error(`Unknown JLPT passage: ${passageId}`);
        return makeJlptReadingQuestions(passage, ctx, false);
      });
    case 'writing':
      return lesson.drills.map((drill, index) => makeJlptWritingQuestion(lesson, drill, index, ctx, false));
    case 'listening':
      return lesson.items.map((item) => makeJlptListeningQuestion(item, lesson, ctx, false));
    case 'speaking':
      return lesson.items.map((item) => makeJlptSpeakingQuestion(item, lesson, ctx, false));
  }
}

export function buildLessonSession(lessonId: string, state: AppState, options: BuildOptions = {}): SessionConfig {
  const seed = options.seed ?? randomSeed();
  const now = options.now ?? Date.now();
  const ctx = createQuestionContext(mulberry32(seed), `lesson-${lessonId}`);

  if (isJlptLessonId(lessonId)) {
    const jlpt = JLPT_LESSON_BY_ID[lessonId];
    const questions = buildJlptLessonQuestions(jlpt, ctx);
    const levelMeta = JLPT_LEVEL_BY_ID[jlpt.level];
    const skillMeta = JLPT_SKILL_META[jlpt.skill];
    return {
      id: `lesson-${lessonId}-${seed}`,
      mode: 'lesson',
      title: jlpt.title,
      subtitle: `${jlpt.subtitle} · ${questions.length} questions`,
      eyebrow: `${levelMeta.id} ${skillMeta.label.toUpperCase()} · Lesson ${jlpt.skillIndex}`,
      lessonId,
      returnTo: 'jlpt',
      questions,
    };
  }

  const lesson = LESSON_BY_ID[lessonId];
  if (!lesson) throw new Error(`Unknown lesson: ${lessonId}`);
  let questions: Question[];

  switch (lesson.kind) {
    case 'kana':
      questions = buildKanaLessonQuestions(lesson, previousPoolIdsFor(lesson, state), state, ctx, now);
      break;
    case 'vocab':
      questions = buildVocabLessonQuestions(lesson, ctx);
      break;
    case 'grammar':
      questions = buildGrammarLessonQuestions(lesson, previousPoolIdsFor(lesson, state), state, ctx, now);
      break;
    case 'reading':
      questions = buildReadingLessonQuestions(lesson, ctx);
      break;
  }

  const unit = lessonUnit(lesson);
  const position = unit.lessons.findIndex((entry) => entry.id === lesson.id) + 1;
  return {
    id: `lesson-${lessonId}-${seed}`,
    mode: 'lesson',
    title: lesson.title,
    subtitle: `${lesson.subtitle} · ${questions.length} questions`,
    eyebrow: `${unit.title} · Lesson ${position}`,
    lessonId,
    questions,
  };
}

export function buildSmartReviewSession(state: AppState, options: BuildOptions = {}): SessionConfig | null {
  const now = options.now ?? Date.now();
  const seed = options.seed ?? randomSeed();
  const due = dueItems(state, now);
  const weak = weakItems(state, now);
  const selected: { item: TrackedItem; progress: ItemProgress }[] = [];

  if (due.length === 0) {
    selected.push(...weak.slice(0, 8));
  } else {
    selected.push(...due.slice(0, 8));
    if (selected.length < 6) {
      const ids = new Set(selected.map((entry) => entry.item.id));
      for (const entry of weak) {
        if (ids.has(entry.item.id)) continue;
        selected.push(entry);
        ids.add(entry.item.id);
        if (selected.length >= 6) break;
      }
    }
  }
  if (selected.length === 0) return null;

  const ctx = createQuestionContext(mulberry32(seed), `review-${seed}`);
  const questions: Question[] = [];
  for (const entry of selected) {
    if (questions.length >= 12) break;
    questions.push(...reviewQuestionsForItem(entry.item, entry.progress, ctx));
  }
  if (questions.length === 0) return null;

  return {
    id: `review-${seed}`,
    mode: 'review',
    title: due.length > 0 ? 'Smart Review' : 'Weak-Spot Review',
    subtitle: due.length > 0 ? `${due.length} item${due.length === 1 ? '' : 's'} ready · ${questions.length} questions` : `${selected.length} item${selected.length === 1 ? '' : 's'} to strengthen`,
    eyebrow: 'REVIEW · SPACED PRACTICE',
    questions,
  };
}

export function buildListeningSession(state: AppState, options: BuildOptions = {}): SessionConfig | null {
  const now = options.now ?? Date.now();
  const seed = options.seed ?? randomSeed();
  const vocabSeen = seenItems(state)
    .map((entry) => {
      // Listening Lounge uses Foundations vocabulary only; JLPT listening lives in the level lessons.
      const foundation = ITEM_BY_ID[entry.item.id];
      return foundation && isVocabItem(foundation) ? { item: foundation, progress: entry.progress } : null;
    })
    .filter((entry): entry is { item: VocabItem; progress: ItemProgress } => entry !== null)
    .sort((a, b) => {
      const ra = reviewRank(a.progress, now);
      const rb = reviewRank(b.progress, now);
      return ra[0] - rb[0] || ra[1] - rb[1] || ra[2] - rb[2] || ra[3] - rb[3];
    })
    .slice(0, 8);
  if (vocabSeen.length === 0) return null;
  const rng = mulberry32(seed);
  const ctx = createQuestionContext(rng, `listening-${seed}`);
  const questions = shuffle(vocabSeen, rng).map((entry) => makeVocabQuestion(entry.item, 'listen', ctx, true));
  return {
    id: `listening-${seed}`,
    mode: 'listening',
    title: 'Listening Lounge',
    subtitle: `${questions.length} word${questions.length === 1 ? '' : 's'} by ear`,
    eyebrow: 'DOJO · LISTENING PRACTICE',
    questions,
  };
}

export function buildGrammarGymSession(state: AppState, options: BuildOptions = {}): SessionConfig | null {
  const seed = options.seed ?? randomSeed();
  const rng = mulberry32(seed);
  const unlocked = unlockedLessonItems(state).filter(isGrammarItem);
  if (unlocked.length === 0) return null;
  const chosen = shuffle(unlocked, rng).slice(0, 3);
  const ctx = createQuestionContext(rng, `grammar-gym-${seed}`);
  const questions = chosen.flatMap((item) => item.drills.map((drill, index) => makeGrammarQuestion(item, drill, index, ctx, true)));
  return {
    id: `grammar-gym-${seed}`,
    mode: 'grammar',
    title: 'Grammar Gym',
    subtitle: `${chosen.length} rule${chosen.length === 1 ? '' : 's'} in rotation`,
    eyebrow: 'DOJO · GRAMMAR GYM',
    questions: shuffle(questions, rng),
  };
}

export function buildCustomSession(kind: 'listening' | 'grammar', state: AppState, options: BuildOptions = {}): SessionConfig | null {
  return kind === 'listening' ? buildListeningSession(state, options) : buildGrammarGymSession(state, options);
}
