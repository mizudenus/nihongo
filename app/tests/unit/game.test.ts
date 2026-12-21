import { describe, expect, it } from 'vitest';
import { ITEM_BY_ID, LESSONS, LESSON_BY_ID, LESSON_INDEX } from '../../src/data';
import type { ChoiceQuestion, Question } from '../../src/game/questions';
import { computeStreak, dateKey, shiftDateKey, weekDays } from '../../src/game/dates';
import { levelInfo, xpForLevel } from '../../src/game/leveling';
import { DAY_MS } from '../../src/game/mastery';
import { categoryStats, currentLesson, dueItems, isLessonUnlocked, seenItems, unlockedKana, weakItems } from '../../src/game/progress';
import { buildGrammarGymSession, buildLessonSession, buildListeningSession, buildSmartReviewSession } from '../../src/game/session';
import { STORAGE_KEY, createDefaultState, loadState, makeItemProgress, reducer, sanitizeState, type AppState } from '../../src/store/state';

const NOW = new Date(2026, 11, 15, 12, 0, 0).getTime();

function onboarded(goal = 80, now = NOW): AppState {
  return reducer(createDefaultState(now), { type: 'COMPLETE_ONBOARDING', goal, now });
}

function completeLessons(state: AppState, ids: string[], now = NOW): AppState {
  let next = state;
  for (const id of ids) next = reducer(next, { type: 'COMPLETE_LESSON', lessonId: id, accuracy: 100, now });
  return next;
}

function validateQuestion(question: Question): void {
  expect(ITEM_BY_ID[question.itemId], `item exists for ${question.qid}`).toBeTruthy();
  expect(question.explanation.length).toBeGreaterThan(10);
  if (question.kind === 'choice') {
    expect(question.options.length).toBe(4);
    expect(new Set(question.options.map((o) => o.label)).size).toBe(4);
    expect(question.correctIndex).toBeGreaterThanOrEqual(0);
    expect(question.correctIndex).toBeLessThan(question.options.length);
    expect(question.options[question.correctIndex].label.length).toBeGreaterThan(0);
  } else if (question.kind === 'type') {
    expect(question.accepted).toContain(question.answer);
    expect(question.answer.length).toBeGreaterThan(0);
  } else if (question.kind === 'build') {
    expect(question.correctTokens.length).toBeGreaterThanOrEqual(3);
    expect(question.bank.length).toBeGreaterThanOrEqual(question.correctTokens.length);
    const bankCounts = new Map<string, number>();
    for (const token of question.bank) bankCounts.set(token, (bankCounts.get(token) ?? 0) + 1);
    for (const token of question.correctTokens) {
      const count = bankCounts.get(token) ?? 0;
      expect(count, `bank has token ${token} for ${question.qid}`).toBeGreaterThan(0);
      bankCounts.set(token, count - 1);
    }
    expect(question.displayAnswer.endsWith('。')).toBe(true);
  }
}

describe('progression reducer', () => {
  it('tracks onboarding, XP, daily goal and SRS updates', () => {
    let state = onboarded(40);
    expect(state.onboarded).toBe(true);
    expect(state.dailyGoal).toBe(40);
    expect(state.daily[dateKey(NOW)]).toBeUndefined();

    state = reducer(state, { type: 'RECORD_ANSWER', itemId: 'h-a-a', correct: true, xp: 10, applySrs: true, now: NOW });
    const first = state.items['h-a-a'];
    expect(first.mastery).toBe(1);
    expect(first.seen).toBe(1);
    expect(first.correct).toBe(1);
    expect(first.dueAt).toBe(NOW + 0.5 * DAY_MS);
    expect(state.xp).toBe(10);
    expect(state.daily[dateKey(NOW)]).toEqual({ xp: 10, goal: 40 });

    state = reducer(state, { type: 'RECORD_ANSWER', itemId: 'h-a-a', correct: true, xp: 10, applySrs: false, now: NOW + 1000 });
    expect(state.items['h-a-a'].mastery).toBe(1);
    expect(state.items['h-a-a'].seen).toBe(1);
    expect(state.xp).toBe(20);

    state = reducer(state, { type: 'RECORD_ANSWER', itemId: 'h-a-a', correct: false, xp: 0, applySrs: true, now: NOW + 2000 });
    expect(state.items['h-a-a'].mastery).toBe(0);
    expect(state.items['h-a-a'].wrong).toBe(1);
    expect(state.items['h-a-a'].dueAt).toBe(NOW + 2000);
    expect(dueItems(state, NOW + 2000).map((entry) => entry.item.id)).toContain('h-a-a');

    state = reducer(state, { type: 'RECORD_ANSWER', itemId: 'h-a-a', correct: true, xp: 10, applySrs: true, now: NOW + 5000 });
    expect(state.items['h-a-a'].mastery).toBe(1);
    expect(state.items['h-a-a'].dueAt).toBeGreaterThan(NOW + 5000);
    expect(dueItems(state, NOW + 5000)).toHaveLength(0);
    expect(state.xp).toBe(30);
  });

  it('awards a first-completion lesson bonus once and tracks best accuracy', () => {
    let state = onboarded();
    const startXp = state.xp;
    state = reducer(state, { type: 'COMPLETE_LESSON', lessonId: 'h1', accuracy: 80, now: NOW });
    expect(state.lessons.h1).toMatchObject({ completed: true, bestAccuracy: 80, attempts: 1 });
    expect(state.xp).toBe(startXp + 20);
    state = reducer(state, { type: 'COMPLETE_LESSON', lessonId: 'h1', accuracy: 60, now: NOW + 10 });
    expect(state.lessons.h1).toMatchObject({ bestAccuracy: 80, attempts: 2 });
    expect(state.xp).toBe(startXp + 20);
    state = reducer(state, { type: 'COMPLETE_LESSON', lessonId: 'h1', accuracy: 95, now: NOW + 20 });
    expect(state.lessons.h1.bestAccuracy).toBe(95);
    expect(state.xp).toBe(startXp + 20);
  });

  it('manages daily goals, arcade bests and reset', () => {
    let state = onboarded(40);
    state = reducer(state, { type: 'RECORD_ANSWER', itemId: 'h-a-a', correct: true, xp: 10, applySrs: true, now: NOW });
    state = reducer(state, { type: 'SET_DAILY_GOAL', goal: 80, now: NOW });
    expect(state.dailyGoal).toBe(80);
    expect(state.daily[dateKey(NOW)]).toEqual({ xp: 10, goal: 80 });
    state = reducer(state, { type: 'SET_DAILY_GOAL', goal: 999, now: NOW });
    expect(state.dailyGoal).toBe(80);

    state = reducer(state, { type: 'FINISH_ARCADE', game: 'blitz', score: 120.9, xp: 25, now: NOW });
    state = reducer(state, { type: 'FINISH_ARCADE', game: 'blitz', score: 80, xp: 15, now: NOW + 1 });
    state = reducer(state, { type: 'FINISH_ARCADE', game: 'pairs', score: 66, xp: 20, now: NOW + 2 });
    expect(state.arcade).toEqual({ blitzBest: 120, blitzPlays: 2, pairsBest: 66, pairsPlays: 1 });
    expect(state.daily[dateKey(NOW)].xp).toBe(10 + 25 + 15 + 20);

    state = reducer(state, { type: 'TOGGLE_SFX' });
    expect(state.sfx).toBe(false);
    expect(state.autoSpeak).toBe(true);
    state = reducer(state, { type: 'TOGGLE_AUTO_SPEAK' });
    expect(state.autoSpeak).toBe(false);
    state = reducer(state, { type: 'RESET', now: NOW + 100 });
    expect(state).toMatchObject({ onboarded: false, xp: 0, items: {}, lessons: {}, daily: {}, dailyGoal: 80, autoSpeak: true });
  });

  it('sanitizes persisted data and survives corrupt storage', () => {
    const now = NOW;
    const good = reducer(onboarded(40), { type: 'RECORD_ANSWER', itemId: 'h-a-a', correct: true, xp: 10, applySrs: true, now });
    const parsed = sanitizeState(
      {
        ...good,
        xp: -50,
        dailyGoal: 12345,
        sfx: 'loud',
        items: { ...good.items, 'not-real': makeItemProgress(now), 'h-a-i': { ...good.items['h-a-a'], mastery: 99, seen: 2 } },
        lessons: { h1: { completed: true, bestAccuracy: 150, attempts: 2, lastCompletedAt: now }, nope: { completed: true } },
      },
      now,
    );
    expect(parsed.xp).toBe(0);
    expect(parsed.dailyGoal).toBe(80);
    expect(parsed.sfx).toBe(true);
    expect(parsed.autoSpeak).toBe(true);
    // Legacy saves written before autoSpeak existed default to automatic pronunciation on.
    const legacy = { ...good } as Partial<AppState>;
    delete legacy.autoSpeak;
    expect(sanitizeState(legacy, now).autoSpeak).toBe(true);
    expect(parsed.items['not-real']).toBeUndefined();
    expect(parsed.items['h-a-i'].mastery).toBe(5);
    expect(parsed.lessons.h1.bestAccuracy).toBe(100);
    expect(parsed.lessons.nope).toBeUndefined();

    const corrupt = { getItem: () => '{not json', setItem: () => undefined } as unknown as Storage;
    expect(loadState(corrupt, now)).toMatchObject({ onboarded: false, xp: 0, version: 1 });
    expect(sanitizeState({ version: 99 }, now).onboarded).toBe(false);

    let stored = '';
    const memory = {
      getItem: (key: string) => (key === STORAGE_KEY && stored ? stored : null),
      setItem: (key: string, value: string) => {
        if (key === STORAGE_KEY) stored = value;
      },
    } as unknown as Storage;
    stored = JSON.stringify(good);
    expect(loadState(memory, now).xp).toBe(10);
    expect(loadState(memory, now).items['h-a-a'].mastery).toBe(1);
  });
});

describe('levels, streaks and dates', () => {
  it('computes levels with increasing thresholds', () => {
    expect(levelInfo(0)).toMatchObject({ level: 1, xpIntoLevel: 0, xpForNext: 100 });
    expect(levelInfo(99).level).toBe(1);
    expect(levelInfo(99).progress).toBeCloseTo(0.99);
    expect(levelInfo(100)).toMatchObject({ level: 2, xpIntoLevel: 0, xpForNext: 140 });
    expect(levelInfo(100 + 140 + 10)).toMatchObject({ level: 3, xpIntoLevel: 10, xpForNext: 180 });
    expect(xpForLevel(1)).toBe(100);
    expect(xpForLevel(4)).toBe(220);
    expect(levelInfo(1000000).level).toBeGreaterThan(20);
  });

  it('calculates streaks with a grace day while today is still in progress', () => {
    const key = (offset: number) => shiftDateKey(dateKey(NOW), offset);
    const daily = {
      [key(-3)]: { xp: 50, goal: 40 },
      [key(-2)]: { xp: 50, goal: 40 },
      [key(-1)]: { xp: 50, goal: 40 },
    };
    expect(computeStreak(daily, NOW)).toBe(3);
    expect(computeStreak({ ...daily, [key(0)]: { xp: 40, goal: 40 } }, NOW)).toBe(4);
    expect(computeStreak({ ...daily, [key(0)]: { xp: 39, goal: 40 } }, NOW)).toBe(3);
    expect(computeStreak({ [key(0)]: { xp: 100, goal: 80 } }, NOW)).toBe(1);
    expect(computeStreak({ [key(-2)]: { xp: 100, goal: 80 } }, NOW)).toBe(0);
    expect(computeStreak({}, NOW)).toBe(0);
    expect(computeStreak({ [key(-1)]: { xp: 60, goal: 40 } }, NOW)).toBe(1);
  });

  it('builds a seven-day week ending today', () => {
    const days = weekDays({ [dateKey(NOW)]: { xp: 25, goal: 40 } }, NOW, 80);
    expect(days).toHaveLength(7);
    expect(days[6].isToday).toBe(true);
    expect(days[6]).toMatchObject({ xp: 25, goal: 40, met: false });
    expect(days[0].key).toBe(shiftDateKey(dateKey(NOW), -6));
    expect(days[5].goal).toBe(80);
  });
});

describe('progress, unlocking and review pools', () => {
  it('unlocks lessons strictly in order and expands the kana pool', () => {
    let state = onboarded();
    expect(isLessonUnlocked(state, 'h1')).toBe(true);
    expect(isLessonUnlocked(state, 'h2')).toBe(false);
    expect(currentLesson(state)?.id).toBe('h1');
    expect(unlockedKana(state)).toHaveLength(10);
    expect(unlockedKana(state).every((item) => item.type === 'hiragana')).toBe(true);

    state = reducer(state, { type: 'COMPLETE_LESSON', lessonId: 'h1', accuracy: 90, now: NOW });
    expect(isLessonUnlocked(state, 'h2')).toBe(true);
    expect(isLessonUnlocked(state, 'h3')).toBe(false);
    expect(currentLesson(state)?.id).toBe('h2');
    expect(unlockedKana(state)).toHaveLength(20);
  });

  it('reports category totals and weak-item ordering', () => {
    const stats = categoryStats(onboarded());
    expect(stats.map((s) => s.total)).toEqual([104, 104, 108, 26, 12]);
    expect(stats.reduce((sum, s) => sum + s.total, 0)).toBe(354);

    let state = onboarded();
    state = reducer(state, { type: 'RECORD_ANSWER', itemId: 'h-a-a', correct: true, xp: 10, applySrs: true, now: NOW - 5000 });
    state = reducer(state, { type: 'RECORD_ANSWER', itemId: 'h-a-i', correct: true, xp: 10, applySrs: true, now: NOW - 4000 });
    state = reducer(state, { type: 'RECORD_ANSWER', itemId: 'h-a-u', correct: false, xp: 0, applySrs: true, now: NOW - 3000 });
    const weak = weakItems(state, NOW).map((entry) => entry.item.id);
    expect(weak[0]).toBe('h-a-u');
    expect(weak).toHaveLength(3);
    expect(seenItems(state)).toHaveLength(3);
  });
});

describe('question generation and session building', () => {
  it('builds structurally valid sessions for every lesson', () => {
    const state = onboarded();
    for (const lesson of LESSONS) {
      const session = buildLessonSession(lesson.id, state, { seed: 42, now: NOW });
      expect(session.lessonId).toBe(lesson.id);
      expect(session.questions.length, `${lesson.id} question count`).toBeGreaterThanOrEqual(6);
      expect(session.questions.length, `${lesson.id} question count`).toBeLessThanOrEqual(12);
      const qids = session.questions.map((q) => q.qid);
      expect(new Set(qids).size, `${lesson.id} unique qids`).toBe(qids.length);
      for (const question of session.questions) {
        validateQuestion(question);
        if (question.isReview) expect(lesson.itemIds, `${lesson.id} review comes from earlier items`).not.toContain(question.itemId);
        else expect(lesson.itemIds, `${lesson.id} new items only`).toContain(question.itemId);
      }
    }
  });

  it('is deterministic for a fixed seed and covers every new item at least once', () => {
    const state = onboarded();
    const a = buildLessonSession('h1', state, { seed: 7, now: NOW });
    const b = buildLessonSession('h1', state, { seed: 7, now: NOW });
    expect(a.questions).toEqual(b.questions);
    expect(a.questions).toHaveLength(10);
    expect(new Set(a.questions.map((q) => q.itemId)).size).toBe(10);
    const first = a.questions[0] as ChoiceQuestion;
    expect(first.display).toBe('あ');
    expect(first.options[first.correctIndex].label).toBe('a');
    expect(a.questions.filter((q) => q.kind === 'choice').length).toBeGreaterThanOrEqual(8);

    const c = buildLessonSession('h1', state, { seed: 8, now: NOW });
    const orderA = (a.questions[0] as ChoiceQuestion).options.map((o) => o.label);
    const orderC = (c.questions[0] as ChoiceQuestion).options.map((o) => o.label);
    expect(orderA).not.toEqual(orderC);
  });

  it('mixes new items, reverse recall and typing/review in kana lessons', () => {
    const state = onboarded();
    const h4 = buildLessonSession('h4', state, { seed: 3, now: NOW });
    expect(h4.questions).toHaveLength(10);
    const newIds = new Set(h4.questions.filter((q) => !q.isReview).map((q) => q.itemId));
    expect(newIds.size).toBe(8);
    expect(newIds).toEqual(new Set(LESSON_BY_ID.h4.itemIds));
    expect(h4.questions.filter((q) => q.isReview)).toHaveLength(2);
    const h5 = buildLessonSession('h5', state, { seed: 5, now: NOW });
    expect(h5.questions).toHaveLength(10);
    expect(
      new Set(h5.questions.filter((q) => !q.isReview).map((q) => q.itemId)),
    ).toEqual(new Set(LESSON_BY_ID.h5.itemIds));
    expect(h5.questions.some((q) => q.itemId === 'h-wa-wo')).toBe(true);

    const stateWithSeen = reducer(onboarded(), { type: 'RECORD_ANSWER', itemId: 'h-a-a', correct: true, xp: 10, applySrs: true, now: NOW });
    const h2 = buildLessonSession('h2', stateWithSeen, { seed: 11, now: NOW });
    expect(h2.questions).toHaveLength(10);
    expect(h2.questions.filter((q) => q.isReview).length).toBe(0);
  });

  it('builds vocabulary lessons with meaning, reverse recall and listening', () => {
    const state = onboarded();
    const v1 = buildLessonSession('v1', state, { seed: 21, now: NOW });
    expect(v1.questions).toHaveLength(10);
    const newQuestions = v1.questions.filter((q) => !q.isReview);
    expect(new Set(newQuestions.map((q) => q.itemId)).size).toBe(8);
    expect(v1.questions.filter((q) => q.eyebrow.includes('LISTENING')).length).toBe(2);
    expect(v1.questions.some((q) => q.eyebrow.includes('SAY IT IN JAPANESE'))).toBe(true);
    expect(v1.questions.some((q) => q.eyebrow.includes('MEANING'))).toBe(true);
    for (const q of v1.questions) {
      expect(q.kind).toBe('choice');
      const choice = q as ChoiceQuestion;
      if (q.eyebrow.includes('LISTENING')) {
        expect(choice.audio?.text.length).toBeGreaterThan(0);
        expect(choice.audio?.fallback.length).toBeGreaterThan(0);
      }
    }
    const numbers = buildLessonSession('v4', state, { seed: 22, now: NOW });
    expect(numbers.questions).toHaveLength(11);
  });

  it('builds grammar lessons with fill-in-the-blank, sentence building and mixed review', () => {
    const state = completeLessons(onboarded(), ['h1']);
    const g1 = buildLessonSession('g1', state, { seed: 31, now: NOW });
    expect(g1.questions).toHaveLength(8);
    expect(g1.questions.some((q) => q.kind === 'build')).toBe(true);
    expect(g1.questions.some((q) => q.kind === 'choice' && q.displaySize === 'sentence')).toBe(true);
    expect(g1.questions.filter((q) => q.isReview)).toHaveLength(2);
    const ownIds = new Set(['g-desu', 'g-ka']);
    expect(g1.questions.filter((q) => !q.isReview).every((q) => ownIds.has(q.itemId))).toBe(true);
    for (const q of g1.questions.filter((entry) => entry.isReview)) {
      expect(q.itemId.startsWith('h-')).toBe(true);
    }

    const g2 = buildLessonSession('g2', state, { seed: 32, now: NOW });
    expect(g2.questions).toHaveLength(8);
    expect(g2.questions.some((q) => q.kind === 'build' && q.correctTokens.join('') === 'これはわたしのほんじゃありません')).toBe(true);
  });

  it('builds reading lessons with paired passages and shuffled comprehension questions', () => {
    const state = onboarded();
    const r1 = buildLessonSession('r1', state, { seed: 41, now: NOW });
    expect(r1.questions).toHaveLength(6);
    const ids = r1.questions.map((q) => q.itemId);
    expect(ids.filter((id) => id === 'r-family')).toHaveLength(3);
    expect(ids.filter((id) => id === 'r-breakfast')).toHaveLength(3);
    for (const q of r1.questions as ChoiceQuestion[]) {
      expect(q.passage).toBeTruthy();
      expect(q.displaySize).toBe('none');
    }
    const q1 = r1.questions[0] as ChoiceQuestion;
    expect(q1.passage?.id).toBe('r-family');
    expect(q1.options[q1.correctIndex].label).toBe('よにん');
  });

  it('creates a smart review from mistaken items, then falls back to weak spots', () => {
    let state = onboarded();
    expect(buildSmartReviewSession(state, { seed: 1, now: NOW })).toBeNull();

    state = reducer(state, { type: 'RECORD_ANSWER', itemId: 'h-a-a', correct: true, xp: 10, applySrs: true, now: NOW - 2000 });
    state = reducer(state, { type: 'RECORD_ANSWER', itemId: 'h-a-i', correct: false, xp: 0, applySrs: true, now: NOW - 1000 });
    const due = dueItems(state, NOW);
    expect(due.map((entry) => entry.item.id)).toEqual(['h-a-i']);

    const review = buildSmartReviewSession(state, { seed: 5, now: NOW });
    expect(review).not.toBeNull();
    expect(review?.mode).toBe('review');
    expect(review?.title).toBe('Smart Review');
    const reviewIds = review!.questions.map((q) => q.itemId);
    expect(reviewIds).toContain('h-a-i');
    expect(reviewIds.length).toBeGreaterThanOrEqual(1);
    for (const question of review!.questions) validateQuestion(question);

    const fixed = reducer(state, { type: 'RECORD_ANSWER', itemId: 'h-a-i', correct: true, xp: 10, applySrs: true, now: NOW });
    expect(dueItems(fixed, NOW)).toHaveLength(0);
    const weakReview = buildSmartReviewSession(fixed, { seed: 5, now: NOW });
    expect(weakReview?.title).toBe('Weak-Spot Review');
    expect(weakReview?.questions.map((q) => q.itemId)).toContain('h-a-i');
  });

  it('reviews a missed reading passage with two comprehension questions', () => {
    let state = onboarded();
    state = reducer(state, { type: 'RECORD_ANSWER', itemId: 'r-family', correct: false, xp: 0, applySrs: true, now: NOW });
    const review = buildSmartReviewSession(state, { seed: 13, now: NOW });
    expect(review?.questions).toHaveLength(2);
    expect(review?.questions.every((q) => q.itemId === 'r-family')).toBe(true);
    expect(review?.questions.every((q) => q.kind === 'choice' && !!q.passage)).toBe(true);
    for (const q of review!.questions) validateQuestion(q);
  });

  it('unlocks listening practice only after seen vocabulary and grammar gym after grammar unlocks', () => {
    let state = onboarded();
    expect(buildListeningSession(state, { seed: 3, now: NOW })).toBeNull();
    expect(buildGrammarGymSession(state, { seed: 3, now: NOW })).toBeNull();

    state = reducer(state, { type: 'RECORD_ANSWER', itemId: 'v-greetings-ohayo', correct: true, xp: 10, applySrs: true, now: NOW });
    const listening = buildListeningSession(state, { seed: 3, now: NOW });
    expect(listening?.mode).toBe('listening');
    expect(listening?.questions.length).toBe(1);
    expect(listening?.questions.every((q) => q.eyebrow.includes('LISTENING'))).toBe(true);

    const g1Index = LESSON_INDEX.g1;
    const before = completeLessons(onboarded(), LESSONS.slice(0, g1Index - 1).map((lesson) => lesson.id));
    expect(buildGrammarGymSession(before, { seed: 3, now: NOW })).toBeNull();
    const atGrammar = reducer(before, { type: 'COMPLETE_LESSON', lessonId: LESSONS[g1Index - 1].id, accuracy: 100, now: NOW });
    const gym = buildGrammarGymSession(atGrammar, { seed: 3, now: NOW });
    expect(gym?.mode).toBe('grammar');
    expect(gym!.questions.length).toBeGreaterThanOrEqual(6);
    expect(gym!.questions.every((q) => q.itemType === 'grammar')).toBe(true);
    for (const q of gym!.questions) validateQuestion(q);
  });
});
