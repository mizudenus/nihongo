import { describe, expect, it } from 'vitest';
import { ALL_ITEMS, LESSONS } from '../../src/data';
import type { Lesson } from '../../src/data/types';
import {
  JLPT_ITEMS,
  JLPT_ITEM_BY_ID,
  JLPT_LESSONS,
  JLPT_PASSAGE_BY_ID,
  JLPT_VOCAB,
  jlptLessonsFor,
  type JlptPassage,
  type JlptWritingLesson,
} from '../../src/data/jlpt';
import { jlptLessonItemIds, jlptLevelProgress, jlptSkillProgress, nextJlptLesson, recommendedLevel } from '../../src/game/jlpt';
import { XP_LESSON_BONUS } from '../../src/game/mastery';
import {
  dueItems,
  isLessonUnlocked,
  itemDisplay,
  lessonStatus,
  mistakeItems,
  nextLessonAfter,
  seenItems,
  weakItems,
} from '../../src/game/progress';
import { gradeTypedAnswer, normalizeJapaneseAnswer, normalizeTyped } from '../../src/game/questions';
import { createInitialSessionSnapshot, sanitizePersistedSession } from '../../src/game/sessionResume';
import { buildLessonSession } from '../../src/game/session';
import {
  STATE_VERSION,
  createDefaultState,
  makeItemProgress,
  reducer,
  sanitizeState,
  type AppState,
  type ItemProgress,
} from '../../src/store/state';

const NOW = new Date(2026, 11, 15, 12, 0, 0).getTime();

function seededState(items: Record<string, Partial<ItemProgress>> = {}, completedLessons: string[] = []): AppState {
  const base = createDefaultState(NOW);
  const progress: Record<string, ItemProgress> = {};
  for (const [id, overrides] of Object.entries(items)) progress[id] = makeItemProgress(NOW, overrides);
  const lessons: AppState['lessons'] = {};
  for (const id of completedLessons) {
    lessons[id] = { completed: true, bestAccuracy: 90, attempts: 1, lastCompletedAt: NOW };
  }
  return { ...base, onboarded: true, items: progress, lessons };
}

describe('Japanese answer normalization and grading', () => {
  it('folds width, whitespace and punctuation fairly', () => {
    expect(normalizeJapaneseAnswer('  会い ます  ')).toBe('会います');
    expect(normalizeJapaneseAnswer('会い　ます')).toBe('会います');
    expect(normalizeJapaneseAnswer('会います。')).toBe('会います');
    expect(normalizeJapaneseAnswer('「はい」')).toBe('はい');
    expect(normalizeJapaneseAnswer('はい、そうです！')).toBe('はいそうです');
    expect(normalizeJapaneseAnswer('１２３ＡＢＣ')).toBe('123abc');
    expect(normalizeJapaneseAnswer('  ')).toBe('');
    expect(normalizeJapaneseAnswer('')).toBe('');
  });

  it('folds katakana to hiragana but keeps the long-vowel mark', () => {
    expect(normalizeJapaneseAnswer('コーヒー')).toBe('こーひー');
    expect(normalizeJapaneseAnswer('こーひー')).toBe('こーひー');
    expect(normalizeJapaneseAnswer('コーヒー')).toBe(normalizeJapaneseAnswer('こーひー'));
    expect(normalizeJapaneseAnswer('コーヒ')).not.toBe(normalizeJapaneseAnswer('こーひー'));
    expect(normalizeJapaneseAnswer('ジョギング')).toBe('じょぎんぐ');
    expect(normalizeJapaneseAnswer('コンピューター')).toBe('こんぴゅーたー');
    // Kanji and hiragana are left alone.
    expect(normalizeJapaneseAnswer('経験')).toBe('経験');
    expect(normalizeJapaneseAnswer('けいけん')).toBe('けいけん');
    expect(normalizeJapaneseAnswer('経験')).not.toBe(normalizeJapaneseAnswer('けいけん'));
  });

  it('grades typed Japanese against every accepted variant', () => {
    const accepted = ['会います', 'あいます', '会う'];
    expect(gradeTypedAnswer('会います', accepted, 'japanese')).toBe(true);
    expect(gradeTypedAnswer(' 会い ます。', accepted, 'japanese')).toBe(true);
    expect(gradeTypedAnswer('あいます', accepted, 'japanese')).toBe(true);
    expect(gradeTypedAnswer('アリマス', accepted, 'japanese')).toBe(false);
    expect(gradeTypedAnswer('会いません', accepted, 'japanese')).toBe(false);
    expect(gradeTypedAnswer('', accepted, 'japanese')).toBe(false);
    expect(gradeTypedAnswer('   ', ['   '], 'japanese')).toBe(false);
    // Katakana and hiragana spellings of the same reading both pass.
    expect(gradeTypedAnswer('コーヒー', ['こーひー'], 'japanese')).toBe(true);
    expect(gradeTypedAnswer('こーひー', ['コーヒー'], 'japanese')).toBe(true);
    expect(gradeTypedAnswer('コーヒ', ['コーヒー'], 'japanese')).toBe(false);
    expect(gradeTypedAnswer('不可欠', ['不可欠', 'ふかけつ'], 'japanese')).toBe(true);
    expect(gradeTypedAnswer('ふかけつ', ['不可欠', 'ふかけつ'], 'japanese')).toBe(true);
  });

  it('keeps romaji grading behavior for Foundations kana', () => {
    expect(normalizeTyped(' KA  I ')).toBe('kai');
    expect(normalizeTyped('KA', 'romaji')).toBe('ka');
    expect(gradeTypedAnswer('ka', ['ka'], 'romaji')).toBe(true);
    expect(gradeTypedAnswer("KA'I", ['kai'])).toBe(true);
    expect(gradeTypedAnswer('Ka I', ['kaI'])).toBe(true);
    expect(gradeTypedAnswer('  ', ['k'])).toBe(false);
    // Japanese mode is opt-in: the default stays romaji.
    expect(normalizeTyped('かい')).toBe('かい');
    expect(gradeTypedAnswer('かい', ['kai'])).toBe(false);
  });
});

describe('state sanitizing keeps Foundations progress and adds JLPT fields', () => {
  const foundationItem = ALL_ITEMS.find((item) => item.type === 'vocab')!;
  const foundationLesson = LESSONS[0];

  it('defaults a legacy save without jlpt fields to a clean, intact state', () => {
    const legacy = {
      version: STATE_VERSION,
      onboarded: true,
      dailyGoal: 80,
      sfx: false,
      autoSpeak: true,
      xp: 640,
      items: {
        [foundationItem.id]: makeItemProgress(NOW, { mastery: 4, seen: 6, correct: 5, wrong: 1, dueAt: NOW + 1000 }),
      },
      lessons: {
        [foundationLesson.id]: { completed: true, bestAccuracy: 92, attempts: 2, lastCompletedAt: NOW },
      },
      daily: {},
      arcade: { blitzBest: 0, blitzPlays: 0, pairsBest: 0, pairsPlays: 0 },
      reviewSessions: 3,
      createdAt: NOW - 10_000,
      screen: 'learn',
      sessionOpen: false,
      activeSession: null,
    };
    const cleaned = sanitizeState(legacy, NOW);
    expect(cleaned.jlpt).toEqual({ lastLevel: null });
    expect(cleaned.xp).toBe(640);
    expect(cleaned.items[foundationItem.id].mastery).toBe(4);
    expect(cleaned.items[foundationItem.id].wrong).toBe(1);
    expect(cleaned.lessons[foundationLesson.id].bestAccuracy).toBe(92);
    expect(cleaned.sfx).toBe(false);
    expect(cleaned.reviewSessions).toBe(3);
    expect(cleaned.screen).toBe('learn');
  });

  it('keeps JLPT items, lessons, screen and last level; drops unknown ids', () => {
    const raw = {
      version: STATE_VERSION,
      onboarded: true,
      items: {
        'jn5-v-01': makeItemProgress(NOW, { mastery: 3, seen: 4, correct: 3, wrong: 1 }),
        'jn5-k-02': makeItemProgress(NOW, { mastery: 1, seen: 1, correct: 1 }),
        'jn1-g-08': makeItemProgress(NOW, { mastery: 2, seen: 2, correct: 2 }),
        'jn3-r1a': makeItemProgress(NOW, { mastery: 1, seen: 1, correct: 1 }),
        'not-a-real-item': makeItemProgress(NOW, { mastery: 5, seen: 9 }),
        [foundationItem.id]: makeItemProgress(NOW, { mastery: 5, seen: 8 }),
      },
      lessons: {
        'jn5-read-1': { completed: true, bestAccuracy: 88, attempts: 1, lastCompletedAt: NOW },
        'jn2-speak-2': { completed: false, bestAccuracy: 0, attempts: 1, lastCompletedAt: null },
        'lesson-that-does-not-exist': { completed: true, bestAccuracy: 100, attempts: 1, lastCompletedAt: NOW },
        [foundationLesson.id]: { completed: true, bestAccuracy: 90, attempts: 1, lastCompletedAt: NOW },
      },
      jlpt: { lastLevel: 'N3' },
      screen: 'jlpt',
      xp: 1200,
    };
    const cleaned = sanitizeState(raw, NOW);
    expect(cleaned.screen).toBe('jlpt');
    expect(cleaned.jlpt).toEqual({ lastLevel: 'N3' });
    expect(Object.keys(cleaned.items).sort()).toEqual(['jn1-g-08', 'jn3-r1a', 'jn5-k-02', 'jn5-v-01', foundationItem.id].sort());
    expect(cleaned.items['jn5-v-01'].mastery).toBe(3);
    expect(cleaned.items[foundationItem.id].mastery).toBe(5);
    expect(cleaned.lessons['jn5-read-1']).toEqual({ completed: true, bestAccuracy: 88, attempts: 1, lastCompletedAt: NOW });
    expect(cleaned.lessons['jn2-speak-2'].completed).toBe(false);
    expect(cleaned.lessons['lesson-that-does-not-exist']).toBeUndefined();
    expect(cleaned.lessons[foundationLesson.id].completed).toBe(true);
    expect(cleaned.xp).toBe(1200);

    const bogusLevel = sanitizeState({ ...raw, jlpt: { lastLevel: 'N9' }, screen: 'jlpt' }, NOW);
    expect(bogusLevel.jlpt).toEqual({ lastLevel: null });
    const badScreen = sanitizeState({ ...raw, screen: 'jlpt-exam' }, NOW);
    expect(badScreen.screen).toBe('learn');
    const wrongVersion = sanitizeState({ ...raw, version: 99 }, NOW);
    expect(wrongVersion.items).toEqual({});
    expect(wrongVersion.jlpt).toEqual({ lastLevel: null });
  });

  it('records the last browsed level with SET_JLPT_LEVEL', () => {
    const base = createDefaultState(NOW);
    expect(base.jlpt).toEqual({ lastLevel: null });
    const next = reducer(base, { type: 'SET_JLPT_LEVEL', level: 'N2' });
    expect(next.jlpt.lastLevel).toBe('N2');
    expect(next).not.toBe(base);
    expect(reducer(next, { type: 'SET_JLPT_LEVEL', level: 'N2' })).toBe(next);
    const invalid = reducer(next, { type: 'SET_JLPT_LEVEL', level: 'N0' as never });
    expect(invalid).toBe(next);
  });

  it('records JLPT lesson completion and SRS answers in existing state', () => {
    const base = createDefaultState(NOW);
    const lesson = jlptLessonsFor('N5', 'reading')[0];
    const afterLesson = reducer(base, { type: 'COMPLETE_LESSON', lessonId: lesson.id, accuracy: 80, now: NOW });
    expect(afterLesson.lessons[lesson.id]).toEqual({ completed: true, bestAccuracy: 80, attempts: 1, lastCompletedAt: NOW });
    expect(afterLesson.xp).toBe(XP_LESSON_BONUS);
    const replayed = reducer(afterLesson, { type: 'COMPLETE_LESSON', lessonId: lesson.id, accuracy: 95, now: NOW + 10 });
    expect(replayed.lessons[lesson.id].bestAccuracy).toBe(95);
    expect(replayed.lessons[lesson.id].attempts).toBe(2);
    expect(replayed.xp).toBe(XP_LESSON_BONUS);

    const vocabId = JLPT_VOCAB[0].id;
    const correct = reducer(afterLesson, { type: 'RECORD_ANSWER', itemId: vocabId, correct: true, xp: 10, applySrs: true, now: NOW });
    expect(correct.items[vocabId].mastery).toBe(1);
    expect(correct.items[vocabId].seen).toBe(1);
    expect(correct.items[vocabId].correct).toBe(1);
    expect(correct.items[vocabId].dueAt).toBeGreaterThan(NOW);
    const wrong = reducer(correct, { type: 'RECORD_ANSWER', itemId: 'jn5-k-01', correct: false, xp: 10, applySrs: true, now: NOW });
    expect(wrong.items['jn5-k-01'].mastery).toBe(0);
    expect(wrong.items['jn5-k-01'].dueAt).toBe(NOW);
    expect(wrong.items['jn5-k-01'].wrong).toBe(1);
  });
});

describe('JLPT progress helpers and lesson gating', () => {
  it('keeps every JLPT lesson open and leaves Foundations progression intact', () => {
    const empty = createDefaultState(NOW);
    for (const lesson of JLPT_LESSONS) {
      expect(isLessonUnlocked(empty, lesson.id), `${lesson.id} open`).toBe(true);
    }
    expect(isLessonUnlocked(empty, LESSONS[0].id)).toBe(true);
    expect(isLessonUnlocked(empty, LESSONS[1].id)).toBe(false);
    expect(isLessonUnlocked(empty, 'unknown-lesson')).toBe(false);
    const firstJlpt = JLPT_LESSONS[0] as unknown as Lesson;
    expect(lessonStatus(empty, firstJlpt)).toBe('unlocked');
    const done = seededState({}, [JLPT_LESSONS[0].id]);
    expect(lessonStatus(done, firstJlpt)).toBe('completed');
    // Completing a JLPT lesson never unlocks a Foundations lesson.
    expect(isLessonUnlocked(done, LESSONS[1].id)).toBe(false);
  });

  it('recommends the next JLPT lesson within the level', () => {
    const empty = createDefaultState(NOW);
    expect(nextJlptLesson(empty, 'N5')?.id).toBe('jn5-read-1');
    const afterFirst = seededState({}, ['jn5-read-1']);
    expect(nextJlptLesson(afterFirst, 'N5')?.id).toBe('jn5-read-2');
    const allN5 = jlptLessonsFor('N5').map((lesson) => lesson.id);
    const n5Done = seededState({}, allN5);
    expect(nextJlptLesson(n5Done, 'N5')?.id).toBe('jn5-read-1');
    expect(nextJlptLesson(n5Done, 'N1')?.id).toBe('jn1-read-1');
  });

  it('chains nextLessonAfter inside a JLPT level, then returns null at the level end', () => {
    const first = selectedLesson('N5', 'reading', 0);
    const second = selectedLesson('N5', 'reading', 1);
    expect(nextLessonAfter(first.id)).toEqual({ id: second.id, title: second.title });
    const nextAfterReading = nextLessonAfter(second.id);
    expect(nextAfterReading?.id).toBe('jn5-write-1');
    expect(nextLessonAfter('jn5-speak-2')).toBeNull();
    expect(nextLessonAfter('jn1-speak-2')).toBeNull();
    expect(nextLessonAfter(LESSONS[0].id)).toEqual({ id: LESSONS[1].id, title: LESSONS[1].title });
    expect(nextLessonAfter('nope')).toBeNull();
  });

  function selectedLesson(level: 'N5' | 'N1', skill: 'reading' | 'writing', index: number) {
    const lessons = jlptLessonsFor(level, skill);
    return lessons[index];
  }

  it('computes per-skill and per-level progress from lessons and SRS mastery', () => {
    const empty = createDefaultState(NOW);
    for (const level of ['N5', 'N4', 'N3', 'N2', 'N1'] as const) {
      const progress = jlptLevelProgress(empty, level);
      expect(progress.lessonsTotal).toBe(8);
      expect(progress.lessonsDone).toBe(0);
      expect(progress.percent).toBe(0);
      expect(progress.complete).toBe(false);
      for (const skill of ['reading', 'writing', 'listening', 'speaking'] as const) {
        const skillProgress = progress.skills[skill];
        expect(skillProgress.lessonsTotal).toBe(2);
        expect(skillProgress.lessonsDone).toBe(0);
        expect(skillProgress.percent).toBe(0);
        expect(skillProgress.itemsTotal).toBeGreaterThan(0);
      }
    }
    // Reading covers the passages its two lessons point at.
    const reading = jlptSkillProgress(empty, 'N5', 'reading');
    const readingItems = new Set(reading.lessons.flatMap((lesson) => jlptLessonItemIds(lesson)));
    expect(readingItems.size).toBe(4);
    for (const passageId of readingItems) expect(JLPT_PASSAGE_BY_ID[passageId]).toBeTruthy();
    // Non-reading skills roll up vocab + kanji + grammar ids.
    const writing = jlptSkillProgress(empty, 'N5', 'writing');
    const writingLesson = jlptLessonsFor('N5', 'writing')[0] as JlptWritingLesson;
    const writingIds = jlptLessonItemIds(writingLesson);
    for (const id of writingLesson.vocabIds) expect(writingIds).toContain(id);
    for (const id of writingLesson.grammarIds) expect(writingIds).toContain(id);
    expect(writingIds.length).toBe(new Set(writingIds).size);
    expect(writing.itemsTotal).toBeGreaterThanOrEqual(writingIds.length);
  });

  it('reports skill mastery, level percentage and completion accurately', () => {
    const writing = jlptLessonsFor('N5', 'writing');
    const skillIds = [...new Set(writing.flatMap((lesson) => jlptLessonItemIds(lesson)))];
    const mastered: Record<string, Partial<ItemProgress>> = {};
    for (const id of skillIds) mastered[id] = { mastery: 5, seen: 5, correct: 5 };
    const state = seededState(mastered, [writing[0].id]);
    const skill = jlptSkillProgress(state, 'N5', 'writing');
    expect(skill.lessonsDone).toBe(1);
    expect(skill.lessonsTotal).toBe(2);
    expect(skill.itemsSeen).toBe(skillIds.length);
    expect(skill.itemsMastered).toBe(skillIds.length);
    expect(skill.masteryPercent).toBe(100);
    expect(skill.percent).toBe(75); // half lessons (0.5 × 0.5) + full mastery (0.5)
    const level = jlptLevelProgress(state, 'N5');
    expect(level.lessonsDone).toBe(1);
    expect(level.complete).toBe(false);
    const expectedLevelPercent = Math.round(
      (['reading', 'writing', 'listening', 'speaking'] as const).reduce(
        (sum, skill) => sum + jlptSkillProgress(state, 'N5', skill).percent,
        0,
      ) / 4,
    );
    expect(level.percent).toBe(expectedLevelPercent);
    expect(level.percent).toBeGreaterThan(19);
    expect(level.percent).toBeLessThan(75);

    const half = seededState({ [skillIds[0]]: { mastery: 2, seen: 2 } }, []);
    const halfSkill = jlptSkillProgress(half, 'N5', 'writing');
    expect(halfSkill.itemsSeen).toBe(1);
    expect(halfSkill.itemsMastered).toBe(0);
    expect(halfSkill.masteryPercent).toBe(Math.round((100 * 2) / (5 * skillIds.length)));
    expect(halfSkill.percent).toBe(Math.round(50 * (2 / (5 * skillIds.length))));
  });

  it('tracks recommended level from completed lessons, always landing on N1 at the end', () => {
    const empty = createDefaultState(NOW);
    expect(recommendedLevel(empty)).toBe('N5');
    const n5Done = seededState({}, jlptLessonsFor('N5').map((lesson) => lesson.id));
    expect(recommendedLevel(n5Done)).toBe('N4');
    expect(jlptLevelProgress(n5Done, 'N5').complete).toBe(true);
    const n6Done = seededState(
      {},
      [...jlptLessonsFor('N5'), ...jlptLessonsFor('N4'), ...jlptLessonsFor('N3'), ...jlptLessonsFor('N2')].map((lesson) => lesson.id),
    );
    expect(recommendedLevel(n6Done)).toBe('N1');
    const allDone = seededState({}, JLPT_LESSONS.map((lesson) => lesson.id));
    expect(recommendedLevel(allDone)).toBe('N1');
    expect(jlptLevelProgress(allDone, 'N1').complete).toBe(true);
  });

  it('exposes JLPT items through review pools and display helpers', () => {
    const vocab = JLPT_VOCAB[0];
    const kanji = JLPT_ITEMS.find((item) => item.type === 'kanji' && 'level' in item)!;
    const grammar = JLPT_ITEMS.find((item) => item.type === 'grammar' && 'level' in item)!;
    const passage = JLPT_PASSAGE_BY_ID['jn5-r1a'] as JlptPassage;
    const state = seededState({
      [vocab.id]: { mastery: 1, seen: 2, correct: 1, wrong: 1, dueAt: NOW - 1000, lastWrongAt: NOW - 500 },
      [kanji.id]: { mastery: 2, seen: 2, correct: 2, dueAt: NOW + 86_400_000 },
      [grammar.id]: { mastery: 0, seen: 1, correct: 0, wrong: 1, dueAt: NOW - 1000, lastWrongAt: NOW - 100 },
      [passage.id]: { mastery: 1, seen: 1, correct: 1, dueAt: NOW - 1000 },
    });
    expect(seenItems(state).map((entry) => entry.item.id).sort()).toEqual([vocab.id, kanji.id, grammar.id, passage.id].sort());
    expect(dueItems(state, NOW).map((entry) => entry.item.id).sort()).toEqual([vocab.id, grammar.id, passage.id].sort());
    expect(weakItems(state, NOW)).toHaveLength(4);
    expect(mistakeItems(state).map((entry) => entry.item.id)).toEqual([grammar.id, vocab.id]);

    expect(itemDisplay(vocab)).toEqual({
      main: vocab.word,
      sub: vocab.word !== vocab.kana ? vocab.kana : undefined,
      meaning: vocab.meaning,
    });
    const kanjiDisplay = itemDisplay(kanji);
    expect(kanjiDisplay.main).toBe('level' in kanji ? kanji.kanji : '');
    expect(kanjiDisplay.meaning.length).toBeGreaterThan(0);
    const grammarDisplay = itemDisplay(grammar);
    expect(grammarDisplay.main).toBe('level' in grammar ? grammar.pattern : '');
    expect(itemDisplay(passage)).toEqual({
      main: passage.title,
      sub: `${passage.level} · ${passage.kindLabel}`,
      meaning: `${passage.questions.length} questions`,
    });
    // Foundations display is untouched.
    expect(itemDisplay(ALL_ITEMS.find((item) => item.type === 'hiragana')!).sub).toMatch(/^[a-z]+$/);
  });
});

describe('session resume snapshots support all JLPT question kinds', () => {
  function roundtrip(lessonId: string) {
    const state = seededState();
    const config = buildLessonSession(lessonId, state, { seed: 4242 });
    const snapshot = createInitialSessionSnapshot(config, false, NOW);
    const parsed = JSON.parse(JSON.stringify(snapshot));
    const cleaned = sanitizePersistedSession(parsed, NOW + 500);
    return { config, parsed, cleaned };
  }

  it('round-trips every JLPT lesson config without losing questions', () => {
    for (const lesson of JLPT_LESSONS) {
      const { config, parsed, cleaned } = roundtrip(lesson.id);
      expect(cleaned, `${lesson.id} sanitized`).not.toBeNull();
      if (!cleaned) continue;
      expect(cleaned.config.id).toBe(config.id);
      expect(cleaned.config.lessonId).toBe(lesson.id);
      expect(cleaned.config.returnTo).toBe('jlpt');
      expect(cleaned.config.mode).toBe('lesson');
      expect(cleaned.config.questions).toEqual(parsed.config.questions);
      expect(cleaned.queue.map((entry) => entry.question)).toEqual(parsed.queue.map((entry: { question: unknown }) => entry.question));
      expect(cleaned.phase).toBe('answer');
      expect(cleaned.hearts).toBeGreaterThan(0);
    }
  });

  it('preserves typed-answer, listening-audio and speaking fields', () => {
    const writing = roundtrip('jn3-write-1');
    const typed = writing.cleaned?.config.questions.find((question) => question.kind === 'type');
    expect(typed).toBeTruthy();
    if (typed && typed.kind === 'type') {
      expect(typed.inputMode).toBe('japanese');
      expect(typed.accepted.length).toBeGreaterThan(0);
      expect(typed.accepted).toContain(typed.answer);
    }
    const listening = roundtrip('jn2-listen-1');
    const listenQuestion = listening.cleaned?.config.questions.find((question) => question.kind === 'choice');
    expect(listenQuestion).toBeTruthy();
    if (listenQuestion && listenQuestion.kind === 'choice') {
      expect(listenQuestion.audio?.revealAfter).toBe(true);
      expect(listenQuestion.audio?.audioId).toBeTruthy();
      expect(listenQuestion.audio?.transcript).toBeTruthy();
      expect(listenQuestion.audio?.translation).toBeTruthy();
    }
    const speaking = roundtrip('jn1-speak-1');
    const speak = speaking.cleaned?.config.questions[0];
    expect(speak?.kind).toBe('speak');
    if (speak && speak.kind === 'speak') {
      expect(speak.audioId).toBeTruthy();
      expect(speak.modelSpeech.audioId).toBe(speak.audioId);
      expect(speak.modelSpeech.text.length).toBeGreaterThan(0);
      expect(speak.romaji.length).toBeGreaterThan(0);
      expect(speak.meaning.length).toBeGreaterThan(0);
      expect(speak.tip.length).toBeGreaterThan(0);
    }
    const reading = roundtrip('jn4-read-1');
    const choice = reading.cleaned?.config.questions[0];
    expect(choice?.kind).toBe('choice');
    if (choice && choice.kind === 'choice') {
      expect((choice.passage as JlptPassage | undefined)?.level).toBe('N4');
      expect(choice.passage?.lines.length).toBeGreaterThan(0);
    }
  });

  it('rejects corrupted speaking/typing snapshots and drops unknown return targets', () => {
    const config = buildLessonSession('jn5-speak-1', seededState(), { seed: 1 });
    const snapshot = createInitialSessionSnapshot(config, false, NOW);
    const raw = JSON.parse(JSON.stringify(snapshot));

    const noModel = JSON.parse(JSON.stringify(raw));
    delete noModel.queue[0].question.modelSpeech;
    expect(sanitizePersistedSession(noModel, NOW)).toBeNull();
    const emptyModel = JSON.parse(JSON.stringify(raw));
    emptyModel.queue[0].question.modelSpeech = { text: '   ' };
    expect(sanitizePersistedSession(emptyModel, NOW)).toBeNull();
    const badRomaji = JSON.parse(JSON.stringify(raw));
    delete badRomaji.queue[0].question.romaji;
    expect(sanitizePersistedSession(badRomaji, NOW)).toBeNull();

    const typeConfig = buildLessonSession('jn5-write-1', seededState(), { seed: 1 });
    const typeRaw = JSON.parse(JSON.stringify(createInitialSessionSnapshot(typeConfig, false, NOW)));
    const typeIndex = typeRaw.queue.findIndex((entry: { question: { kind: string } }) => entry.question.kind === 'type');
    expect(typeIndex).toBeGreaterThanOrEqual(0);
    const noAccepted = JSON.parse(JSON.stringify(typeRaw));
    noAccepted.queue[typeIndex].question.accepted = [];
    expect(sanitizePersistedSession(noAccepted, NOW)).toBeNull();
    const badMode = JSON.parse(JSON.stringify(typeRaw));
    badMode.queue[typeIndex].question.inputMode = 'klingon';
    const cleanedBadMode = sanitizePersistedSession(badMode, NOW);
    expect(cleanedBadMode).not.toBeNull();
    const typed = cleanedBadMode?.queue[typeIndex].question;
    expect(typed?.kind).toBe('type');
    if (typed && typed.kind === 'type') expect(typed.inputMode).toBeUndefined();

    const badReturn = JSON.parse(JSON.stringify(typeRaw));
    badReturn.config.returnTo = 'everywhere';
    const cleanedReturn = sanitizePersistedSession(badReturn, NOW);
    expect(cleanedReturn?.config.returnTo).toBeUndefined();

    const kanjiItem = JLPT_ITEMS.find((item) => item.type === 'kanji' && 'level' in item)!;
    const kanjiChoice = JSON.parse(JSON.stringify(typeRaw));
    kanjiChoice.queue = [
      {
        key: 'k-0',
        isRetry: false,
        question: {
          qid: 'k-q1',
          itemId: kanjiItem.id,
          itemType: 'kanji',
          kind: 'choice',
          eyebrow: 'N5 KANJI · MEANING',
          explanation: 'A kanji question.',
          instruction: 'What does this kanji mean?',
          options: [{ label: 'water' }, { label: 'fire' }, { label: 'mountain' }, { label: 'river' }],
          correctIndex: 0,
        },
      },
    ];
    kanjiChoice.config.questions = kanjiChoice.queue.map((entry: { question: unknown }) => entry.question);
    const cleanedKanji = sanitizePersistedSession(kanjiChoice, NOW);
    expect(cleanedKanji).not.toBeNull();
    expect(cleanedKanji?.queue[0].question.itemType).toBe('kanji');

    // A session snapshot inside state survives sanitizeState with sessionOpen.
    const stateWithSession = { ...createDefaultState(NOW), activeSession: snapshot, sessionOpen: true, screen: 'jlpt', jlpt: { lastLevel: 'N5' } };
    const cleanedState = sanitizeState(JSON.parse(JSON.stringify(stateWithSession)), NOW + 1000);
    expect(cleanedState.sessionOpen).toBe(true);
    expect(cleanedState.activeSession?.config.lessonId).toBe('jn5-speak-1');
    expect(cleanedState.activeSession?.config.returnTo).toBe('jlpt');
    expect(cleanedState.screen).toBe('jlpt');
    const closed = sanitizeState(JSON.parse(JSON.stringify({ ...stateWithSession, activeSession: null, sessionOpen: true })), NOW);
    expect(closed.sessionOpen).toBe(false);
    expect(closed.activeSession).toBeNull();
  });
});

describe('JLPT lesson item accounting', () => {
  it('counts the same number of questions as the session builder for every lesson', () => {
    for (const lesson of JLPT_LESSONS) {
      const ids = jlptLessonItemIds(lesson);
      expect(ids.length, `${lesson.id} item ids`).toBeGreaterThan(0);
      if (lesson.skill === 'reading') {
        expect(ids).toEqual(lesson.passageIds);
      } else {
        expect(jlptLessonItemIds(lesson).sort()).toEqual(
          [...new Set([...lesson.vocabIds, ...lesson.kanjiIds, ...lesson.grammarIds])].sort(),
        );
      }
      for (const id of ids) expect(JLPT_ITEM_BY_ID[id], `${lesson.id} item ${id}`).toBeTruthy();
    }
  });
});
