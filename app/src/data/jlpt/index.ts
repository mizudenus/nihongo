import { collectAudioSources } from './helpers';
import { JLPT_LEVEL_IDS } from './levels';
import type { JlptAudioSource, JlptLevelContent, JlptLevelId, JlptPassage, JlptSkill } from './types';
import { N1_CONTENT } from './n1';
import { N2_CONTENT } from './n2';
import { N3_CONTENT } from './n3';
import { N4_CONTENT } from './n4';
import { N5_CONTENT } from './n5';

export const JLPT_LEVEL_CONTENT: Record<JlptLevelId, JlptLevelContent> = {
  N5: N5_CONTENT,
  N4: N4_CONTENT,
  N3: N3_CONTENT,
  N2: N2_CONTENT,
  N1: N1_CONTENT,
};

/** Ordered level contents N5 → N1. */
export const JLPT_LEVEL_CONTENTS: JlptLevelContent[] = JLPT_LEVEL_IDS.map((level) => JLPT_LEVEL_CONTENT[level]);

export const JLPT_VOCAB = JLPT_LEVEL_CONTENTS.flatMap((content) => content.vocab);
export const JLPT_KANJI = JLPT_LEVEL_CONTENTS.flatMap((content) => content.kanji);
export const JLPT_GRAMMAR = JLPT_LEVEL_CONTENTS.flatMap((content) => content.grammar);
export const JLPT_PASSAGES: JlptPassage[] = JLPT_LEVEL_CONTENTS.flatMap((content) => content.passages);

export const JLPT_ITEMS = [...JLPT_VOCAB, ...JLPT_KANJI, ...JLPT_GRAMMAR, ...JLPT_PASSAGES];

export const JLPT_ITEM_BY_ID = Object.fromEntries(JLPT_ITEMS.map((item) => [item.id, item]));

/** Ordered by level (N5 → N1), then skill (reading, writing, listening, speaking), then lesson index. */
export const JLPT_LESSONS = JLPT_LEVEL_IDS.flatMap((level) => {
  const content = JLPT_LEVEL_CONTENT[level];
  return [
    ...content.readingLessons,
    ...content.writingLessons,
    ...content.listeningLessons,
    ...content.speakingLessons,
  ];
});

export const JLPT_LESSON_BY_ID = Object.fromEntries(JLPT_LESSONS.map((lesson) => [lesson.id, lesson]));

export const JLPT_LESSON_INDEX: Record<string, number> = Object.fromEntries(
  JLPT_LESSONS.map((lesson, index) => [lesson.id, index]),
);

export const JLPT_PASSAGE_BY_ID = Object.fromEntries(JLPT_PASSAGES.map((passage) => [passage.id, passage]));

export const JLPT_AUDIO_SOURCES: JlptAudioSource[] = JLPT_LEVEL_CONTENTS.flatMap((content) => collectAudioSources(content));

export const JLPT_AUDIO_BY_ID: Record<string, JlptAudioSource> = Object.fromEntries(
  JLPT_AUDIO_SOURCES.map((source) => [source.id, source]),
);

export function isJlptLessonId(id: string): boolean {
  return id in JLPT_LESSON_BY_ID;
}

export function isJlptItemId(id: string): boolean {
  return id in JLPT_ITEM_BY_ID;
}

export function jlptLessonsFor(level: JlptLevelId, skill?: JlptSkill) {
  return JLPT_LESSONS.filter((lesson) => lesson.level === level && (!skill || lesson.skill === skill));
}

export * from './levels';
export type * from './types';
