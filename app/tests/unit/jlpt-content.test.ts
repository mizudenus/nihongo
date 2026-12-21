import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ALL_ITEMS, LESSONS } from '../../src/data';
import {
  JLPT_AUDIO_BY_ID,
  JLPT_AUDIO_SOURCES,
  JLPT_GRAMMAR,
  JLPT_ITEMS,
  JLPT_ITEM_BY_ID,
  JLPT_KANJI,
  JLPT_LEVEL_BY_ID,
  JLPT_LEVEL_CONTENTS,
  JLPT_LEVEL_IDS,
  JLPT_LESSONS,
  JLPT_LESSON_BY_ID,
  JLPT_PASSAGES,
  JLPT_SKILLS,
  JLPT_SKILL_META,
  JLPT_VOCAB,
  jlptLessonsFor,
  type JlptLesson,
  type JlptListeningLesson,
  type JlptPassage,
} from '../../src/data/jlpt';
import { JLPT_AUDIO_IDS } from '../../src/game/jlptAudio.generated';
import type { ChoiceQuestion, Question, SpeakQuestion } from '../../src/game/questions';
import { buildLessonSession, buildListeningSession, buildSmartReviewSession } from '../../src/game/session';
import { createDefaultState, makeItemProgress, type AppState, type ItemProgress } from '../../src/store/state';

const HERE = dirname(fileURLToPath(import.meta.url));
const AUDIO_DIR = join(HERE, '../../public/audio/jlpt');
const NOW = new Date(2026, 11, 15, 12, 0, 0).getTime();

const KANA_ONLY = /^[\u3040-\u309f\u30a1-\u30f6\u30fc\u30fb]+$/;
const HAS_JAPANESE = /[\u3040-\u30ff\u4e00-\u9fff]/;
const HAS_KANA = /[\u3040-\u30ff]/;

function expectUnique(values: string[], label: string): void {
  const seen = new Set<string>();
  for (const value of values) {
    expect(seen.has(value), `duplicate ${label}: ${value}`).toBe(false);
    seen.add(value);
  }
}

function expectChoiceOptions(options: string[], answer: string, label: string): void {
  expect(options.length, `${label} option count`).toBe(4);
  expect(new Set(options).size, `${label} options unique`).toBe(4);
  expect(options, `${label} contains answer`).toContain(answer);
  for (const option of options) expect(option.trim().length, `${label} option non-empty`).toBeGreaterThan(0);
}

function validateChoiceQuestion(question: ChoiceQuestion): void {
  expect(question.instruction.length, `${question.qid} instruction`).toBeGreaterThan(0);
  expect(question.options.length, `${question.qid} options`).toBe(4);
  const labels = question.options.map((option) => option.label);
  expect(new Set(labels).size, `${question.qid} unique options`).toBe(4);
  for (const label of labels) expect(label.trim().length, `${question.qid} label`).toBeGreaterThan(0);
  expect(question.correctIndex, `${question.qid} correctIndex`).toBeGreaterThanOrEqual(0);
  expect(question.correctIndex, `${question.qid} correctIndex`).toBeLessThan(labels.length);
}

function validateQuestion(question: Question): void {
  expect(JLPT_ITEM_BY_ID[question.itemId], `item exists for ${question.qid}: ${question.itemId}`).toBeTruthy();
  expect(question.explanation.length, `${question.qid} explanation`).toBeGreaterThan(10);
  expect(question.eyebrow.length, `${question.qid} eyebrow`).toBeGreaterThan(0);
  if (question.kind === 'choice') {
    validateChoiceQuestion(question);
  } else if (question.kind === 'type') {
    expect(question.accepted.length, `${question.qid} accepted`).toBeGreaterThan(0);
    expect(question.accepted, `${question.qid} accepted contains answer`).toContain(question.answer);
    expect(question.displayAnswer.length, `${question.qid} displayAnswer`).toBeGreaterThan(0);
    expect(question.inputMode, `${question.qid} inputMode`).toBe('japanese');
  } else if (question.kind === 'build') {
    expect(question.correctTokens.length, `${question.qid} tokens`).toBeGreaterThanOrEqual(3);
    expect(question.bank.length, `${question.qid} bank`).toBeGreaterThanOrEqual(question.correctTokens.length);
    expect(question.displayAnswer.endsWith('。'), `${question.qid} displayAnswer`).toBe(true);
    const bankCounts = new Map<string, number>();
    for (const token of question.bank) bankCounts.set(token, (bankCounts.get(token) ?? 0) + 1);
    for (const token of question.correctTokens) {
      const count = bankCounts.get(token) ?? 0;
      expect(count, `${question.qid} bank has token ${token}`).toBeGreaterThan(0);
      bankCounts.set(token, count - 1);
    }
  } else {
    const speak: SpeakQuestion = question;
    expect(speak.kind).toBe('speak');
    expect(speak.instruction.length).toBeGreaterThan(0);
    expect(speak.display.length).toBeGreaterThan(0);
    expect(speak.romaji.length).toBeGreaterThan(0);
    expect(speak.meaning.length).toBeGreaterThan(0);
    expect(speak.tip.length).toBeGreaterThan(0);
    expect(speak.modelSpeech.text.length).toBeGreaterThan(0);
    expect(speak.audioId && JLPT_AUDIO_BY_ID[speak.audioId], `${speak.qid} model audio`).toBeTruthy();
    expect(speak.modelSpeech.audioId, `${speak.qid} modelSpeech audioId`).toBe(speak.audioId);
  }
}

function referencedItemIds(lesson: JlptLesson): string[] {
  if (lesson.skill === 'reading') return lesson.passageIds;
  const fromDrills =
    lesson.skill === 'writing'
      ? lesson.drills.map((drill) => drill.focusId).filter((id): id is string => typeof id === 'string')
      : lesson.items.map((item) => item.focusId).filter((id): id is string => typeof id === 'string');
  return [...fromDrills, ...lesson.vocabIds, ...lesson.kanjiIds, ...lesson.grammarIds];
}

function seededState(items: Record<string, Partial<ItemProgress>> = {}): AppState {
  const base = createDefaultState(NOW);
  const progress: Record<string, ItemProgress> = {};
  for (const [id, overrides] of Object.entries(items)) progress[id] = makeItemProgress(NOW, overrides);
  return { ...base, onboarded: true, items: progress };
}

describe('JLPT-inspired content volume and structure', () => {
  it('ships five ordered levels with the four skill tracks', () => {
    expect(JLPT_LEVEL_IDS).toEqual(['N5', 'N4', 'N3', 'N2', 'N1']);
    expect(JLPT_SKILLS).toEqual(['reading', 'writing', 'listening', 'speaking']);
    expect(JLPT_LEVEL_CONTENTS.map((content) => content.level)).toEqual(JLPT_LEVEL_IDS);
    for (const level of JLPT_LEVEL_IDS) {
      const meta = JLPT_LEVEL_BY_ID[level];
      expect(meta.id).toBe(level);
      expect(meta.title.length).toBeGreaterThan(0);
      expect(meta.jp.length).toBeGreaterThan(0);
      expect(meta.englishTitle.length).toBeGreaterThan(0);
      expect(meta.blurb.length).toBeGreaterThan(40);
      expect(meta.canDo.length).toBe(4);
      for (const line of meta.canDo) expect(line.length).toBeGreaterThan(15);
      expect(meta.focus.length).toBeGreaterThanOrEqual(3);
    }
    for (const skill of JLPT_SKILLS) {
      const meta = JLPT_SKILL_META[skill];
      expect(meta.id).toBe(skill);
      expect(meta.kanji).toMatch(/^[\u4e00-\u9fff]$/);
      expect(meta.label.length).toBeGreaterThan(0);
      expect(meta.description.length).toBeGreaterThan(30);
    }
    expect(JLPT_SKILL_META.speaking.description).toMatch(/beyond the official JLPT/i);
    // Difficulty descriptors scale in order: N5 is the gentlest, N1 the deepest.
    expect(JLPT_LEVEL_META_ORDER()).toEqual([1, 2, 3, 4, 5]);
    expect(JLPT_LEVEL_BY_ID.N5.blurb).toMatch(/simple|everyday/i);
    expect(JLPT_LEVEL_BY_ID.N1.blurb).toMatch(/advanced|nuance|dense/i);
  });

  it('meets the minimum graded bank per level', () => {
    expect(JLPT_LEVEL_CONTENTS.length).toBe(5);
    for (const content of JLPT_LEVEL_CONTENTS) {
      expect(content.vocab.length, `${content.level} vocab`).toBeGreaterThanOrEqual(40);
      expect(content.kanji.length, `${content.level} kanji`).toBeGreaterThanOrEqual(8);
      expect(content.grammar.length, `${content.level} grammar`).toBeGreaterThanOrEqual(8);
      expect(content.kanji.length + content.grammar.length, `${content.level} kanji+grammar`).toBeGreaterThanOrEqual(16);
      expect(content.passages.length, `${content.level} passages`).toBeGreaterThanOrEqual(4);
      expect(
        content.readingLessons.length + content.writingLessons.length + content.listeningLessons.length + content.speakingLessons.length,
      ).toBe(8);
      for (const item of [...content.vocab, ...content.kanji, ...content.grammar, ...content.passages]) {
        expect(item.level, `${item.id} level field`).toBe(content.level);
      }
    }
    expect(JLPT_VOCAB.length).toBeGreaterThanOrEqual(200);
    expect(JLPT_KANJI.length).toBeGreaterThanOrEqual(40);
    expect(JLPT_GRAMMAR.length).toBeGreaterThanOrEqual(40);
    expect(JLPT_PASSAGES.length).toBeGreaterThanOrEqual(20);
    expect(JLPT_LESSONS.length).toBeGreaterThanOrEqual(40);
  });

  it('has real lessons and drill counts for every level × skill, with no placeholders', () => {
    for (const content of JLPT_LEVEL_CONTENTS) {
      for (const skill of JLPT_SKILLS) {
        const lessons = jlptLessonsFor(content.level, skill);
        expect(lessons.length, `${content.level} ${skill} lesson count`).toBeGreaterThanOrEqual(2);
        expect(lessons.map((lesson) => lesson.skillIndex)).toEqual(
          Array.from({ length: lessons.length }, (_, index) => index + 1),
        );
        for (const lesson of lessons) {
          expect(lesson.level).toBe(content.level);
          expect(lesson.skill).toBe(skill);
          expect(lesson.title.length, lesson.id).toBeGreaterThan(2);
          expect(lesson.jp.length, lesson.id).toBeGreaterThan(0);
          expect(lesson.subtitle.length, lesson.id).toBeGreaterThan(5);
          expect(lesson.minutes, lesson.id).toBeGreaterThan(0);
          expect(lesson.xpBonus, lesson.id).toBeGreaterThan(0);

          let questionCount = 0;
          if (lesson.skill === 'reading') {
            expect(lesson.passageIds.length, lesson.id).toBeGreaterThanOrEqual(1);
            for (const passageId of lesson.passageIds) {
              const passage = content.passages.find((entry) => entry.id === passageId);
              expect(passage, `${lesson.id} passage ${passageId}`).toBeTruthy();
              questionCount += passage?.questions.length ?? 0;
            }
          } else {
            for (const id of [...lesson.vocabIds, ...lesson.kanjiIds, ...lesson.grammarIds]) {
              const item = JLPT_ITEM_BY_ID[id];
              expect(item, `${lesson.id} references ${id}`).toBeTruthy();
              expect('level' in item ? item.level : null, `${lesson.id} ${id} level`).toBe(content.level);
            }
            questionCount = lesson.skill === 'writing' ? lesson.drills.length : lesson.items.length;
          }
          expect(questionCount, `${lesson.id} question count`).toBeGreaterThanOrEqual(8);
          expect(questionCount, `${lesson.id} question count`).toBeLessThanOrEqual(12);
        }
      }
    }
  });

  it('keeps every id unique and disjoint from Foundations', () => {
    const foundationItems = new Set(ALL_ITEMS.map((item) => item.id));
    const foundationLessons = new Set(LESSONS.map((lesson) => lesson.id));
    expectUnique(JLPT_ITEMS.map((item) => item.id), 'JLPT item id');
    expectUnique(JLPT_LESSONS.map((lesson) => lesson.id), 'JLPT lesson id');
    expectUnique(JLPT_AUDIO_SOURCES.map((source) => source.id), 'JLPT audio id');
    for (const item of JLPT_ITEMS) expect(foundationItems.has(item.id), `collides with Foundations: ${item.id}`).toBe(false);
    for (const lesson of JLPT_LESSONS) expect(foundationLessons.has(lesson.id), `collides with Foundations: ${lesson.id}`).toBe(false);
    expect(Object.keys(JLPT_ITEM_BY_ID).length).toBe(JLPT_ITEMS.length);
    expect(Object.keys(JLPT_LESSON_BY_ID).length).toBe(JLPT_LESSONS.length);
    expectUnique(JLPT_PASSAGES.flatMap((passage) => passage.questions.map((question) => question.id)), 'passage question id');
  });

  it('keeps Japanese fields consistent across vocab and kanji', () => {
    for (const content of JLPT_LEVEL_CONTENTS) {
      expectUnique(content.vocab.map((item) => item.word), `${content.level} vocab word`);
      expectUnique(content.kanji.map((item) => item.kanji), `${content.level} kanji character`);
      expectUnique(content.grammar.map((item) => item.pattern), `${content.level} grammar pattern`);
    }
    for (const item of JLPT_VOCAB) {
      expect(item.type).toBe('vocab');
      expect(HAS_JAPANESE.test(item.word), `${item.id} word`).toBe(true);
      expect(item.kana, `${item.id} kana is kana-only`).toMatch(KANA_ONLY);
      expect(item.romaji, `${item.id} romaji`).toMatch(/^[a-z'\-\s./]+$/);
      expect(item.meaning.length, `${item.id} meaning`).toBeGreaterThan(1);
      expect(item.category.length, `${item.id} category`).toBeGreaterThan(0);
      expect(HAS_JAPANESE.test(item.example.ja), `${item.id} example ja`).toBe(true);
      expect(item.example.en.length, `${item.id} example en`).toBeGreaterThan(4);
      expect(item.audioId, `${item.id} audioId`).toBe(item.id);
      expect(JLPT_AUDIO_BY_ID[item.audioId], `${item.id} audio source`).toBeTruthy();
      expect(JLPT_AUDIO_BY_ID[item.audioId].text, `${item.id} audio text`).toBe(item.kana);
    }
    for (const item of JLPT_KANJI) {
      expect(item.type).toBe('kanji');
      expect(item.kanji, `${item.id} kanji`).toMatch(/^[\u4e00-\u9fff]$/);
      expect(item.kana, `${item.id} kana`).toMatch(KANA_ONLY);
      expect(item.romaji, `${item.id} romaji`).toMatch(/^[a-z'\-\s./]+$/);
      expect(item.meaning.length, `${item.id} meaning`).toBeGreaterThan(1);
      expect(item.onyomi.trim().length + item.kunyomi.trim().length, `${item.id} readings`).toBeGreaterThan(0);
      expect(item.words.length, `${item.id} words`).toBeGreaterThanOrEqual(2);
      for (const word of item.words) {
        expect(word.word.includes(item.kanji), `${item.id} word ${word.word} uses the kanji`).toBe(true);
        expect(word.kana, `${item.id} word kana`).toMatch(KANA_ONLY);
        expect(word.meaning.length, `${item.id} word meaning`).toBeGreaterThan(1);
      }
    }
  });

  it('keeps grammar patterns well formed', () => {
    for (const item of JLPT_GRAMMAR) {
      expect(item.type).toBe('grammar');
      expect(item.title.length, item.id).toBeGreaterThan(1);
      expect(item.pattern.length, item.id).toBeGreaterThan(1);
      expect(item.meaning.length, item.id).toBeGreaterThan(2);
      expect(item.explanation.length, `${item.id} explanation`).toBeGreaterThan(30);
      expect(item.examples.length, `${item.id} examples`).toBeGreaterThanOrEqual(2);
      for (const example of item.examples) {
        expect(HAS_JAPANESE.test(example.ja), `${item.id} example ja`).toBe(true);
        expect(example.kana && HAS_KANA.test(example.kana), `${item.id} example kana`).toBe(true);
        expect(example.romaji.length, `${item.id} example romaji`).toBeGreaterThan(3);
        expect(example.en.length, `${item.id} example en`).toBeGreaterThan(4);
      }
      expect(item.drills.length, `${item.id} drills`).toBeGreaterThanOrEqual(2);
    }
    expectUnique(JLPT_GRAMMAR.map((item) => item.pattern), 'grammar pattern');
  });

  it('keeps reading passages and comprehension questions sound', () => {
    for (const passage of JLPT_PASSAGES) {
      expect(passage.type).toBe('reading');
      expect(passage.title.length, passage.id).toBeGreaterThan(1);
      expect(passage.titleKana.length, `${passage.id} titleKana`).toBeGreaterThan(1);
      expect(passage.kindLabel.length, `${passage.id} kindLabel`).toBeGreaterThan(2);
      expect(passage.lines.length, `${passage.id} lines`).toBeGreaterThanOrEqual(3);
      for (const line of passage.lines) {
        expect(line.segments.length, `${passage.id} segments`).toBeGreaterThan(0);
        expect(line.segments.map((segment) => segment.text).join('').trim().length, `${passage.id} line text`).toBeGreaterThan(0);
        expect(line.en.length, `${passage.id} line en`).toBeGreaterThan(3);
        for (const segment of line.segments) {
          if (segment.reading !== undefined) {
            expect(segment.reading, `${passage.id} furigana ${segment.text}`).toMatch(KANA_ONLY);
            expect(HAS_JAPANESE.test(segment.text), `${passage.id} furigana base`).toBe(true);
          }
        }
      }
      expect(passage.notes.length, `${passage.id} notes`).toBeGreaterThanOrEqual(3);
      expectUnique(
        passage.notes.map((note) => note.word),
        `${passage.id} note word`,
      );
      for (const note of passage.notes) {
        expect(note.word.length, `${passage.id} note word`).toBeGreaterThan(0);
        expect(note.reading, `${passage.id} note reading`).toMatch(KANA_ONLY);
        expect(note.meaning.length, `${passage.id} note meaning`).toBeGreaterThan(1);
      }
      expect(passage.questions.length, `${passage.id} questions`).toBeGreaterThanOrEqual(4);
      expect(passage.questions.length, `${passage.id} questions`).toBeLessThanOrEqual(6);
      const focuses = new Set(passage.questions.map((question) => question.focus));
      expect(focuses.size, `${passage.id} focus variety`).toBeGreaterThanOrEqual(3);
      for (const question of passage.questions) {
        expect(['main-idea', 'detail', 'inference', 'vocab']).toContain(question.focus);
        expect(question.prompt.length, question.id).toBeGreaterThan(3);
        expect(question.explanation.length, `${question.id} explanation`).toBeGreaterThan(15);
        expectChoiceOptions(question.options, question.answer, question.id);
      }
    }
  });

  it('keeps writing drills fair and unambiguous', () => {
    for (const content of JLPT_LEVEL_CONTENTS) {
      for (const lesson of content.writingLessons) {
        const kinds = new Set(lesson.drills.map((drill) => drill.kind));
        expect(kinds.has('type'), `${lesson.id} has typed drills`).toBe(true);
        expect(kinds.size, `${lesson.id} mixes drill kinds`).toBeGreaterThanOrEqual(3);
        for (const drill of lesson.drills) {
          const focusId = drill.focusId;
          if (focusId) {
            const item = JLPT_ITEM_BY_ID[focusId];
            expect(item, `${lesson.id} drill focus ${focusId}`).toBeTruthy();
            expect('level' in item ? item.level : null, `${lesson.id} focus level`).toBe(content.level);
          }
          expect(drill.explanation.length, `${lesson.id} drill explanation`).toBeGreaterThan(12);
          if (drill.kind === 'type') {
            expect(drill.prompt.length, `${lesson.id} type prompt`).toBeGreaterThan(2);
            expect(drill.answer.length, `${lesson.id} type answer`).toBeGreaterThan(0);
            expect(HAS_JAPANESE.test(drill.answer), `${lesson.id} type answer is Japanese: ${drill.answer}`).toBe(true);
            expect(drill.accepted, `${lesson.id} accepted has answer`).toContain(drill.answer);
            for (const variant of drill.accepted) expect(variant.trim().length, `${lesson.id} accepted non-empty`).toBeGreaterThan(0);
          } else if (drill.kind === 'fill') {
            expect(drill.prompt.includes('＿'), `${lesson.id} fill prompt has blank: ${drill.prompt}`).toBe(true);
            expect(drill.translation.length, `${lesson.id} fill translation`).toBeGreaterThan(3);
            expect(HAS_JAPANESE.test(drill.answer), `${lesson.id} fill answer is Japanese`).toBe(true);
            expectChoiceOptions(drill.options, drill.answer, `${lesson.id} fill`);
          } else if (drill.kind === 'choice') {
            expect(drill.question.length, `${lesson.id} choice question`).toBeGreaterThan(3);
            expect(HAS_JAPANESE.test(drill.answer), `${lesson.id} choice answer is Japanese`).toBe(true);
            expectChoiceOptions(drill.options, drill.answer, `${lesson.id} choice`);
          } else {
            expect(drill.translation.length, `${lesson.id} build translation`).toBeGreaterThan(3);
            expect(drill.tokens.length, `${lesson.id} build tokens`).toBeGreaterThanOrEqual(3);
            expect(drill.extras.length, `${lesson.id} build extras`).toBeGreaterThanOrEqual(1);
            for (const token of drill.tokens) {
              expect(HAS_JAPANESE.test(token), `${lesson.id} token ${token}`).toBe(true);
              expect(drill.extras.includes(token), `${lesson.id} extras overlap token ${token}`).toBe(false);
            }
          }
        }
      }
    }
  });

  it('keeps listening items audio-first with valid options and bundled audio', () => {
    for (const content of JLPT_LEVEL_CONTENTS) {
      for (const lesson of content.listeningLessons) {
        for (const item of lesson.items) {
          expect(item.audioId, item.id).toBe(item.id);
          const audio = JLPT_AUDIO_BY_ID[item.audioId];
          expect(audio, `${item.id} audio source`).toBeTruthy();
          expect(audio.text, `${item.id} audio text matches script`).toBe(item.script);
          expect(HAS_JAPANESE.test(item.script), `${item.id} script Japanese`).toBe(true);
          expect(item.transcript.length, `${item.id} transcript`).toBeGreaterThan(0);
          expect(item.translation.length, `${item.id} translation`).toBeGreaterThan(3);
          expect(item.instruction.length, `${item.id} instruction`).toBeGreaterThan(3);
          expect(item.explanation.length, `${item.id} explanation`).toBeGreaterThan(10);
          expect(['word', 'phrase', 'dialogue', 'passage']).toContain(item.kind);
          expectChoiceOptions(item.options, item.answer, item.id);
          expectUnique(lesson.items.map((entry) => entry.id), `${lesson.id} item id`);
          if (item.focusId) {
            const focus = JLPT_ITEM_BY_ID[item.focusId];
            expect(focus, `${item.id} focus ${item.focusId}`).toBeTruthy();
            expect('level' in focus ? focus.level : null, `${item.id} focus level`).toBe(content.level);
          }
        }
      }
    }
  });

  it('keeps speaking items shadowable with model audio', () => {
    for (const content of JLPT_LEVEL_CONTENTS) {
      for (const lesson of content.speakingLessons) {
        expectUnique(lesson.items.map((entry) => entry.id), `${lesson.id} item id`);
        for (const item of lesson.items) {
          expect(item.audioId, item.id).toBe(item.id);
          const audio = JLPT_AUDIO_BY_ID[item.audioId];
          expect(audio, `${item.id} audio source`).toBeTruthy();
          expect(audio.text, `${item.id} audio text is kana`).toBe(item.kana);
          expect(HAS_JAPANESE.test(item.phrase), `${item.id} phrase`).toBe(true);
          expect(item.kana, `${item.id} kana`).toMatch(/^[\u3040-\u309f\u30a1-\u30f6\u30fc\u30fb。、！？\s]+$/);
          expect(item.romaji, `${item.id} romaji`).toMatch(/^[A-Za-z'\u2019\-\s,.!?]+$/);
          expect(item.meaning.length, `${item.id} meaning`).toBeGreaterThan(2);
          expect(item.instruction.length, `${item.id} instruction`).toBeGreaterThan(3);
          expect(item.tip.length, `${item.id} tip`).toBeGreaterThan(12);
          if (item.focusId) {
            const focus = JLPT_ITEM_BY_ID[item.focusId];
            expect(focus, `${item.id} focus ${item.focusId}`).toBeTruthy();
            expect('level' in focus ? focus.level : null, `${item.id} focus level`).toBe(content.level);
          }
        }
      }
    }
    // Listening scales from words to dialogues and passages in the upper levels.
    for (const level of ['N3', 'N2', 'N1'] as const) {
      const listeningLessons = jlptLessonsFor(level, 'listening') as JlptListeningLesson[];
      const kinds = new Set(listeningLessons.flatMap((lesson) => lesson.items.map((item) => item.kind)));
      expect(kinds.has('passage'), `${level} listening passages`).toBe(true);
      expect(kinds.has('dialogue'), `${level} listening dialogues`).toBe(true);
    }
    const n5Lessons = jlptLessonsFor('N5', 'listening') as JlptListeningLesson[];
    const n5Kinds = new Set(n5Lessons.flatMap((lesson) => lesson.items.map((item) => item.kind)));
    expect(n5Kinds.has('word'), 'N5 listening starts from single words').toBe(true);
  });

  it('covers vocab, kanji, grammar and reading focuses in every level', () => {
    for (const content of JLPT_LEVEL_CONTENTS) {
      const itemIds = new Set<string>();
      for (const lesson of [...content.readingLessons, ...content.writingLessons, ...content.listeningLessons, ...content.speakingLessons]) {
        for (const id of referencedItemIds(lesson)) itemIds.add(id);
      }
      const types = new Set([...itemIds].map((id) => JLPT_ITEM_BY_ID[id]?.type).filter(Boolean));
      expect(types.has('vocab'), `${content.level} vocab focus`).toBe(true);
      expect(types.has('kanji'), `${content.level} kanji focus`).toBe(true);
      expect(types.has('grammar'), `${content.level} grammar focus`).toBe(true);
      expect(types.has('reading'), `${content.level} reading focus`).toBe(true);
      const nonReading = [...content.writingLessons, ...content.listeningLessons, ...content.speakingLessons];
      const referencedVocab = new Set(nonReading.flatMap((lesson) => lesson.vocabIds));
      expect(referencedVocab.size, `${content.level} distinct vocab referenced`).toBeGreaterThanOrEqual(10);
      const referencedGrammar = new Set(nonReading.flatMap((lesson) => lesson.grammarIds));
      expect(referencedGrammar.size, `${content.level} distinct grammar referenced`).toBeGreaterThanOrEqual(6);
    }
  });

  it('ships every referenced audio clip locally as a valid m4a file', () => {
    expect(JLPT_AUDIO_IDS.length).toBe(JLPT_AUDIO_SOURCES.length);
    expect([...JLPT_AUDIO_IDS].sort()).toEqual(JLPT_AUDIO_SOURCES.map((source) => source.id).sort());
    for (const source of JLPT_AUDIO_SOURCES) {
      expect(source.text.trim().length, `${source.id} text`).toBeGreaterThan(0);
      const file = join(AUDIO_DIR, `${source.id}.m4a`);
      expect(existsSync(file), `missing audio file ${source.id}.m4a`).toBe(true);
      const size = statSync(file).size;
      expect(size, `${source.id} audio size`).toBeGreaterThan(1000);
      const head = readFileSync(file).subarray(0, 12).toString('latin1');
      expect(head.includes('ftyp'), `${source.id} m4a header`).toBe(true);
    }
    const referenced = new Set<string>([
      ...JLPT_VOCAB.map((item) => item.audioId),
      ...JLPT_LEVEL_CONTENTS.flatMap((content) => content.listeningLessons.flatMap((lesson) => lesson.items.map((item) => item.audioId))),
      ...JLPT_LEVEL_CONTENTS.flatMap((content) => content.speakingLessons.flatMap((lesson) => lesson.items.map((item) => item.audioId))),
    ]);
    expect(referenced.size).toBe(JLPT_AUDIO_SOURCES.length);
    expect([...referenced].sort()).toEqual([...JLPT_AUDIO_IDS].sort());
  });
});

function JLPT_LEVEL_META_ORDER(): number[] {
  return JLPT_LEVEL_IDS.map((level) => JLPT_LEVEL_BY_ID[level].order);
}

describe('JLPT lesson and review builders', () => {
  it('builds valid, deterministic sessions for all 40 lessons', () => {
    const state = seededState();
    for (const lesson of JLPT_LESSONS) {
      const seed = 1234 + lesson.skillIndex;
      const config = buildLessonSession(lesson.id, state, { seed });
      expect(config.mode).toBe('lesson');
      expect(config.lessonId).toBe(lesson.id);
      expect(config.returnTo).toBe('jlpt');
      expect(config.title).toBe(lesson.title);
      expect(config.subtitle).toContain(lesson.subtitle);
      expect(config.eyebrow).toContain(lesson.level);
      expect(config.eyebrow).toContain(JLPT_SKILL_META[lesson.skill].label.toUpperCase());
      expect(config.questions.length, `${lesson.id} questions`).toBeGreaterThanOrEqual(8);
      expect(config.questions.length, `${lesson.id} questions`).toBeLessThanOrEqual(12);
      const qids = new Set<string>();
      for (const question of config.questions) {
        validateQuestion(question);
        expect(qids.has(question.qid), `duplicate qid ${question.qid}`).toBe(false);
        qids.add(question.qid);
        if (lesson.skill === 'reading') {
          expect(question.kind).toBe('choice');
          const choice = question as ChoiceQuestion;
          const passage = choice.passage as JlptPassage | undefined;
          expect(choice.itemId).toBe(passage?.id);
          expect(passage?.level).toBe(lesson.level);
          expect(choice.eyebrow).toMatch(/^READING · /);
        } else if (lesson.skill === 'writing') {
          expect(['choice', 'type', 'build']).toContain(question.kind);
          expect(question.eyebrow).toMatch(/^N[1-5] WRITING · /);
        } else if (lesson.skill === 'listening') {
          expect(question.kind).toBe('choice');
          const choice = question as ChoiceQuestion;
          expect(choice.audio?.revealAfter).toBe(true);
          expect(choice.audio?.audioId && JLPT_AUDIO_BY_ID[choice.audio.audioId], `${question.qid} listening audio`).toBeTruthy();
          expect(choice.audio?.transcript?.length, `${question.qid} transcript`).toBeGreaterThan(0);
          expect(choice.audio?.translation?.length, `${question.qid} translation`).toBeGreaterThan(0);
          expect(choice.eyebrow).toMatch(/^LISTENING · /);
        } else {
          expect(question.kind).toBe('speak');
          expect(question.eyebrow).toBe('SPEAKING · SHADOW & SELF-CHECK');
        }
      }
      const again = buildLessonSession(lesson.id, state, { seed });
      expect(again.questions.map((question) => question.qid)).toEqual(config.questions.map((question) => question.qid));
      expect(again.questions.map((question) => question.kind)).toEqual(config.questions.map((question) => question.kind));
      expect(again.questions.map((question) => question.itemId)).toEqual(config.questions.map((question) => question.itemId));
    }
  });

  it('includes JLPT items in Smart Review once they have been practiced', () => {
    const due = { mastery: 1, dueAt: NOW - 60_000, seen: 1, correct: 1, wrong: 0, lastSeenAt: NOW - 86_400_000 };
    const state = seededState({
      'jn5-v-01': due,
      'jn5-k-01': due,
      'jn5-g-01': due,
      'jn5-r1a': due,
      'jn4-v-02': { mastery: 0, dueAt: NOW - 86_400_000, seen: 1, correct: 0, wrong: 1, lastSeenAt: NOW - 86_400_000 },
    });
    const review = buildSmartReviewSession(state, { seed: 5, now: NOW });
    expect(review, 'review session built').toBeTruthy();
    const questions = review?.questions ?? [];
    expect(questions.length).toBeGreaterThan(0);
    expect(questions.length).toBeLessThanOrEqual(12);
    for (const question of questions) validateQuestion(question);
    expect(questions.every((question) => question.kind !== 'speak')).toBe(true);
    const itemIds = new Set(questions.map((question) => question.itemId));
    expect(itemIds.has('jn5-v-01'), 'vocab reviewed').toBe(true);
    expect(itemIds.has('jn5-k-01'), 'kanji reviewed').toBe(true);
    expect(itemIds.has('jn5-g-01'), 'grammar reviewed').toBe(true);
    expect(itemIds.has('jn5-r1a'), 'passage reviewed').toBe(true);
    for (const id of itemIds) expect(JLPT_ITEM_BY_ID[id], `review item ${id} is JLPT`).toBeTruthy();
    // Kanji review asks either reading or meaning; both are answerable choice questions.
    const kanjiQuestions = questions.filter((question) => question.itemId === 'jn5-k-01');
    expect(kanjiQuestions.length).toBe(1);
    expect(kanjiQuestions[0].eyebrow).toMatch(/^N5 KANJI · (READING|MEANING)$/);
    // A review seeded only with mastery-0 items still builds (weak-spot review).
    const weakOnly = seededState({ 'jn2-v-03': { mastery: 0, dueAt: NOW + 86_400_000, seen: 1, correct: 0, wrong: 1 } });
    const weakReview = buildSmartReviewSession(weakOnly, { seed: 6, now: NOW });
    expect(weakReview?.title).toBe('Weak-Spot Review');
    expect(weakReview?.questions.length).toBeGreaterThan(0);
  });

  it('never pulls JLPT vocabulary into the Foundations Listening Lounge', () => {
    const now = NOW;
    const state = seededState({
      'jn5-v-01': { mastery: 2, dueAt: now - 1000, seen: 2, correct: 2 },
      'jn5-k-01': { mastery: 2, dueAt: now - 1000, seen: 2, correct: 2 },
      // Foundations vocab id from the first vocab lesson, if present in state.
    });
    const lounge = buildListeningSession(state, { now, seed: 9 });
    expect(lounge).toBeNull();
    expect(lounge === null || lounge.questions.every((question) => !question.itemId.startsWith('jn'))).toBe(true);
  });
});
